from pathlib import Path
import requests,re,json
base='https://frappe.yashbhangale.site'
s=requests.Session()
r=s.get(base+'/api/method/ping',timeout=30);r.raise_for_status();assert r.json()['message']=='pong';print('HTTPS API: verified')
r=s.get(base+'/helpdesk',timeout=30);r.raise_for_status();assert 'text/html' in r.headers.get('Content-Type','');print('Helpdesk page:',r.status_code)
assets=re.findall(r'(?:src|href)=["\'](/(?:assets|files)/[^"\']+\.(?:js|css)(?:\?[^"\']*)?)["\']',r.text)
assert assets,'No Helpdesk JS/CSS assets found'
for a in assets:
 ar=s.get(base+a,timeout=30);ar.raise_for_status();assert 'text/html' not in ar.headers.get('Content-Type','');print('Asset verified:',a)
r=s.get(base+'/socket.io/?EIO=4&transport=polling',timeout=30);r.raise_for_status();assert r.text.startswith('0{');print('Socket.IO handshake: verified')
password=Path('/home/yash/.local/share/frappe-helpdesk/login.txt').read_text().splitlines()[2].split(': ',1)[1]
r=s.post(base+'/api/method/login',data={'usr':'Administrator','pwd':password},timeout=30);r.raise_for_status();assert r.json().get('message')=='Logged In';print('Administrator authentication: verified')
r=s.get(base+'/api/method/frappe.auth.get_logged_user',timeout=30);r.raise_for_status();assert r.json()['message']=='Administrator';print('Authenticated session: verified')
r=s.get(base+'/api/resource/HD Ticket',params={'fields':json.dumps(['name','subject']),'limit_page_length':2},timeout=30);r.raise_for_status();assert 'data' in r.json();print('Helpdesk ticket API: verified; visible tickets:',len(r.json()['data']))
r=s.get(base+'/helpdesk',timeout=30);r.raise_for_status();assert 'Administrator' in r.text;print('Authenticated Helpdesk page: verified')
s.get(base+'/api/method/logout',timeout=30)
