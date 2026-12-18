"""Local stdio MCP. Only the collector's sanitized snapshot is available."""
import json, sys, time
from pathlib import Path

def respond(msg):
    method=msg['method']
    if method=='initialize':
        return dict(protocolVersion=msg['params']['protocolVersion'],capabilities={'tools':{}},serverInfo={'name':'homelab','version':'1.0'})
    if method=='ping': return {}
    if method=='tools/list':
        return {'tools':[dict(name='homelab_snapshot',description='Read current K3s readiness, internal checks and host resource usage. No mutations.',inputSchema=dict(type='object',properties={},additionalProperties=False))]}
    if method=='tools/call' and msg['params']['name']=='homelab_snapshot':
        d=(Path.home()/'.local/share/homelab-dashboard/snapshot.json').read_text()
        stale=time.time()-json.loads(d)['time']>60
        return dict(isError=stale,content=[dict(type='text',text='Snapshot is stale' if stale else d)])
    raise KeyError(method)

for line in sys.stdin:
    msg=json.loads(line)
    if 'id' not in msg:continue
    reply=dict(jsonrpc='2.0',id=msg['id'])
    try:reply['result']=respond(msg)
    except KeyError:reply['error']=dict(code=-32601,message='Unsupported method')
    except Exception:reply['error']=dict(code=-32603,message='Snapshot unavailable')
    print(json.dumps(reply),flush=True)
