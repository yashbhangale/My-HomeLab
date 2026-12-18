import pycdlib,io,glob,os
iso=pycdlib.PyCdlib()
iso.new(vol_ident='cidata',rock_ridge='1.09')
def add(name,data):
 b=data.encode()
 iso.add_fp(io.BytesIO(b),len(b),('/USER.;1' if name=='user-data' else '/META.;1'),rr_name=name)
add('meta-data','instance-id: cka01\nlocal-hostname: controlplane\n')
add('user-data',"""#cloud-config
users:
 - name: student
   shell: /bin/bash
   sudo: ALL=(ALL) NOPASSWD:ALL
   ssh_authorized_keys:
    - """+open('candidate.pub').read().strip()+"""
ssh_pwauth: false
write_files:
 - path: /etc/systemd/system/k3s.service
   content: |
     [Unit]
     After=network-online.target
     Wants=network-online.target
     [Service]
     ExecStartPre=-/usr/sbin/ip route add default via 10.0.2.2
     ExecStart=/usr/local/bin/k3s server --disable=traefik,servicelb --prefer-bundled-bin --write-kubeconfig-mode=644
     Delegate=yes
     KillMode=process
     Restart=always
     RestartSec=5
     [Install]
     WantedBy=multi-user.target
runcmd:
 - |
   set -ex
   mkdir -p /mnt/seed /var/lib/rancher/k3s/agent/images
   mount -o ro /dev/sr0 /mnt/seed
   cp /mnt/seed/*.tar /var/lib/rancher/k3s/agent/images/
   install /mnt/seed/k3s /mnt/seed/helm /usr/local/bin/
   ln -s k3s /usr/local/bin/kubectl
   echo 'export KUBECONFIG=/etc/rancher/k3s/k3s.yaml' >> /etc/profile
   echo 'alias k=kubectl' >> /home/student/.bashrc
   echo 'export KUBE_EDITOR=vi' >> /home/student/.bashrc
   systemctl enable --now k3s
   /usr/local/bin/kubectl completion bash > /home/student/.kube-completion
   echo "source ~/.kube-completion" >> /home/student/.bashrc
   echo "complete -o default -F __start_kubectl k" >> /home/student/.bashrc
   touch /home/student/.hushlogin
""")
files=sorted(glob.glob('*:*.tar'))
assert len(files)==8 and all(os.stat(f).st_size>100000 for f in files)
for i,f in enumerate(files+['/usr/local/bin/k3s','/usr/local/bin/helm']):
 iso.add_file(f,'/FILE%d.;1'%i,rr_name=('%d.tar'%i if i<8 else os.path.basename(f)))
iso.write('vm/seed.iso')
