"""Offline numerical control. Python 3.11+, standard library only.

Use median station increments, Decimal arithmetic on transit delays and an
inverted speed test for interval membership. Never import the app scorer.
"""
from collections import Counter
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from statistics import mean, median
import json

archive = Path(__file__).resolve().parents[1] / 'public/data/arrivals/wind-2005-22-v2.json'
rows = json.loads(archive.read_text(), parse_float=Decimal)
counts = Counter()
pairs = {}
coverage = [0, 0]
for row in rows:
    start = datetime.fromisoformat(row['anchor'])
    fit = next((s for s in row['wind']['spectra']
                if s['flag'] == 10 and 'v' in s
                and 0 <= (datetime.fromisoformat(s['at']) - start).total_seconds() < 300
                and 150 <= s['v'] <= 3000 and 0 < s['sigma'] < s['v']), None)
    if not fit:
        assert 'sites' not in row
        counts['abstained'] += 1
        continue
    assert [site['code'] for site in row['sites']] == ['BOU', 'FRD', 'HON']
    h = [site['hMilliNt'] for site in row['sites']]
    assert all(len(values) == 113 for values in h)
    if any(None in values for values in h):
        counts['incomplete'] += 1
        continue
    distances = [Decimal(1500000), 6371 * fit['xRe']]
    delays = [d / fit['v'] / 60 for d in distances]
    if min(delays) <= 10 or max(delays) > 120:
        counts['outside'] += 1
        continue
    observed = next((i + 8 for i in range(3, 113)
                     if median(v[i] - v[i-3] for v in h) >= 10000), None)
    if observed is None:
        counts['false alarms'] += 1
        continue
    counts['matched'] += 1
    pairs[start] = [delay - observed for delay in delays]
    for i, distance in enumerate(distances):
        coverage[i] += abs(distance / (observed * 60) - fit['v']) <= fit['sigma']

print(counts)
for arm, errors, hits in zip(['Fixed', 'GSE x'], zip(*pairs.values()), coverage, strict=True):
    print(arm, 'MAE', mean(map(abs, errors)), 'bias', mean(errors), 'inside', hits)
gain = {t: abs(a) - abs(b) for t, (a, b) in pairs.items()}
print('reduction', mean(gain.values()), 'wins', sum(g > 0 for g in gain.values()),
      'ties', sum(g == 0 for g in gain.values()))
for year in sorted({t.year for t in pairs}):
    print('without', year, mean(g for t, g in gain.items() if t.year != year))
