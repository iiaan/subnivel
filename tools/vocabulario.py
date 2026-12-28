"""Crea la parte de vocabulario de App/dict.txt (inglés -> posibles palabras en español, y formas del español).
Fuentes: Apertium eng-spa (GPL-2.0), Open Multilingual WordNet / MCR (CC BY 3.0), simplemma (MIT), wordfreq (CC BY-SA 4.0).
Uso: python3 tools/vocabulario.py CARPETA_DE_DATOS"""
import collections, re, sys, xml.etree.ElementTree as ET
import simplemma
from wordfreq import top_n_list
D = sys.argv[1]
lem = lambda w: simplemma.lemmatize(w, lang="es").lower()
rank = {w: i for i, w in enumerate(top_n_list("en", 25000))}
es_forms = [w for w in top_n_list("es", 70000) if re.fullmatch(r"[a-záéíóúüñ]+", w)]
es_rank = {w: i for i, w in enumerate(es_forms)}
PH = {l.split("|")[0] for l in open("tools/extra.txt", encoding="utf8") if " " in l.split("|")[0]}
PART = set("up down off out over away back on in around along through apart together ahead aside by forward".split())
phrasal = lambda en: len(en.split()) == 2 and en.split()[1] in PART and rank.get(en.split()[0], 1e9) < 9000
V = collections.defaultdict(collections.Counter)
def add(en, es, n):
    en, es = en.lower().strip(), es.lower().strip()
    ok = (en in PH or phrasal(en)) if " " in en else (en in rank and rank[en] >= 60)
    if ok and 0 < len(es.split()) <= 3 and re.fullmatch(r"[a-záéíóúüñ ]+", es): V[en][es] += n
def text(n):
    return (n.text or "") + "".join((" " if c.tag == "b" else text(c) if c.tag == "g" else "") + (c.tail or "") for c in n)
for f in ("eng-spa",):
    for e in ET.parse(f"{D}/apertium-eng-spa/apertium-eng-spa.{f}.dix").getroot().iter("e"):
        i = e.find("i")
        for p in e.findall("p"):
            l, r = p.find("l"), p.find("r")
            if l is not None and r is not None: add(text(l), text(r), 5)
        if i is not None: add(text(i), text(i), 5)
syn = collections.defaultdict(list)
for pos, tag in (("noun", "n"), ("verb", "v"), ("adj", "a"), ("adv", "r")):
    for line in open(f"{D}/wordnet/data.{pos}", encoding="latin1"):
        if line[0] == " ": continue
        p = line.split(); n = int(p[3], 16)
        syn[f"{p[0]}-{tag}"] = [p[4 + 2 * k].split("(")[0].replace("_", " ") for k in range(n)]
import glob
for line in open(glob.glob(f"{D}/omw-1.4/**/*spa*.tab", recursive=True)[0], encoding="utf8"):
    p = line.rstrip("\n").split("\t")
    if len(p) == 3 and p[1].endswith("lemma"):
        for en in syn.get(p[0].replace("-s", "-a"), []): add(en, p[2].replace("_", " "), 1)
for line in open("tools/extra.txt", encoding="utf8"):
    if "|" in line:
        en, es = line.strip().split("|")
        for x in es.split(","): add(en, x, 9)
forms = collections.defaultdict(set)
for w in es_forms: forms[lem(w)].add(w)
MAN = {"ir": "voy vas va vamos vais van iba ibas íbamos iban fui fuiste fue fuimos fueron iré irás irá iremos irán iría vaya vayas vayan vayamos ve vete yendo ido", "ser": "soy eres es somos sois son era eras éramos eran fui fuiste fue fuimos fueron será serás serán sería serían sea seas sean seamos sido siendo", "venir": "vino viene vienen ven", "ver": "ve ven vio visto vea veo", "creer": "creo cree", "sentir": "siento siente sintió", "sentar": "siento siéntate", "decir": "di dime dilo diga", "hacer": "haz hazlo hecho", "saber": "sé sepa", "dar": "di dame dé"}
for k, v in MAN.items(): forms[k] |= set(v.split())
used, out = set(), []
for en in sorted(V, key=lambda w: rank.get(w, -1)):
    best = []
    for es, n in V[en].most_common():
        ws = [lem(x) if x not in forms else x for x in es.split()]
        if all(w in forms for w in ws):
            k = "_".join(ws)
            if k not in best: best.append(k)
    if best: best = best[:14]; out.append(en + ":" + ",".join(best)); used |= {w for b in best for w in b.split("_")}
fl = []
for l in sorted(used):
    fs = sorted(forms[l] - {l}, key=lambda w: es_rank.get(w, 1e9))[:45]
    c = 0                                      # prefijo común, para que ocupe menos
    while fs and c < len(l) and all(f[:c + 1] == l[:c + 1] for f in fs): c += 1
    fl.append(f"{l}:{c}:" + ",".join(f[c:] for f in fs))
base = open("App/dict.txt", encoding="utf8").read().split("\n#VOCABULARIO\n")[0].rstrip("\n")
open("App/dict.txt", "w", encoding="utf8").write(base + "\n#VOCABULARIO\n" + "\n".join(out) + "\n#FORMAS\n" + "\n".join(fl) + "\n")
print(len(out), "palabras inglesas;", len(fl), "lemas españoles")
