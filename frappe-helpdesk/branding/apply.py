"""Apply Oneture branding using native settings and a versioned frontend overlay.
Run inside the pinned Helpdesk image: env/bin/python /branding/apply.py
"""
import json
import os
import hashlib
import shutil
from pathlib import Path
import frappe

SITE = 'frappe.yashbhangale.site'
BRAND = 'Oneture Technologies'
BASE = Path('/home/frappe/frappe-bench')
SOURCE = Path('/branding')
ASSET_VERSION = 'oneture-v1'
URL = '/files/' + ASSET_VERSION

os.chdir(BASE / 'sites')
frappe.init(site=SITE, sites_path='.')
frappe.connect()
frappe.set_user('Administrator')
private = BASE / 'sites' / SITE / 'private' / 'branding-before-oneture.json'
if not private.exists():
    before = {dt: frappe.get_single(dt).as_dict() for dt in ['HD Settings','Website Settings','Navbar Settings','System Settings']}
    private.write_text(frappe.as_json(before))
    private.chmod(0o600)

public = BASE / 'sites' / SITE / 'public' / 'files'
public.mkdir(parents=True, exist_ok=True)
for name in ['logo','favicon']:
    data = (SOURCE / 'oneture-{}.png'.format(name)).read_bytes()
    file_name = 'oneture-{}.png'.format(name)
    # Use supported File records so the uploads remain manageable in Frappe.
    if not frappe.db.exists('File', {'file_url':'/files/' + file_name}):
        from frappe.utils.file_manager import save_file
        save_file(file_name, data, 'HD Settings', 'HD Settings', is_private=0)
    else:
        (public / file_name).write_bytes(data)

# Source stays unchanged. The copy has its own URL prefix to avoid stale chunks.
dest = public / ASSET_VERSION
shutil.copytree(BASE / 'assets/helpdesk/desk', dest, dirs_exist_ok=True)
replacements = {'/assets/helpdesk/desk': URL, 'Frappe Helpdesk Mobile':'Oneture Support Mobile', 'Frappe Helpdesk':BRAND + ' Support', 'https://t.me/frappedesk':'https://oneture.com/contact-us'}
changed = []
for path in dest.rglob('*'):
    if path.suffix not in ['.js','.css','.json','.webmanifest','.html']:
        continue
    value = path.read_text()
    original = value
    for old,new in replacements.items(): value=value.replace(old,new)
    if value != original:
        path.write_text(value)
        changed.append(str(path.relative_to(dest)))
manifest = {'name':BRAND + ' Support','short_name':'Oneture','id':'/helpdesk','start_url':'/helpdesk','scope':'/','display':'standalone','background_color':'#ffffff','theme_color':'#167ea5','description':'Support portal for Oneture Technologies.','icons':[{'src':'/files/oneture-favicon.png','sizes':'32x32','type':'image/png','purpose':'any'}]}
(dest / 'manifest.webmanifest').write_text(json.dumps(manifest))

settings = frappe.get_single('HD Settings')
settings.brand_name = BRAND
# BrandLogo is rendered in a square 32px slot; use the official symbol there.
settings.brand_logo = '/files/oneture-favicon.png'
settings.favicon = '/files/oneture-favicon.png'
settings.save(ignore_permissions=True)
website = frappe.get_single('Website Settings')
website.app_name = BRAND + ' Support'
website.title_prefix = BRAND
website.app_logo = '/files/oneture-logo.png'
website.banner_image = '/files/oneture-logo.png'
website.footer_logo = '/files/oneture-logo.png'
website.favicon = '/files/oneture-favicon.png'
website.copyright = 'Oneture Technologies Pvt. Ltd.'
website.footer_powered = 'Oneture Technologies · Support Portal'
website.address = 'Oneture Technologies\nhttps://oneture.com\nhello@oneture.com'
website.show_footer_on_login = 1
style = '''<style id="oneture-branding">.for-login .app-logo,.for-signup .app-logo,.for-forgot .app-logo{width:180px!important;max-height:64px!important;object-fit:contain}.for-login .page-card-head h4{color:#167ea5}a{--oneture-brand:#167ea5}</style>'''
if 'id="oneture-branding"' not in (website.head_html or ''):
    website.head_html = (website.head_html or '') + '\n' + style
if not any(row.url == '/about-oneture' for row in website.footer_items):
    website.append('footer_items', {'label':'Oneture Technologies','url':'/about-oneture'})
website.save(ignore_permissions=True)
nav = frappe.get_single('Navbar Settings')
nav.app_logo = '/files/oneture-favicon.png'
nav.save(ignore_permissions=True)
frappe.db.set_single_value('System Settings','app_name',BRAND + ' Support')
page = frappe.get_doc('Web Page', 'about-oneture') if frappe.db.exists('Web Page', 'about-oneture') else frappe.new_doc('Web Page')
page.name = 'about-oneture'
page.title = 'About Oneture Technologies'
page.route = 'about-oneture'
page.published = 1
page.content_type = 'HTML'
page.main_section = '''<section style="max-width:760px;margin:48px auto;padding:24px"><img src="/files/oneture-logo.png" alt="Oneture Technologies" width="221" height="63"><h1>Oneture Technologies Support</h1><p>Create tickets, track support requests, and connect with our team.</p><h2>About Oneture</h2><p>Oneture Technologies helps clients build digital products and transform their businesses through technology and data.</p><p>Our services include product development, big data, AI/ML and automation, and generative AI.</p><p><a href="https://oneture.com" target="_blank" rel="noopener">Visit our official website</a> · <a href="https://oneture.com/contact-us">Contact Oneture</a></p><p>General enquiries: <a href="mailto:hello@oneture.com">hello@oneture.com</a></p><p><a href="/helpdesk">Open the support portal</a></p></section>'''
page.save(ignore_permissions=True)
frappe.db.commit()
frappe.clear_cache()
from frappe.website.utils import clear_website_cache
clear_website_cache()
print(json.dumps({'brand_name':BRAND,'logo':website.app_logo,'favicon':settings.favicon,'asset_version':ASSET_VERSION,'patched_assets':len(changed)}))
frappe.destroy()
