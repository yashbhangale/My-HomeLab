from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import base64, hmac, json, subprocess, sys, threading, time

private=len(sys.argv)>1
port=18441 if private else 18440
hosts={'127.0.0.1:18441','100.111.171.112:18441'} if private else {'homelab.yashbhangale.com'}
folder=Path.home()/'.local/share/homelab-dashboard'
login=dict(x.split(': ',1) for x in (folder/'console-login.txt').read_text().splitlines() if ': ' in x)
auth=b'Basic '+base64.b64encode((login['Username']+':'+login['Password']).encode())
busy=threading.Lock()
class Handler(BaseHTTPRequestHandler):
    def reply(self,code,body=b'',mime='text/plain'):
        self.send_response(code)
        if code==401:self.send_header('WWW-Authenticate','Basic realm="Homelab"')
        self.send_header('Cache-Control','private, no-store')
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header('Referrer-Policy','no-referrer')
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(body)

    def allowed(self):
        if self.headers.get('Host') not in hosts:self.reply(403)
        elif not hmac.compare_digest(self.headers.get('Authorization','').encode(),auth):self.reply(401)
        else:return True

    def do_GET(self):
        if not self.allowed():return
        if self.path=='/':return self.reply(200,Path('chat.html' if private else 'index.html').read_bytes(),'text/html')
        if self.path=='/data':return self.reply(200,(folder/'snapshot.json').read_bytes(),'application/json')
        self.reply(404)

    do_HEAD=do_GET

    def do_POST(self):
        if not self.allowed():return
        if not private or self.path!='/ask' or self.headers.get('Origin')!='http://'+self.headers['Host'] or self.headers.get('Content-Type')!='text/plain':return self.reply(403)
        length=int(self.headers.get('Content-Length','0'))
        if not 0<length<=4096:return self.reply(400)
        question=self.rfile.read(length).decode()
        if not busy.acquire(False):return self.reply(429,b'Already answering a question.')
        try:
            snapshot=(folder/'snapshot.json').read_text()
            if time.time()-json.loads(snapshot)['time']>60:return self.reply(503,b'Stale metrics')
            prompt=Path('SKILL.md').read_text()+'\nSnapshot: '+snapshot+'\nQuestion: '+question
            result=subprocess.run(['codex','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--disable','shell_tool','--disable','unified_exec','-c','web_search="disabled"','-'],input=prompt,capture_output=True,text=True,timeout=150,cwd='/tmp')
            if result.returncode:return self.reply(502,b'Check codex login status and subscription limits.')
            self.reply(200,result.stdout.encode())
        except subprocess.TimeoutExpired:self.reply(504,b'Codex timed out')
        finally:busy.release()
ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
