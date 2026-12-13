import json,sys,subprocess,threading,os,resource
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
if __name__=='__main__' and 'worker' in sys.argv:
    resource.setrlimit(resource.RLIMIT_CPU,(23,24))
    resource.setrlimit(resource.RLIMIT_AS,(850*1024**2,)*2)
    try:
        from engine import solve,preview
        from experiments import experiment
        c=json.load(sys.stdin)
        if c.pop('_preview',False): out=preview(c)
        elif c.pop('_experiment',False): out=experiment(c)
        else: out=solve(c)
        print(json.dumps(out,allow_nan=False,default=lambda v:v.item()))
    except Exception as ex:
        print(json.dumps({'error':type(ex).__name__+' '+str(ex)[:190]}))
    sys.exit()

slot=threading.BoundedSemaphore(1)
class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(10)
    def reply(self,status,data,mime='application/json'):
        self.send_response(status)
        self.send_header('Content-Type', mime if mime in ('application/pdf','image/png') else mime+'; charset=utf-8')
        if mime == 'application/pdf':
            self.send_header('Content-Disposition', 'attachment; filename="course-outline.pdf"')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header('Content-Length',str(len(data)))
        self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if self.path=='/course-outline.pdf':
            return self.reply(200,Path('course-outline.pdf').read_bytes(),'application/pdf')
        if self.path=='/health-holding-horizontal.png':return self.reply(200,Path('health-holding-horizontal.png').read_bytes(),'image/png')
        if self.path in ('/charging.js','/charging.css','/focus.js','/focus.css','/guidance.js','/theme.css','/studio.css','/checks.css','/checks.js','/study.js','/charts.js','/lab.css','/lab.js','/plex-400.woff2','/plex-600.woff2','/plex-700.woff2','/FONT-LICENSE.txt'):
            file=Path(self.path[1:])
            return self.reply(200,file.read_bytes(),{'.css':'text/css','.js':'application/javascript','.woff2':'font/woff2','.txt':'text/plain'}[file.suffix])
        if self.path=='/health':return self.reply(200,b'{"ok":true}')
        if self.path.partition('?')[0]=='/':return self.reply(200,Path('index.html').read_bytes(),'text/html')
        if self.path=='/cases.json':return self.reply(200,Path('cases.json').read_bytes())
        self.reply(404,b'{}')
    def do_POST(self):
        if self.path!='/solve' or self.headers.get_content_type()!='application/json':return self.reply(400,b'{}')
        try:n=int(self.headers.get('Content-Length','0'))
        except ValueError:n=0
        if not 0<n<=60000:return self.reply(413,b'{"error":"Invalid size"}')
        body=self.rfile.read(n)
        if not slot.acquire(False):return self.reply(429,b'{"error":"Busy. Retry shortly."}')
        try:
            result=subprocess.run([sys.executable,'server.py','worker'],input=body,capture_output=True,timeout=28)
            if result.returncode or len(result.stdout)>5000000:raise ValueError()
            self.reply(200,result.stdout)
        except Exception:self.reply(422,b'{"error":"Reduce model size, runs or duration."}')
        finally:slot.release()
if __name__=='__main__':ThreadingHTTPServer(('0.0.0.0',8080),Handler).serve_forever()

