import re,random,glob
P={}
for f in ['/tmp/par/Seq2Seq-Machine-Translation/dataset/spa.txt','/tmp/par/Spa-Eng-translation/spa-eng/spa.txt','/tmp/par/Seq2Seq/Data/spa.txt','/tmp/par/SPA-ENG-NMT-SEQ2SEQ/spa.txt']:
  for l in open(f,encoding='utf8',errors='replace'):
    p=l.rstrip('\n').split('\t')
    if len(p)<2 or '�' in l: continue
    a,b=p[0].strip(),p[1].strip()
    if 1<=len(a.split())<=18 and b: P[(a,b)]=1
L=sorted(P);random.seed(7)
eng=sorted({a for a,b in L});random.shuffle(eng);test=set(eng[:4000])
import json
tr=[x for x in L if x[0] not in test];te=[x for x in L if x[0] in test]
seen=set();te2=[]
for a,b in te:
  if a in seen or len(a.split())<4: continue
  seen.add(a);te2.append((a,b))
json.dump({'train':tr,'test':te2,'testall':te},open('pairs.json','w'),ensure_ascii=False);print(len(tr),len(te2),len(eng))
