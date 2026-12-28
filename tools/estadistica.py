"""Aprende de frases traducidas por personas (Tatoeba) cómo se dice de verdad cada palabra y con qué frecuencia.
Uso: python3 tools/estadistica.py PARES.json SILVER.json UNIMORPH_SPA  ->  tools/parejas.txt
Los enlaces palabra a palabra los calcula eflomal en los dos sentidos; solo se usan aquellos en los que coinciden."""
import collections, json, math, re, sys
import simplemma
from morfo import Morfo
sil = json.load(open(sys.argv[2])); M = Morfo(sys.argv[3]); N = int(sys.argv[4]) if len(sys.argv) > 4 else len(sil["E"])
STOP = set("el la los las un una unos unas de del al a en que se lo le les me te nos os y o no es su sus mi mis tu tus yo él ella ello ellos ellas usted ustedes nosotros por para con como ser estar haber más muy si ya este esta esto ese esa eso qué cuál".split())
from functools import lru_cache
enl = lru_cache(None)(lambda w: simplemma.lemmatize(w, lang="en").lower())
C, Ce, Cs, n = collections.Counter(), collections.Counter(), collections.Counter(), 0
for i in range(min(N, len(sil["E"]))):
    E, S = sil["E"][i], sil["S"][i]
    es = [M.lemma(x.lower()) for x in S]
    for k in sil["al"][i][0]:
        a, b = map(int, k.split("-")); w = E[a].lower().replace("’", "'")
        if a and E[a][0].isupper(): continue
        n += 1; Cs[es[b]] += 1
        for q in {w, enl(w)}: C[q, es[b]] += 1; Ce[q] += 1
def llr(a, b, c, t):   # Dunning: ¿van juntas más de lo que tocaría por azar?
    f = lambda k, m, p: k * math.log(max(p, 1e-12)) + (m - k) * math.log(max(1 - p, 1e-12))
    p1, p2, p = a / b, (c - a) / max(t - b, 1), c / t
    return 2 * (f(a, b, p1) + f(c - a, t - b, p2) - f(a, b, p) - f(c - a, t - b, p))
by = collections.defaultdict(list)
for (w, s), c in C.items():
    p = c / Ce[w]
    if len(w) < 2 or not re.fullmatch(r"[a-z'-]+", w) or not re.fullmatch(r"[a-záéíóúüñ]+", s) or s in STOP: continue
    if (c >= 3 and p >= .02 or c >= 2 and p >= .12) and llr(c, Ce[w], Cs[s], n) > 10: by[w].append((p, c, s))
with open("tools/parejas.txt", "w", encoding="utf8") as f:
    for w in sorted(by): f.write(w + "|" + ",".join(f"{s}:{p:.2f}" for p, c, s in sorted(by[w], reverse=True)[:10]) + "\n")
print(len(by), "palabras")
