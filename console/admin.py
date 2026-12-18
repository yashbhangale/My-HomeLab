"""Render private tools. Access through loopback kubectl port-forward only."""
import yaml
docs=[]
ns='lab-tools'
docs.append(dict(apiVersion='v1',kind='Namespace',metadata=dict(name=ns,labels={'homelab.yashbhangale.com/group':'operations'})))
def add(kind,name,spec,version='v1'):
    docs.append(dict(apiVersion=version,kind=kind,metadata=dict(namespace=ns,name=name),spec=spec))
add('NetworkPolicy','private',dict(podSelector={},policyTypes=['Ingress']),'networking.k8s.io/v1')
add('PersistentVolumeClaim','jenkins',dict(accessModes=['ReadWriteOnce'],resources=dict(requests=dict(storage='8Gi'))))
for name,image,port,mem,path in [('headlamp','ghcr.io/headlamp-k8s/headlamp:v0.46.0',4466,'256Mi','/'),('jenkins','jenkins/jenkins:2.580.3-jdk21',8080,'896Mi','/login')]:
    labels=dict(app=name)
    probe=dict(httpGet=dict(port=port,path=path),periodSeconds=10,timeoutSeconds=4)
    c=dict(name=name,image=image,ports=[dict(containerPort=port)],readinessProbe=probe,
           securityContext=dict(allowPrivilegeEscalation=False,capabilities=dict(drop=['ALL'])),
           resources=dict(requests=dict(cpu='50m',memory='384Mi' if name=='jenkins' else '64Mi'),limits=dict(cpu='1',memory=mem)))
    pod=dict(containers=[c],automountServiceAccountToken=name=='headlamp',securityContext=dict(seccompProfile=dict(type='RuntimeDefault'),runAsNonRoot=True,runAsUser=1000,fsGroup=1000))
    if name=='jenkins':
        c.update(env=[dict(name='JAVA_OPTS',value='-Xms96m -Xmx448m -XX:+UseSerialGC -XX:ActiveProcessorCount=2')],volumeMounts=[dict(name='data',mountPath='/var/jenkins_home')])
        pod.update(volumes=[dict(name='data',persistentVolumeClaim=dict(claimName=name))])
    else:
        c.update(args=['-in-cluster'])
    add('Deployment',name,dict(replicas=1,strategy=dict(type='Recreate'),selector=dict(matchLabels=labels),template=dict(metadata=dict(labels=labels),spec=pod)),'apps/v1')
    add('Service',name,dict(selector=labels,ports=[dict(port=port,targetPort=port)]))
print(yaml.safe_dump_all(docs), end='')
