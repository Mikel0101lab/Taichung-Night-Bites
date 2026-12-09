"""Download the curated dish reference photos from Wikimedia Commons.

    python -I tools/dish-photos/fetch.py <empty-output-dir>

Reads tools/dish-photos/manifest.json (dish -> Commons file, chosen by hand
after looking at every candidate). For each file it asks the official Commons
API (https://commons.wikimedia.org/w/api.php) for the licence, author and
source page, then downloads a 1280px rendition (or the original when it is
smaller). Writes the images plus sources.json into the output directory.
tools/dish-photos/build.mjs turns them into the site's WebP files.

Only licences that allow reuse with attribution are accepted (CC0, public
domain, CC BY, CC BY-SA). Watermarked or unlicensed images are never used.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "TaichungNightBites-dev-asset-sourcing/1.0 (local development script)"
API = "https://commons.wikimedia.org/w/api.php"
ACCEPT = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$", re.I)
here = os.path.dirname(os.path.abspath(__file__))
out = sys.argv[1]
sys.stdout.reconfigure(encoding="utf-8")
os.makedirs(out, exist_ok=True)


def http(url, tries=6):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or attempt == tries - 1:
                raise
            time.sleep(int(e.headers.get("Retry-After") or 0) or 10 * (attempt + 1))


def clean(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


manifest = json.load(open(os.path.join(here, "manifest.json"), encoding="utf-8"))
titles = [p["commons_title"] for p in manifest["photos"]]
info = {}
for i in range(0, len(titles), 20):
    q = {"action": "query", "format": "json", "titles": "|".join(titles[i:i + 20]), "prop": "imageinfo",
         "iiprop": "url|size|extmetadata", "iiurlwidth": 1280}
    data = json.loads(http(API + "?" + urllib.parse.urlencode(q)))
    norm = {n["to"]: n["from"] for n in data["query"].get("normalized", [])}
    for page in data["query"]["pages"].values():
        ii = page["imageinfo"][0]
        md = ii.get("extmetadata", {})
        v = lambda k: (md.get(k) or {}).get("value", "")
        info[norm.get(page["title"], page["title"])] = {
            "page": ii["descriptionurl"],
            "original_width": ii["width"], "original_height": ii["height"],
            "download": ii.get("thumburl") or ii["url"],
            "license": v("LicenseShortName"), "license_url": v("LicenseUrl"),
            "artist": clean(v("Artist")), "credit": clean(v("Credit")),
            "attribution_required": v("AttributionRequired"),
        }
    time.sleep(2)

sources = []
for p in manifest["photos"]:
    meta = info[p["commons_title"]]
    if not ACCEPT.match(meta["license"]):
        raise SystemExit(f"Refusing {p['commons_title']}: licence {meta['license']!r}")
    ext = os.path.splitext(urllib.parse.urlparse(meta["download"]).path)[1].lower() or ".jpg"
    path = os.path.join(out, p["file_base"] + ext)
    if not os.path.exists(path):
        with open(path, "wb") as fh:
            fh.write(http(meta["download"]))
        time.sleep(1.5)
    sources.append({**p, **meta, "source_file": os.path.basename(path), "acquired": time.strftime("%Y-%m-%d")})
    print(f"{p['dish_name']:28} {meta['license']:15} {meta['artist'][:40]}")

json.dump(sources, open(os.path.join(out, "sources.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(sources)} photos downloaded to {out}")
