#!/usr/bin/env python3
"""Verify the crawler-visible HTML and exact static social-card asset, without JS."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import struct

ROOT = "https://svyable.github.io/magnetosphere/"
ASSET = "social/magnetosphere-earth-v2.jpg"
IMAGE = ROOT + ASSET

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            k = a.get("property") or a.get("name")
            if k and a.get("content") is not None:
                self.meta.setdefault(k, []).append(a["content"])
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href"))

def require(condition, message):
    if not condition:
        raise SystemExit(message)

def jpeg_size(data):
    require(data[:2] == b"\xff\xd8" and data[-2:] == b"\xff\xd9", "Not a complete JPEG")
    p = 2
    while p + 4 <= len(data):
        require(data[p] == 255, "Malformed JPEG marker")
        p += 1
        while p < len(data) and data[p] == 255:
            p += 1
        marker = data[p]
        p += 1
        if marker in (0xC0, 0xC1, 0xC2):
            height, width = struct.unpack_from(">HH", data, p + 3)
            return width, height
        require(marker != 0xDA, "JPEG has no frame header")
        length = struct.unpack_from(">H", data, p)[0]
        require(length >= 2 and p + length <= len(data), "Malformed JPEG segment")
        p += length
    raise SystemExit("JPEG frame missing")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("html", type=Path)
    p.add_argument("image", type=Path)
    p.add_argument("--expected-image", type=Path)
    a = p.parse_args()
    head = Head()
    head.feed(a.html.read_text(encoding="utf-8"))
    for key, value in {
        "og:url": ROOT, "og:type": "website", "og:image": IMAGE,
        "og:image:secure_url": IMAGE, "og:image:type": "image/jpeg",
        "og:image:width": "1200", "og:image:height": "630",
        "twitter:card": "summary_large_image", "twitter:image": IMAGE,
    }.items():
        require(head.meta.get(key) == [value], f"Unexpected {key}: {head.meta.get(key)}")
    for key in ("og:title", "og:description", "og:image:alt", "twitter:title",
                "twitter:description", "twitter:image:alt"):
        values = head.meta.get(key, [])
        require(len(values) == 1 and bool(values[0].strip()), f"Missing/duplicate {key}")
    require(head.canonical == [ROOT], "Unexpected canonical URL")
    data = a.image.read_bytes()
    require(0 < len(data) < 5_000_000, "Social JPEG exceeds 5 MB or is empty")
    require(jpeg_size(data) == (1200, 630), "Social card dimensions must be 1200 × 630")
    if a.expected_image:
        require(data == a.expected_image.read_bytes(), "Published/generated asset differs from source")
    print(f"Crawler-visible summary_large_image: 1200 × 630 JPEG, {len(data):,} bytes; exact metadata and asset checked.")

if __name__ == "__main__":
    main()
