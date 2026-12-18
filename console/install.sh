#!/bin/bash
set -eu
cd "$(dirname "$0")"
unit(){
cat > "$HOME/.config/systemd/user/lab-$1.service" <<EOF
[Unit]
Description=Homelab $1
[Service]
WorkingDirectory=$PWD
Environment=PATH=%h/.local/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=$2
Restart=always
RestartSec=8
UMask=0077
NoNewPrivileges=yes
MemoryMax=$3
[Install]
WantedBy=default.target
EOF
}
unit headlamp '%h/.local/bin/kubectl -n lab-tools port-forward --address 127.0.0.1 svc/headlamp 14466:4466' 160M
unit jenkins '%h/.local/bin/kubectl -n lab-tools port-forward --address 127.0.0.1 svc/jenkins 18080:8080' 160M
unit collect '/usr/bin/python3 collect.py' 192M
if test -f web.py; then
unit portal '/usr/bin/python3 web.py' 128M
unit companion '/usr/bin/python3 web.py private' 768M
unit edge '/usr/local/bin/cloudflared tunnel --config %h/homelab/console/edge.yml run' 160M
fi
systemctl --user daemon-reload
systemctl --user enable --now lab-{headlamp,jenkins,collect}.service
if test -f web.py; then systemctl --user enable --now lab-{portal,companion,edge}.service; fi
