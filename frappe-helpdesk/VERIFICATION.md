# Deployment evidence — 2026-11-24

Target verified: kubectl context `default`, API `https://127.0.0.1:6443`,
node `boii`, K3s v1.35.5+k3s1. All new resources use namespace `frappe-helpdesk`,
except the three explicitly named local PersistentVolumes.

## Findings and disposition

- High, capacity: root had only 14 GiB free before installation. The Helpdesk image
  consumes additional root image storage; about 9.5 GiB remains afterward (93% used).
  Database/sites/queue volumes are instead placed on `/home`, with 25 GiB free.
  Verified kubelet eviction threshold is 5% available; DiskPressure remains false.
  No existing files/images were deleted and runtime storage was not reconfigured.
  Continue monitoring root free space before adding more images.
- Medium, image permissions: the first nginx container failed to write its config
  with gid 1000. `app.yaml` now uses the image's expected gid 0 for nginx while
  retaining uid 1000, dropped capabilities, and no privilege escalation. The final
  replacement app pod has all five containers ready and zero restarts.
- Medium, lifecycle: Argo CD manifests exist in the repository, but its namespace
  and controller are absent live. This deployment uses kubectl directly and is
  not continuously reconciled by Argo CD. No shared controller was installed.
- Compatibility note: MariaDB 11.8.9 follows the current official Frappe Docker
  database configuration. Frappe 15's older installer emits an untested-version
  warning for versions above 10.8. Site installation, authentication, ticket reads,
  worker checks, and SQL backup all passed on this exact combination; broader
  long-term compatibility is not established by these checks.

## Verified

- Kubernetes server-side dry run accepted every manifest; Git diff whitespace check passed.
- Official Helpdesk image pinned to digest
  `sha256:1f2c2f4e2dad3f9e83f3ab699332a393ff50db5642616644e27c84107cd98975`.
  Live apps: Frappe 15.126.0, Helpdesk 1.32.0, Telephony 0.0.1.
- Bootstrap Job completed; database, sites and queue PVCs are Bound with Retain PVs.
- App pod 5/5 Ready, Redis 2/2 Ready, database 1/1 Ready, tunnel 1/1 Ready.
- Dedicated Cloudflare tunnel registered four QUIC connections; DNS provisioned
  against its UUID using an explicit empty CLI config, avoiding the default tunnel override.
- Public TLS-validated `GET /api/method/ping` returned `pong`.
- Public `/helpdesk` returned 200; its JS/CSS/service-worker assets returned 200.
- Root `/` serves Helpdesk after configuring Website Settings and clearing website cache.
- Socket.IO Engine.IO 4 polling handshake returned a session.
- Administrator login succeeded; authenticated identity and HD Ticket reads succeeded.
  The one visible ticket is Helpdesk's upstream welcome ticket; no test ticket was created.
- `bench doctor` reported one worker online and no queued jobs; scheduling was enabled.
- Initial `bench backup --with-files` completed, including database, site config,
  public files and private files, in the site's private backup directory.
- Plaintext credential scan of the new service files passed; secrets are sealed in Git.
- Observed new application footprint approximately 457 MiB total across app, database,
  Redis and tunnel. Node memory approximately 68%; no memory/disk/PID pressure.
- Temporary image-inspection pod removed. Existing tunnel and availability-critical
  host services were not stopped or restarted. Existing unrelated Git edits were preserved.

## Not run / limitations

No email provider configured; inbound/outbound email delivery was not tested.
No off-host backup destination or restore drill was configured. Backups and local
PVs remain on the same laptop. Host reboot/failover and broad load tests were not run.

## Oneture branding update — 2026-11-24

Official wordmark/favicon downloaded from oneture.com; exact origins recorded in
`branding/company.json`. Verified public image bytes match the originals.
Native branding settings now identify Oneture Technologies; login uses the
horizontal wordmark and sidebar uses the square company symbol. Login text,
root/Helpdesk titles, mobile manifest and `/about-oneture` company page were
verified over public HTTPS. The modified JS bundles passed Node syntax checks.
Public entry assets, imported JS chunks, Socket.IO, Administrator authentication,
and authenticated ticket reads passed after the replacement app pod became ready.
A first template attempt failed because `site_name` was unavailable in context;
this was corrected to `boot.site_name`, strictly rendered before rollout and
verified over HTTPS afterward. Final Helpdesk pod is 5/5 Ready with zero restarts.
No shared tunnel, K3s or host service was restarted. Pre-change backup:
`20261124_091000`; original settings also retained privately for rollback.
Browser surfaces were unavailable; screenshots and rendered UI interaction were
not tested. Email delivery remains unconfigured.
