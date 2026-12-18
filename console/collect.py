import json, os, shutil, subprocess, time, traceback
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import build_opener, ProxyHandler
from urllib.error import HTTPError

def kube(*args):
    return json.loads(subprocess.check_output(['kubectl','--request-timeout=6s','get',*args],timeout=12))['items']

def cpu():
    a=list(map(int,Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    return sum(a),sum(a[3:5])

def check(url):
    try:
        with build_opener(ProxyHandler({})).open(url,timeout=3) as r: return r.status
    except HTTPError as e: return e.code
    except OSError: return 0

def collect():
    global prev,netprev
    now=cpu()
    used=100*(1-(now[1]-prev[1])/max(1,now[0]-prev[0]))
    prev=now
    m={s.split(':')[0]:int(s.split()[1]) for s in Path('/proc/meminfo').read_text().splitlines()}
    volumes={}
    for path in ['/','/home']:
        disk=shutil.disk_usage(path)
        volumes[path]=[disk.used//1024,disk.free//1024]
    net=traffic()
    rate=[round((net[i]-netprev[i])/1024/(net[2]-netprev[2]),1) for i in range(2)]
    netprev=net
    phases={}; claims={}
    key=lambda x:x['metadata']['namespace']+'/'+x['metadata']['name']
    items=kube('deploy,sts,ds,svc,pods,pvc','-A','-o','json')
    rows=[]; services={}; pods={}; totals={}
    for x in items:
        k=key(x); ns=k.split('/')[0]; s=x['spec']; t=x['status']
        if x['kind']=='Service':
            services[k]=[p['port'] for p in s.get('ports',[])]
        elif x['kind']=='PersistentVolumeClaim':
            claims[k]=[t.get('phase','Unknown'),s['resources']['requests']['storage']]
        elif x['kind']=='Pod':
            phases[k]=t.get('phase','Unknown')
            pods[k]=sum(c['restartCount'] for c in t.get('containerStatuses',[]))
        else:
            rows.append([k,t.get('readyReplicas',t.get('numberReady',0)),s.get('replicas',t.get('desiredNumberScheduled',0))])
    try:
        for x in kube('--raw','/apis/metrics.k8s.io/v1beta1/pods'):
            ns=key(x).split('/')[0]
            v=totals.setdefault(ns,[0,0])
            for c in x['containers']:
                for i,u in enumerate(['cpu','memory']):
                    a=c['usage'][u]
                    for suffix,f in [('Ki',1/1024),('Mi',1),('Gi',1024),('n',1e-6),('u',.001),('m',1),('',1000 if not i else 1/1048576)]:
                        if a.endswith(suffix):
                            v[i]+=float(a.removesuffix(suffix))*f
                            break
    except Exception: traceback.print_exc()
    urls={'headlamp':'http://127.0.0.1:14466/','jenkins':'http://127.0.0.1:18080/login'}
    for x in items:
        if x['kind']=='Service' and key(x) in targets and services[key(x)]:
            urls[key(x)]=f"http://{x['spec']['clusterIP']}:{services[key(x)][0]}/"
    with ThreadPoolExecutor(6) as pool: checks=dict(zip(urls,pool.map(check,urls.values())))
    return dict(time=int(time.time()),cpu=round(used,1),ram=[m['MemTotal']-m['MemAvailable'],m['MemTotal']],swap=[m['SwapTotal']-m['SwapFree'],m['SwapTotal']],volumes=volumes,network=rate,phases=phases,claims=claims,uptime=int(float(Path('/proc/uptime').read_text().split()[0])),load=os.getloadavg(),pods=len(pods),restarts=sum(pods.values()),rows=sorted(rows),services=services,usage={n:list(map(round,v)) for n,v in totals.items()},checks=checks)

targets=set('homeassistant/homeassistant jellyfin/jellyfin kavita/kavita openwebui/openwebui-open-webui wetty/wetty frappe-helpdesk/helpdesk passwords/vaultwarden practice-cka/exam practice-terraform/exam'.split())
def traffic():
    rows=[line.split()[1:] for line in Path('/proc/net/dev').read_text().splitlines() if line.strip().startswith(('wlp4s0:', 'eno1:'))]
    return sum(int(r[0]) for r in rows),sum(int(r[8]) for r in rows),time.monotonic()
netprev=traffic()
prev=cpu()
time.sleep(1)
out=Path.home()/'.local/share/homelab-dashboard/snapshot.json'
while True:
    try:
        data=collect()
        tmp=out.with_suffix('.tmp')
        tmp.write_text(json.dumps(data))
        tmp.replace(out)
    except Exception: traceback.print_exc()
    time.sleep(15)
