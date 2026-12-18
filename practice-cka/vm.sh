#!/bin/bash
set -eu
cd /var/tmp/cka-lab
if docker container inspect cka-guest >/dev/null 2>&1; then echo "Guest already exists"; exit 1; fi
mkdir -p vm
env/bin/python ~/homelab/practice-cka/seed.py
cp -n base.qcow2 vm/disk.qcow2
docker run --rm -u 1000:1000 -v "$PWD/vm:/vm" nanite-vm-test:trixie qemu-img resize /vm/disk.qcow2 8G
docker run -d --name cka-guest --restart unless-stopped --cpus 2.5 --memory 3500m --device /dev/kvm --group-add 992 -u 1000:1000 --cap-drop ALL --security-opt=no-new-privileges --read-only --tmpfs /tmp:size=32m --log-opt max-size=3m --log-opt max-file=2 -v "$PWD/vm:/vm" -p 10.42.0.1:2228:2222 nanite-vm-test:trixie qemu-system-x86_64 -enable-kvm -cpu host -m 2816 -smp 2 -display none -serial stdio -monitor none -drive file=/vm/disk.qcow2,if=virtio,format=qcow2 -cdrom /vm/seed.iso -nic user,model=virtio-net-pci,restrict=on,hostfwd=tcp::2222-:22
