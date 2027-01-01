#!/usr/bin/env python3
"""Require actual static player card, direct controls, exact poster/MP4 paths and bytes."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

BASE = "https://svyable.github.io/magnetosphere/social/"
WATCH = BASE + "watch/"
PLAYER = BASE + "player.html"
POSTER = BASE + "magnetosphere-earth-v1.jpg"
VIDEO = BASE + "magnetosphere-rotation-v1.mp4"

def require(ok, message):
    if not ok:
        raise SystemExit(message)

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.video = []
        self.source = []
        self.links = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            k = a.get("property") or a.get("name")
            if k:
                self.meta.setdefault(k, []).append(a.get("content"))
        elif tag == "video":
            self.video.append(a)
        elif tag == "source":
            self.source.append(a)
        elif tag == "a":
            self.links.append(a.get("href"))

def page(path, url):
    p = Page()
    p.feed(path.read_text(encoding="utf-8"))
    require(len(p.video) == len(p.source) == 1, "Missing native video/source")
    v, s = p.video[0], p.source[0]
    require(all(x in v for x in ("controls", "playsinline", "muted", "loop")), "Native controls missing")
    require("autoplay" not in v, "Unconditional autoplay")
    require(urljoin(url, v.get("poster", "")) == POSTER, "Unexpected poster")
    require(urljoin(url, s.get("src", "")) == VIDEO and s.get("type") == "video/mp4", "Unexpected video source")
    return p

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("folder", type=Path)
    arg.add_argument("--expected-folder", type=Path)
    a = arg.parse_args()
    h = page(a.folder / "watch/index.html", WATCH)
    page(a.folder / "player.html", PLAYER)
    for k,v in {
        "og:url":WATCH, "og:image":POSTER, "og:video":VIDEO,
        "og:video:secure_url":VIDEO, "og:video:type":"video/mp4",
        "twitter:card":"player", "twitter:image":POSTER, "twitter:player":PLAYER,
        "twitter:player:width":"1200", "twitter:player:height":"630",
        "twitter:player:stream":VIDEO, "twitter:player:stream:content_type":"video/mp4",
    }.items():
        require(h.meta.get(k)==[v], f"Unexpected player metadata: {k}")
    require(VIDEO in [urljoin(WATCH, x or "") for x in h.links], "Missing MP4 download")
    for name in ("magnetosphere-earth-v1.jpg", "magnetosphere-rotation-v1.mp4"):
        b = (a.folder / name).read_bytes()
        require(len(b)>1000 and len(b)<5_000_000, f"Invalid asset size {name}")
        if name.endswith(".mp4"):
            require(b[4:8] == b"ftyp" and b.find(b"moov") < b.find(b"mdat") and b.find(b"moov")>=0, "Missing MP4 faststart")
        if a.expected_folder:
            require(b == (a.expected_folder / name).read_bytes(), "Asset byte mismatch")
    print("Static watch/player native controls, poster, MP4 and player-card metadata: verified.")
if __name__ == "__main__":
    main()
