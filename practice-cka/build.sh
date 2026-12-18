#!/bin/bash
set -euo pipefail
docker build -t cka-exam:"$1" .
docker save cka-exam:"$1" | sudo -n k3s ctr images import -
sed -i "s/cka-exam:[0-9]*/cka-exam:$1/" deploy.yaml
kubectl apply -f deploy.yaml
kubectl -n practice-cka rollout status deployment/exam --timeout=100s
