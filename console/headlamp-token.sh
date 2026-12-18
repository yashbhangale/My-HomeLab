#!/bin/bash
# Run interactively on the server. Token is printed only to your terminal.
set -euo pipefail
scope=${1:-view}
role=view
if [[ "$scope" != view ]]; then
    kubectl get namespace "$scope" >/dev/null
    role=edit
fi
sa=console-$scope
kubectl -n lab-tools create serviceaccount "$sa" --dry-run=client -o yaml | sed '/^kind:/a automountServiceAccountToken: false' | kubectl apply -f - >&2
if [[ "$scope" == view ]]; then
    kubectl create clusterrolebinding lab-console-view --clusterrole=view --serviceaccount=lab-tools:$sa --dry-run=client -o yaml | kubectl apply -f - >&2
else
    kubectl -n "$scope" create rolebinding lab-console-edit --clusterrole=edit --serviceaccount=lab-tools:$sa --dry-run=client -o yaml | kubectl apply -f - >&2
fi
kubectl -n lab-tools create token "$sa" --duration=15m
