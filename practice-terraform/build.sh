#!/bin/bash
set -euo pipefail
docker build -t tf-exam:"$1" .
docker save tf-exam:"$1" | sudo -n k3s ctr images import -
sed -i "s/tf-exam:[0-9]*/tf-exam:$1/" deploy.yaml
kubectl apply -f deploy.yaml
kubectl -n practice-terraform rollout status deployment/exam --timeout=100s
