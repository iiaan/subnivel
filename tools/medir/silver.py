# alineación de referencia: eflomal en los dos sentidos, intersección, sobre lemas
import json,re,subprocess,simplemma,collections
d=json.load(open('pairs.json'));A=d['train']+[tuple(x) for x in d['test']]
tok=lambda s:re.findall(r"[^\W_]+(?:['’][^\W_]+)*",s)
le=lambda w,l:simplemma.lemmatize(w.lower(),lang=l).lower()
import functools;le=functools.lru_cache(None)(le)
E=[[t for t in tok(a)] for a,b in A];S=[[t for t in tok(b)] for a,b in A]
def wr(f,X,l):open(f,'w').write('\n'.join(' '.join(le(w,l) for w in x) or '_' for x in X)+'\n')
wr('e.txt',E,'en');wr('s.txt',S,'es')
import eflomal
al=eflomal.Aligner(model=3)
with open('e.txt') as e,open('s.txt') as s:al.align(e,s,links_filename_fwd='f.al',links_filename_rev='r.al',quiet=True)
F=open('f.al').read().split('\n');R=open('r.al').read().split('\n')
out=[]
for i in range(len(A)):
  f=set(F[i].split());r=set(R[i].split());out.append([sorted(f&r),sorted(f|r)])
json.dump({'E':E,'S':S,'al':out,'n':len(d['train'])},open('silver.json','w'),ensure_ascii=False)
i=len(d['train'])+5
for k in range(i,i+4):print(A[k],[(E[k][int(x.split('-')[0])],S[k][int(x.split('-')[1])]) for x in out[k][0]])
