# CKA Practice

Open [the exam desk](https://cka.yashbhangale.com). The single-user password is in
`~/.config/practice-cka/password` on boii, mode 0600. Keep it private. Anyone with
this password can administer the guest VM, including its operating system.
The app signs you in for 12 hours. Use a desktop browser. Open references in
separate tabs, use Ctrl+Shift+C/V in the terminal, and resize the question pane
from its bottom right corner. Reconnect opens a new shell.

## Exam behavior

Harbor, Summit and Orbit each have 16 tasks, 120 minutes and 100 possible points.
The practice target is 66. Weights follow the [CNCF domains](https://www.cncf.io/training/certification/cka/).
The reference list follows the [Linux Foundation resource guide](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed).
These are original exercises. The interface, grade rules, version and difficulty
are independent of the official exam. There is no proctor, browser lockdown,
multi-node environment or kubeadm control plane. The installed Gateway API CRDs
and Ingress support API exercises only. There is no external traffic controller.

The clock starts after provisioning, continues across refreshes, and triggers
server-side submission even if the browser closes. Flags and completion marks
are browser-local. They do not affect points. The grader checks resource fields
and readiness at submission. Each task is all or nothing. Wait for rollouts to
finish. Valid alternative solutions can be missed. The last task report and up
to 50 scores persist on the exam PVC. One person can use the lab at a time.

Starting another attempt clears harbor, summit, orbit and named exercise cluster
resources in the VM. It does not restore the whole VM. Keep unrelated files,
cluster configuration and user accounts unchanged. Do not store personal data in
the VM. Changes outside the exercise scope can affect later attempts.

## Deployment on boii

The host K3s namespace is `practice-cka`. The exam pod has no service account token.
A dedicated Cloudflare tunnel forwards the proxied CNAME to the exam Service.
The app accepts authenticated WebSockets from the public origin. It connects
to the VM with a pinned SSH host key. NetworkPolicy allows the tunnel to reach
the app and limits app egress to the guest SSH route. Docker DNAT on this host
changes 10.42.0.1 port 2228 to 172.17.0.2 port 2222. If the container address
changes, verify the new address before updating the corresponding /32 in deploy.yaml.

The Docker container cka-guest runs unprivileged QEMU with KVM, a 2816 MiB
Debian 12 guest, two virtual CPUs and an 8 GiB virtual disk. QEMU user networking
uses restrict=on with a single inbound SSH forward. Student has guest sudo.
The live guest uses IPv6 single-stack K3s v1.35.5+k3s1, Helm 3, Gateway API
v1.4.1 standard CRDs and cached nginx:1.25, nginx:1.28-alpine and busybox:1.37.
Image pulls from the Internet are unavailable. Docker has an unless-stopped
policy. Host boot recovery has not been tested.

The private directory /var/tmp/cka-lab is excluded from age cleanup by
/etc/tmpfiles.d/practice-cka.conf. It contains the disk under vm/, the verified
Debian base image, seed ISO, image archives, gateway.yaml, SSH material and local
verification scripts. Preserve it. The bootstrap scripts seed.py and vm.sh are
for a new VM only. They depend on the local nanite-vm-test:trixie image, host
binaries, pycdlib, the eight image tarballs and candidate.pub. Gateway API CRDs
were applied separately inside the VM with server-side apply. A rebuilt VM needs
a newly verified SSH host pin. Never run prep.sh on the host.

This deployment was applied directly. It uses a local containerd image and two
out-of-repository Secrets, lab (key, password, pin) and cka-tunnel-credentials
(credentials.json). The repository alone is not a backup. No Git push is required.

## Maintenance

From this directory, use `npm test` to check the bank. Run `bash build.sh VERSION`
with a fresh integer version to build, import and roll out an update when idle.
This replaces the exam pod, invalidating sessions. Reapply an earlier image tag
in deploy.yaml to roll back while the local image remains available.
For a public access rollback remove only the cka DNS record and dedicated
cka-tunnel deployment. Keep the exam PVC and guest disk.

Read-only checks on the host

```sh
kubectl -n practice-cka get deploy,pods,svc,pvc,networkpolicy
kubectl -n practice-cka logs deploy/exam --tail=20
docker inspect -f '{{.NetworkSettings.Networks.bridge.IPAddress}}' cka-guest
curl -fsS https://cka.yashbhangale.com/health
```

The health endpoint checks the web service. A real exam also depends on the
guest, SSH, and its Kubernetes API. Avoid starting a test to check availability
during someone else's practice session.
