# Kasm (retired)

Removed on 2026-12-01. These manifests are retained for [recovery](RECOVERY.md). Keep the private backup outside Git. The shared tunnel still points to port 443.

## Single persistent Ubuntu workspace

In the Kasm admin UI, add only one Ubuntu workspace using a pinned Kasm image,
such as `kasmweb/ubuntu-jammy-desktop:1.19.0`. Set its persistent profile path
to `/profiles/ubuntu/{user_id}` and enable **Enforce Workspace Persistent
Profile**. Set GPU count to `0` because this node has no NVIDIA GPU.
