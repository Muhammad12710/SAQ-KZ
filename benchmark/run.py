"""Run the fixed benchmark against a local OpenAI-compatible chat server."""
import argparse, json, pathlib, urllib.request, urllib.error
from build import suite
parser=argparse.ArgumentParser()
parser.add_argument("model",help="local model ID, preferably pinned to a model digest")
parser.add_argument("output",type=pathlib.Path)
parser.add_argument("--port",type=int,default=11434)
parser.add_argument("--timeout",type=int,default=120)
a=parser.parse_args()
s=suite()
if a.output.exists(): parser.error('Choose a new output filename')
if not 1<=len(a.model)<=96 or not 0<a.port<65536: parser.error('Invalid port or model name')
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
client=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
answers={}
for i,t in enumerate(s['tasks'],1):
    body=dict(model=a.model,messages=[dict(role='user',content=t['prompt'])],temperature=0,max_tokens=64,stream=False)
    req=urllib.request.Request(f'http://127.0.0.1:{a.port}/v1/chat/completions',json.dumps(body).encode(),{'Content-Type':'application/json'})
    with client.open(req,timeout=a.timeout) as resp:
        content=json.load(resp)['choices'][0]['message']['content']
    if not isinstance(content,str) or len(content)>4096:raise ValueError('Invalid reply')
    answers[t['id']]=content
    print(i,t['id'], 'OK' if content.strip() in ('A','B') else 'format error',flush=True)
with a.output.open('x',encoding='utf8') as f:
    json.dump(dict(version=s['version'],model=a.model,protocol='chat-1',answers=answers),f,ensure_ascii=False,indent=2)
print('Saved',a.output)
