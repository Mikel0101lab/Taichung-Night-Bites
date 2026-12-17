"""Download the curated dish reference photos from Wikimedia Commons.

    python -I tools/dish-photos/fetch.py <empty-output-dir> [--all | --only=<file_base>,...]

Reads tools/dish-photos/manifest.json: "photos" (dish -> Commons file) and,
since Update 3, "listing_photos" (one stall's listing of a dish -> its own
Commons file), all chosen by hand after looking at every candidate. For each
file it asks the official Commons API (https://commons.wikimedia.org/w/api.php)
for the licence, author and source page ("artist_if_missing" names the author
when the Commons author field is empty). It then downloads a 1280px rendition
("download_width" asks for a bigger one; the original when it is smaller) of
every photo the site does not have yet (no
apps/web/public/images/dishes/<file_base>-1200.webp); --all downloads every
photo again, --only=<file_base>,... just the photos named. Writes the images
plus sources.json (metadata for all of them) into the output directory.
tools/dish-photos/build.mjs turns them into the site's WebP files.

A few listing photos come from Flickr instead (an entry with "flickr" in
place of "commons_title"): the manifest records the photo page, the image
file, the author and the licence, and this script checks that the photo page
still links that Creative Commons licence and no other before downloading.

Only licences that allow reuse with attribution are accepted (CC0, public
domain, "Copyrighted free use", CC BY, CC BY-SA). Watermarked or unlicensed images are never used.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

UA = "dish-photo-fetch/1.0 (local script)"
API = "https://commons.wikimedia.org/w/api.php"
# "Copyrighted free use": the copyright holder lets anyone use the file for any purpose.
ACCEPT = re.compile(r"^(CC0|Public domain|Copyrighted free use|CC BY(-SA)? [0-9.]+)$", re.I)
here = os.path.dirname(os.path.abspath(__file__))
out = sys.argv[1]
fetch_all = "--all" in sys.argv[2:]
# --only=a,b downloads those photos again even though the site has them (for example to crop them).
only = {b for a in sys.argv[2:] if a.startswith("--only=") for b in a[len("--only="):].split(",") if b}
site_dir = os.path.join(here, "..", "..", "apps", "web", "public", "images", "dishes")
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
        except OSError:
            # A timeout or dropped connection (URLError, TimeoutError, ConnectionResetError): wait and try again.
            if attempt == tries - 1:
                raise
            time.sleep(10 * (attempt + 1))


def clean(html):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


manifest = json.load(open(os.path.join(here, "manifest.json"), encoding="utf-8"))
entries = manifest["photos"] + manifest.get("listing_photos", [])
bases = [p["file_base"] for p in entries]
if len(set(bases)) != len(bases):
    raise SystemExit("Every photo needs its own file_base")
titles = list(dict.fromkeys(p["commons_title"] for p in entries if "commons_title" in p))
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

# A photo that will be cropped hard can ask for a bigger rendition ("download_width").
for p in entries:
    if "commons_title" in p and p.get("download_width"):
        q = {"action": "query", "format": "json", "titles": p["commons_title"], "prop": "imageinfo",
             "iiprop": "url", "iiurlwidth": p["download_width"]}
        ii = list(json.loads(http(API + "?" + urllib.parse.urlencode(q)))["query"]["pages"].values())[0]["imageinfo"][0]
        info[p["commons_title"]]["download"] = ii.get("thumburl") or ii["url"]
        time.sleep(2)

# Flickr photos (since the master prompt): the manifest records the photo page, the
# image file, the author and the licence by hand. Before using one, its page must
# still link that Creative Commons licence and no other.
for p in entries:
    f = p.get("flickr")
    if not f:
        continue
    if not ACCEPT.match(f["license"]):
        raise SystemExit(f"Refusing {f['page']}: licence {f['license']!r}")
    page = http(f["page"]).decode("utf-8", "replace")
    linked = set(re.findall(r"creativecommons\.org/(?:licenses/[a-z-]+/[0-9.]+|publicdomain/zero/1\.0)", page))
    expected = re.sub(r"^https?://|/$", "", f["license_url"])
    if linked != {expected}:
        raise SystemExit(f"Refusing {f['page']}: the page links {sorted(linked)}, not only {expected}")
    info[f["page"]] = {
        "page": f["page"], "original_width": f["width"], "original_height": f["height"],
        "download": f["image"], "license": f["license"], "license_url": f["license_url"],
        "artist": f["artist"], "credit": "", "attribution_required": "true", "via": "Flickr",
    }
    time.sleep(2)

sources = []
downloaded = 0
for p in entries:
    meta = info[p["flickr"]["page"] if "flickr" in p else p["commons_title"]]
    if not meta["artist"] and p.get("artist_if_missing"):
        # The Commons author field is empty: the manifest names the author (checked by hand on the file page).
        meta = {**meta, "artist": p["artist_if_missing"]}
    if not ACCEPT.match(meta["license"]):
        raise SystemExit(f"Refusing {meta['page']}: licence {meta['license']!r}")
    on_site = os.path.exists(os.path.join(site_dir, p["file_base"] + "-1200.webp"))
    source_file = None
    if fetch_all or not on_site or p["file_base"] in only:
        ext = os.path.splitext(urllib.parse.urlparse(meta["download"]).path)[1].lower() or ".jpg"
        path = os.path.join(out, p["file_base"] + ext)
        if not os.path.exists(path):
            data = http(meta["download"])  # fetched first, so a failed download never leaves an empty file behind
            with open(path, "wb") as fh:
                fh.write(data)
            downloaded += 1
            time.sleep(1.5)
        source_file = os.path.basename(path)
    sources.append({**p, **meta, "source_file": source_file, "acquired": time.strftime("%Y-%m-%d") if source_file else None})
    where = f" ({p['stall_name']})" if p.get("stall_name") else ""
    print(f"{(p['dish_name'] + where)[:48]:48} {meta['license']:15} {'new' if source_file else 'on site'}")

json.dump(sources, open(os.path.join(out, "sources.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(sources)} photos described, {downloaded} downloaded to {out}")
