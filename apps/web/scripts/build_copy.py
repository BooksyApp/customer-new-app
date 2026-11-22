"""Merges scripts/copy_*.py (each defines AZ and EN dicts) into messages/n.az.json and n.en.json."""
import glob, json, runpy
def deep(a, b):
    for k, v in b.items():
        if isinstance(v, dict): deep(a.setdefault(k, {}), v)
        else: a[k] = v
    return a
out = {"AZ": {}, "EN": {}}
for f in sorted(glob.glob("scripts/copy_*.py")):
    m = runpy.run_path(f)
    for k in out: deep(out[k], m[k])
for k, lang in (("AZ", "az"), ("EN", "en")):
    json.dump(out[k], open(f"messages/n.{lang}.json", "w"), ensure_ascii=False, indent=1)
