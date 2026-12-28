import json,re,sys,collections
from playwright.sync_api import sync_playwright as P
A='/home/claude/subnivel/App/'
def js():return open(A+'overlay.js').read().replace('"__DICT__"',json.dumps(open(A+'dict.txt').read())).replace('"__FREQ__"',json.dumps(open(A+'freq.txt').read())).replace('"__COMPAT__"','true').replace('"__VERSION__"','12')
d=json.load(open('pairs.json'));sil=json.load(open('silver.json'));n0=sil['n'];T=d['test']
def app(lvl):
 with P() as p:
  b=p.chromium.launch();g=b.new_page();g.on('pageerror',lambda e:print('ERR',e))
  g.add_init_script("window.webkit={messageHandlers:{app:{postMessage:async m=>m.op=='tr'?m.text:m.op=='aiStatus'?false:true}}};localStorage.setItem('subnivel',JSON.stringify({lvl:%d}))"%lvl)
  g.route('https://x.test/**',lambda r:r.fulfill(body='<body>',content_type='text/html'));g.goto('https://x.test/watch/1');g.evaluate("js=>(0,eval)(js)",js())
  return g.evaluate("""async T=>{const o=[];for(const [en,es] of T){const a=__subnivel.analyse(en);a.nf=es;await __subnivel.solve(a);o.push(a.lines.flat().map(c=>[c.raw,c.k,c.es||'',c.score||0,!!c.show,!!c.full]))}return o}""",T)
tok=lambda s:re.findall(r"[^\W_]+(?:['’][^\W_]+)*",s)
def ev(res,show=0,out=None):
 c=collections.Counter();bad=[];mis=[]
 for i,(r,(en,es)) in enumerate(zip(res,T)):
  E=sil['E'][n0+i];S=[x.lower() for x in sil['S'][n0+i]];inter,uni=sil['al'][n0+i]
  I=collections.defaultdict(set);U=collections.defaultdict(set)
  for x in inter:a,b=map(int,x.split('-'));I[a].add(b)
  for x in uni:a,b=map(int,x.split('-'));U[a].add(b)
  k=0;c['frases']+=1;c['frase_entera']+=any(x[5] for x in r)
  for raw,key,g,sc,sh,fu in r:
   n=len(tok(raw));ids=range(k,k+n);k+=n
   if not sc or not n:continue
   c['dificiles']+=1;ref=set().union(*[I[j] for j in ids]);un=set().union(*[U[j] for j in ids])
   if ref:c['con_ref']+=1
   if g:
    c['con_glosa']+=1;gt=[t.lower() for t in tok(g)]
    inES=all(t in S for t in gt)
    if not inES:c['glosa_fuera_de_frase']+=1
    if ref:
     c['juzgadas']+=1
     ok=any(S[j] in gt for j in ref)
     c['bien']+=ok
     if not ok:
      ok2=any(S[j] in gt for j in un);c['dudosas']+=ok2
      if not ok2:c['mal']+=1;bad.append((en,es,raw,g,[S[j] for j in sorted(ref)]))
   elif ref:mis.append((en,es,raw,key,[S[j] for j in sorted(ref)]))
 return c,bad,mis
if __name__=='__main__':
 import pickle
 for l in (1,2,3):
  r=app(l);c,bad,mis=ev(r);print(l,dict(c));print('   acierto %.3f  mal %.3f  cobertura %.3f  frase entera %.3f'%(c['bien']/c['juzgadas'],c['mal']/c['juzgadas'],c['con_glosa']/c['dificiles'],c['frase_entera']/c['frases']))
  if l==1:pickle.dump((bad,mis),open(sys.argv[1] if len(sys.argv)>1 else 'b.pkl','wb'))
