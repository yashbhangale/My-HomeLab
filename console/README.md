# Homelab console

Open [Homelab](https://homelab.yashbhangale.com) with the existing dashboard login stored in `~/.local/share/homelab-dashboard/console-login.txt`. The [previous launcher](https://dashboard.yashbhangale.com) and [uptime history](https://status.yashbhangale.com) still run independently. Older checks include retired services. Use the live inventory for current desired state.

## Private tools

Codex uses Tailscale Serve in TCP mode on port 18441. It forwards to loopback and requires no SSH tunnel. For Headlamp and Jenkins on boii, open the links under Admin. From another device with Tailscale and SSH access, keep this connection open while using them.

```sh
ssh -N -L 14466:127.0.0.1:14466 -L 18080:127.0.0.1:18080 yash@boii
```

- [Headlamp](http://127.0.0.1:14466) uses the in-cluster API and your short-lived login token. On boii run `bash ~/homelab/console/headlamp-token.sh` and paste the result into token login. The helper uses your existing kubeconfig. The default view role cannot list Secrets. For changes, run the helper with one namespace as its argument, such as `development`. That grants Kubernetes edit access including access to Secrets in that namespace. Use only for trusted namespaces. Tokens expire after 15 minutes. The account and role binding persist. Revoke an edit binding with `kubectl -n development delete rolebinding lab-console-edit` for that example. Keep availability-critical services online.
- [Jenkins](http://127.0.0.1:18080) needs first-run setup. Read the unlock code in a private terminal with `kubectl -n lab-tools exec deploy/jenkins -- cat /var/jenkins_home/secrets/initialAdminPassword`. Create the owner account and select only required plugins. Back up the Jenkins PVC before upgrades. The single controller has a 448 MiB heap and 896 MiB container limit. Use separate agents for heavy builds. No Docker socket, kubeconfig or service account token is mounted in Jenkins.
- [Ask Codex](http://100.111.171.112:18441) uses the dashboard password and local Codex ChatGPT sign-in. Run `codex login` on boii if the session expires. Each question sends the snapshot and question to Codex. No automatic AI polling. The companion uses an ephemeral read-only session with shell and web search disabled. For normal Codex sessions, the homelab MCP server exposes only `homelab_snapshot`. The homelab-health skill explains units and triage.

## Operation

The host runs six user units with lingering enabled. The collector reads Kubernetes via the owner's kubeconfig and writes a mode-600 snapshot by atomic replacement. The authenticated portal and separate private companion bind loopback. Only the portal has a Cloudflare route. These processes share the host user, so protect that account. K3s runs the tools in lab-tools with ingress denied. Port forwards reconnect automatically.

```sh
cd ~/homelab/console
systemctl --user is-active lab-{edge,portal,collect,companion,headlamp,jenkins}
kubectl get ns -L homelab.yashbhangale.com/group
kubectl get pods,pvc -n lab-tools
python3 verify.py
```

The launcher catalog lives in index.html. Add new HTTP probes in collect.py. Workloads, services, pods, claims and namespace usage are discovered automatically. HTTP checks cover internal landing pages. A successful response does not verify external DNS, credentials or a complete transaction. The collector samples every 15 seconds plus collection time. Network counters cover wired and Wi-Fi traffic. Restart counts span the life of retained pod records. Claim requests are not measured disk usage.

## Reproduction and fallback

The checked-in source for the tool manifests is admin.py. Render with `python3 admin.py > admin.yaml`, preview with `kubectl diff -f admin.yaml` and review before applying. groups.sh adds namespace labels. install.sh writes and enables the six user units on boii. It assumes existing dashboard credentials, the local tunnel credential referenced by edge.yml and the proxied DNS record. No secret belongs in Git. Restore the MCP registration with `codex mcp add homelab -- /usr/bin/python3 /home/yash/homelab/console/snapshot_mcp.py`.

For a portal fault use the previous launcher. To withdraw the new public route remove only the homelab CNAME pointing to the tunnel in edge.yml. Preserve original dashboard DNS, existing tunnels, lab-tools and its PVC. Namespace labels can be removed individually with `kubectl label namespace NAME homelab.yashbhangale.com/group-`. Avoid applying unrelated dirty manifests or pushing watched branches as part of recovery.

## Capacity review · 2026-12-18

High priority — /home had about 5.5 GiB available. Check backups and growth before adding datasets. The private vault and local dashboard history share this partition. Local-path storage is single-node and has no automatic failover.

Medium priority — three retained failed pods in Open WebUI and Supabase had unknown container status. Check current controllers and events before cleanup. The running Open WebUI StatefulSet was ready. Supabase was scaled to zero.

The new tools have HTTP readiness checks and explicit resource requests and limits. Validate with kubectl top pods and the deployment ready counts above. Existing workloads were left running at their configured replica counts. No autoscalers or disruption budgets were found.
