import requests, pathlib, json
path=pathlib.Path.home()/'.local/share/homelab-dashboard/console-login.txt'
auth=tuple(s.split(': ',1)[1] for s in path.read_text().splitlines() if s.startswith(('Username','Password')))
url='https://homelab.yashbhangale.com'
for route in ['/','/data']:
    assert requests.get(url+route,timeout=12).status_code==401
    r=requests.get(url+route,auth=auth,timeout=12)
    print(route,r.status_code,len(r.content))
    r.raise_for_status()
assert requests.post(url+'/ask',auth=auth,timeout=12).status_code==403
print('private route blocked')
