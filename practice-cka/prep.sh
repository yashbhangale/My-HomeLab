set -eu
test "$(hostname)" = controlplane && test "$(id -un)" = student || exit 1
export KUBECONFIG=/etc/rancher/k3s/k3s.yaml
kubectl delete ns harbor summit orbit --ignore-not-found --timeout=100s
kubectl delete pv summit-data --ignore-not-found --timeout=15s
kubectl delete priorityclass orbit-batch --ignore-not-found
kubectl delete storageclass orbit-local --ignore-not-found
kubectl delete clusterrolebinding node-inventory --ignore-not-found
kubectl delete clusterrole node-inventory --ignore-not-found
kubectl create ns "$1"
mkdir -p ~/chart/templates ~/base
cat > ~/chart/Chart.yaml <<'END'
apiVersion: v2
name: beacon
version: 0.1.0
END
printf 'replicas: 1\ncolor: red\n' > ~/chart/values.yaml
cat > ~/chart/templates/resources.yaml <<'END'
apiVersion: v1
kind: ConfigMap
metadata:
  name: beacon
data:
  color: {{ .Values.color | quote }}
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: beacon
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels: {app: beacon}
  template:
    metadata:
      labels: {app: beacon}
    spec:
      containers:
      - {name: web, image: 'nginx:1.28-alpine'}
END
sed 's/beacon/edge/g;s/{{ .Values.replicas }}/1/;s/color: .*/region: east/;0,/name: edge/s//name: settings/' ~/chart/templates/resources.yaml > ~/base/resources.yaml
echo 'resources: [resources.yaml]' > ~/base/kustomization.yaml
kubectl apply -f -
