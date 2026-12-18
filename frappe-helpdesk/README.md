# Frappe Helpdesk

Public URL: https://frappe.yashbhangale.site (also `/helpdesk`)

This deployment adapts the official Frappe production container topology to the
single-node K3s homelab. It uses the official `ghcr.io/frappe/helpdesk:stable`
image pinned by digest, with backend, nginx, Socket.IO, one worker consuming
`long,default,short`, and scheduler sharing a sites volume. MariaDB and separate
Redis cache/queue processes run in their own pods. The queue uses AOF persistence.

Cloudflare TLS terminates at the edge. A dedicated named tunnel
`frappe-helpdesk` routes the hostname directly to `helpdesk:8080`. No host ports,
shared tunnel restart, or shared ingress changes are needed. The namespace policy
allows incoming connections only from this namespace, including its tunnel.

The portal is branded for **Oneture Technologies**. See [branding sources, deployment
and rollback](branding/README.md). The branding Job must complete after site creation
and before first exposing the app.

## Credentials and persistence

Owner-only bootstrap credentials: `/home/yash/.local/share/frappe-helpdesk/login.txt`.
Change the Administrator password after first login. SealedSecrets contain the
bootstrap credentials and tunnel credentials; plaintext secrets must stay out of Git.

Data is stored on node `boii` under `/home/yash/.local/share/frappe-helpdesk/`:

- `sites/`: site configuration, encryption key, uploaded files, assets and bench backups.
- `database/`: MariaDB data; do not copy this directory while MariaDB is writing.
- `redis/`: durable queue state.

Static local PVs use `Retain`; the 5/8/1 GiB capacities are scheduling declarations,
not filesystem quotas. All directories share `/home` capacity. The instance has
no node failover. Keep off-host copies of backups and the Sealed Secrets recovery key.

## Deployment

On 2026-11-24, the Argo CD namespace/controller were absent from the live cluster,
so this application was deployed directly with kubectl. Existing repository GitOps
files were preserved; no shared controller was installed or restarted.

Create the three data directories above, owned by uid 1000 initially. The MariaDB
entrypoint initializes its data-directory ownership. Apply the namespace, storage,
SealedSecrets, setup ConfigMap, database, Redis and network policy first. Then:

```sh
kubectl apply -f frappe-helpdesk/create-site.yaml
kubectl -n frappe-helpdesk wait --for=condition=complete job/create-site --timeout=1800s
kubectl apply -f frappe-helpdesk/branding-config.yaml -f frappe-helpdesk/branding-job.yaml
kubectl -n frappe-helpdesk wait --for=condition=complete job/apply-oneture-branding --timeout=300s
kubectl apply -f frappe-helpdesk/app.yaml -f frappe-helpdesk/tunnel.yaml
kubectl -n frappe-helpdesk rollout status deployment/helpdesk
kubectl -n frappe-helpdesk rollout status deployment/frappe-tunnel
```

The bootstrap Job seeds image assets into the sites volume, configures dependencies,
creates the site using generated passwords, installs Helpdesk, enables scheduling,
and writes a ready marker. Keep bootstrap migrations separate from ordinary pod
starts. `kubectl apply -f frappe-helpdesk/` is also supported for this exact version;
app initialization waits for the ready marker. Do not use the upstream development
Compose file or its default admin password.

DNS points to tunnel `2548531c-e768-4936-bfa2-b8391c51fe72`. When provisioning with
cloudflared CLI, use an explicit empty config so `~/.cloudflared/config.yml` cannot
silently override the target tunnel.

## Operation

`python3 frappe-helpdesk/verify.py` checks public HTTPS, frontend assets, Socket.IO,
Administrator login, and authenticated ticket reads. It reads the private login
file without printing passwords or cookies. See `VERIFICATION.md` for deployment evidence.

The nginx container uses uid 1000 and gid 0, matching the image’s writable
configuration directories; other Frappe containers use uid/gid 1000. All Frappe
containers drop Linux capabilities and disallow privilege escalation.

Inspect all containers, not just nginx:

```sh
kubectl -n frappe-helpdesk get pods,pvc
kubectl -n frappe-helpdesk logs deployment/helpdesk -c backend
kubectl -n frappe-helpdesk logs deployment/helpdesk -c worker
kubectl -n frappe-helpdesk logs deployment/helpdesk -c scheduler
kubectl -n frappe-helpdesk exec deployment/helpdesk -c backend -- bench --site frappe.yashbhangale.site backup --with-files
```

Bench backups include database and public/private files under
`sites/frappe.yashbhangale.site/private/backups/`. Preserve the site's
`site_config.json` encryption key too. Backups on this laptop are not protection
against laptop/disk loss; copy them to storage outside this host.

Before upgrading, take a backup, record image digests, and review the upstream
migration requirements. Update all Frappe container images together, run the site's
`bench migrate` using the new image, then roll out only Helpdesk. Downgrading an
image alone does not undo database migrations.

To withdraw public access, scale only `frappe-tunnel` to zero. To stop this new
application, scale only its three Deployments down. Retain the PVs/data and secrets;
do not interrupt shared K3s, networking, SSH, Tailscale or existing tunnels.

Email delivery/inbound mail need an email provider configured in Helpdesk after
login; no SMTP credentials or outgoing notification channels are configured here.

Upstream references:
- https://github.com/frappe/helpdesk#production-setup
- https://github.com/frappe/frappe_docker/blob/main/compose.yaml
