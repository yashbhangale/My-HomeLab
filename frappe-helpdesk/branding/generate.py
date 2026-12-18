"""Regenerate the Kubernetes branding ConfigMap and template checksum."""
from pathlib import Path
import base64
import hashlib
import yaml

branding = Path(__file__).resolve().parent
root = branding.parent
template = (branding / 'index.html').read_text()
config = {'apiVersion':'v1','kind':'ConfigMap','metadata':{'name':'oneture-branding','namespace':'frappe-helpdesk'},'data':{'apply.py':(branding/'apply.py').read_text(),'index.html':template},'binaryData':{f'oneture-{name}.png':base64.b64encode((branding/'assets'/f'oneture-{name}.png').read_bytes()).decode() for name in ['logo','favicon']}}
(root/'branding-config.yaml').write_text(yaml.safe_dump(config,sort_keys=False))
path = root/'app.yaml'
documents=list(yaml.safe_load_all(path.read_text()))
documents[0]['spec']['template']['metadata'].setdefault('annotations',{})['oneture-branding-sha256']=hashlib.sha256(template.encode()).hexdigest()
path.write_text(yaml.safe_dump_all(documents,sort_keys=False))
print('Updated branding-config.yaml and template checksum in app.yaml')
