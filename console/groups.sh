#!/bin/bash
set -eu
label_group() {
  group=$1
  shift
  kubectl label namespace "$@" "homelab.yashbhangale.com/group=$group" --dry-run=server >/dev/null
  kubectl label namespace "$@" "homelab.yashbhangale.com/group=$group"
}
label_group workspace obsidian filebrowser nextcloud paperless frappe-helpdesk openwebui
label_group media jellyfin kavita qbittorrent homeassistant
label_group development development practice-cka practice-terraform supabase
label_group operations dashboard wetty passwords cloudflared
