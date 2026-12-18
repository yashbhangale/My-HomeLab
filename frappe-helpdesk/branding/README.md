# Oneture Technologies branding

Official sources collected 2026-11-24:

- https://oneture.com/ — company name, wordmark, favicon and service categories.
- https://oneture.com/about-us — company overview.
- https://oneture.com/contact-us — published contact `hello@oneture.com` and legal company name.

`company.json` records the exact original asset URLs. PNGs in `assets/` are
unmodified downloads from the official site. The horizontal logo is used for login
and company information; the official square favicon fits the 32px sidebar slot.

Native `HD Settings`, `Website Settings`, `Navbar Settings`, and System Settings
hold the name, images, login/footer identity, and title prefix. A published
`/about-oneture` Web Page contains a short company overview and official links.
No address, support mailbox, SMTP account, working hours, or service commitment
was invented. General contact information does not enable email delivery.

The pinned image also has hardcoded frontend names and mobile metadata. The
branding Job copies its 22 MB frontend into the persistent site's public files
at `/files/oneture-v1`, adjusts only presentation strings, asset paths, and the
community Support link, and writes a branded web manifest. Original source files,
license notices, and backend API/module names remain intact. A ConfigMap supplies
the branded Jinja page template to the backend via a read-only subPath mount.
No browser DOM rewriting is used. Old asset URLs remain available for existing tabs.

## Apply

The site-creation Job must finish first. From the homelab repository:

```sh
kubectl apply -f frappe-helpdesk/branding-config.yaml
kubectl apply -f frappe-helpdesk/branding-job.yaml
kubectl -n frappe-helpdesk wait --for=condition=complete job/apply-oneture-branding --timeout=300s
kubectl apply -f frappe-helpdesk/app.yaml
kubectl -n frappe-helpdesk rollout status deployment/helpdesk
python3 frappe-helpdesk/verify.py
```

The Job waits for the site's bootstrap marker and uses native Frappe settings/File
records. Before the first change, the original singleton settings are saved at
`sites/frappe.yashbhangale.site/private/branding-before-oneture.json` (mode 0600).
A full database/files backup was taken at `20261124_091000` before branding.

To rerun after editing, run `python3 frappe-helpdesk/branding/generate.py`,
then delete only the completed branding Job and apply it again. To change the template, also update the template checksum annotation
in `app.yaml` and replace only the Helpdesk pod. SubPath ConfigMap mounts do not
refresh inside an existing container.

This overlay is coupled to the pinned Helpdesk image. Before an image upgrade,
review its HTML boot sequence and frontend paths, select a new versioned public
asset directory, rebuild the overlay, and verify authentication, assets and ticket
APIs. Assets and singleton settings persist across ordinary pod replacements.
Keep previous versioned assets while clients may still have open sessions.

For rollback, remove the backend's branding-template mount from `app.yaml` and
restore the saved settings or the pre-branding bench backup. Keep uploaded files,
tickets and database volumes. No host or shared tunnel changes are required.

## Validation

The template is checked with Jinja StrictUndefined before deployment. Public
HTTPS checks cover root/Helpdesk title, login text and horizontal logo, native
branding configuration, uploaded image digests, branded manifest, company page,
entry JS/CSS and imported chunks, login, ticket reads and Socket.IO.
A connected browser was unavailable, so no screenshot or browser rendering claim
is made. Node syntax checks validate the modified JavaScript bundles.
