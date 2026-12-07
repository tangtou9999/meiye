# 测试用：本地模拟 AI 接口。8791 端口故意不带 CORS 头；8792 端口带 CORS 头，按路径前缀模拟各种情况。
import json,time,base64,sys,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
PNG=base64.b64encode(open(sys.argv[1],'rb').read()).decode() if len(sys.argv)>1 else ''
ANALYSIS={"faceShape":"鹅蛋脸","headShape":"后脑较平","hairVolume":"中等","hairline":"正常","hairLength":"中长","style":"温柔","bangsAdvice":"适合八字刘海","lengthAdvice":"锁骨发最佳","colors":["栗棕","奶茶"],"recommendations":[{"name":"锁骨外翻","desc":"测试描述A","why":"测试","barberTips":"测试要点","care":"测试打理","prompt":"collarbone flip"},{"name":"法式刘海短发","desc":"测试描述B","why":"测试","barberTips":"测试","care":"测试","prompt":"french bob"}],"best":0,"careTips":["测试建议1"]}
class H(BaseHTTPRequestHandler):
    cors=True
    def log_message(self,*a):pass
    def hdr(self):
        if self.cors:
            self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Headers','*');self.send_header('Access-Control-Allow-Methods','GET,POST,OPTIONS')
    def reply(self,code,obj):
        b=json.dumps(obj).encode();self.send_response(code);self.hdr();self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def do_OPTIONS(self):
        self.send_response(204);self.hdr();self.end_headers()
    def route(self):
        p=self.path
        n=int(self.headers.get('Content-Length') or 0)
        if n:self.rfile.read(n)
        if p.startswith('/k401'):return self.reply(401,{"error":{"message":"invalid api key"}})
        if p.startswith('/k404'):return self.reply(404,{"error":{"message":"not found"}})
        if p.startswith('/slow'):time.sleep(30);return self.reply(200,{"data":[]})
        if p.endswith('/models'):return self.reply(200,{"data":[{"id":"mock-vision"},{"id":"mock-image"}]})
        if p.endswith('/chat/completions'):return self.reply(200,{"choices":[{"message":{"content":json.dumps(ANALYSIS,ensure_ascii=False)}}]})
        if p.endswith('/images/edits'):return self.reply(200,{"data":[{"b64_json":PNG}]})
        return self.reply(404,{})
    do_GET=route;do_POST=route
class NoCors(H):cors=False
def run(port,cls):ThreadingHTTPServer(('127.0.0.1',port),cls).serve_forever()
threading.Thread(target=run,args=(8791,NoCors),daemon=True).start()
run(8792,H)
