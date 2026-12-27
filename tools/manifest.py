"""Escribe App/manifest.json. Uso: python3 tools/manifest.py [--subir | --comprobar]"""
import hashlib, json, sys
F = ["overlay.js", "compat.js", "dict.txt"]
old = {}
try: old = json.load(open("App/manifest.json"))
except FileNotFoundError: pass
h = {f: hashlib.sha256(open("App/" + f, "rb").read()).hexdigest() for f in F}
if "--comprobar" in sys.argv:
    sys.exit(0 if old.get("files") == h else "manifest.json no coincide: ejecuta python3 tools/manifest.py --subir")
json.dump({"version": old.get("version", 0) + 1, "api": 1, "files": h}, open("App/manifest.json", "w"), indent=1)
