"""Formas del español: UniMorph (verbos completos, CC BY-SA 3.0) y, para lo demás, simplemma."""
import collections, re
import simplemma
from wordfreq import top_n_list
class Morfo:
    def __init__(s, path, n=130000):
        s.forms = [w for w in top_n_list("es", n) if re.fullmatch(r"[a-záéíóúüñ]+", w)]
        s.rank = {w: i for i, w in enumerate(s.forms)}; s.of = collections.defaultdict(set)
        for l in open(path, encoding="utf8"):
            p = l.rstrip("\n").split("\t")
            if len(p) == 3 and " " not in p[0] + p[1] and p[1].lower() in s.rank: s.of[p[1].lower()].add(p[0].lower())
        s.of["vino"].add("venir")
        s.memo = dict(creo="creer", cree="creer", crees="creer", creen="creer", vino="venir", sé="saber", siento="sentir", vi="ver", di="decir", sentí="sentir", sería="ser", quiero="querer")
    def lemmas(s, w):
        a = simplemma.lemmatize(w, lang="es").lower(); o = {x for x in s.of.get(w, ()) if x in s.rank or x == a}
        # "murió" sin analizar por simplemma: manda UniMorph
        return o | {a} if a != w or not o or w in s.rank and s.rank[w] < 4000 else o | ({w} if w in o else set())
    def lemma(s, w):
        if w not in s.memo:
            a = simplemma.lemmatize(w, lang="es").lower(); o = s.lemmas(w)
            s.memo[w] = w if w in o and w == a else min(o, key=lambda x: s.rank.get(x, 1e9)) if o else a
        return s.memo[w]
