# Homelab monitoring

The kube-prometheus-stack installation is managed by `application.yaml`. Custom
dashboards and alerts live in `homelab-observability.yaml` so they can be updated
without restarting Grafana or Prometheus.

## Included views

- **Homelab / Command Center** — host pressure, K3s health, storage growth,
  workload availability, restarts, network traffic and active alerts.
- **Node Exporter Full** — detailed Linux CPU, memory, disk and network metrics.
- **Kubernetes / Views / Global** — drill-down cluster and workload overview.
- The kube-prometheus-stack built-in dashboards remain available.

## Alert behavior

The `homelab-alerts` PrometheusRule covers root disk pressure, predicted disk
exhaustion, memory/swap pressure, node readiness, deployment availability,
container restarts, Cloudflare tunnel and Kasm availability, and PVC capacity.

Alerts appear in Grafana and Alertmanager and are delivered through Gmail to
`yashbhangale9@gmail.com`. The SMTP app password is held only in the Kubernetes
Secret `alertmanager-gmail-smtp`; it is intentionally not committed to this repo.

Apply or update the additions without restarting the monitoring stack:

```bash
kubectl apply -f monitoring/homelab-observability.yaml
```
