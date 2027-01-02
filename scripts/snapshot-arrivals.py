"""Rebuild to stdout with Python 3.12, cdflib 1.3.17 and numpy 2.3.5.
Usage: python scripts/snapshot-arrivals.py /path/to/cache > candidate.json
Append --replication for the independent 2005–22 archive. Use a separate cache.
Always review revisions before pinning a new archive. Never overwrite a release.
"""
from datetime import datetime, timedelta
from pathlib import Path
from urllib.request import urlopen
import hashlib
import json
import re
import sys
import time
import cdflib

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
minute = timedelta(minutes=1)


def fetch(url, filename):
    path = cache / filename
    if not path.exists():
        time.sleep(0.5)
        with urlopen(url, timeout=40) as response:
            path.write_bytes(response.read())
    return path


def catalog(year):
    link = f'https://www.cfa.harvard.edu/shocks/wi_data/wi_{year}.html'
    page = fetch(link, f'{year}.html').read_text()
    events = []
    for row in re.split(r'<tr\b', page, flags=re.I):
        fields = re.sub('<[^>]*>', ' ', '<tr' + row).split()
        if len(fields) >= 9 and fields[0] == str(year) and fields[8] == 'FF':
            events.append(datetime.strptime(''.join(fields[:3]) + fields[4], '%Y%m%d%H%M'))
    return events


def iso(t):
    return t.isoformat() + 'Z'


def wind(t):
    name = f'wi_h1_swe_{t:%Y%m%d}_v01.cdf'
    link = f'https://spdf.gsfc.nasa.gov/pub/data/wind/swe/swe_h1/{t.year}/{name}'
    path = fetch(link, name)
    data = cdflib.CDF(path)
    epochs = cdflib.cdfepoch.to_datetime(data['Epoch'])
    rows = []
    for stamp, flag, x, v, s in zip(epochs, data['fit_flag'], data['xgse'],
                                    data['Proton_V_nonlin'], data['Proton_sigmaV_nonlin'], strict=True):
        if iso(t)[:-1] <= str(stamp) < iso(t + 5*minute)[:-1]:
            row = dict(at=str(stamp)[:23]+'Z', flag=int(flag))
            if flag == 10 and 150 <= v <= 3000 and 0 < s < v:
                assert 100 < x < 350
                row.update(xRe=float(x), v=float(v), sigma=float(s))
            rows.append(row)
    return dict(url=link, sha256=hashlib.sha256(path.read_bytes()).hexdigest(), spectra=rows)


def station(t, code, grade="quasi-definitive", prefix=""):
    start, end = t + 8*minute, t + 120*minute
    link = ('https://geomag.usgs.gov/ws/data/?id=' + code +
            '&elements=H&sampling_period=60&type=' + grade + '&format=json' +
            '&starttime=' + iso(start) + '&endtime=' + iso(end))
    path = fetch(link, prefix + f'{code}{t:%Y%m%d%H%M}.json')
    raw = json.loads(path.read_bytes())
    meta = raw['metadata']['intermagnet']
    assert meta['imo']['iaga_code'] == code and meta['data_type'] == grade
    assert meta['sampling_period'] == 60 and raw['metadata']['status'] == 200
    channel, = raw['values']
    assert channel['metadata']['element'] == 'H' and channel['metadata']['station'] == code
    times = [datetime.fromisoformat(s).replace(tzinfo=None) for s in raw['times']]
    assert all(s.endswith('Z') for s in raw['times'])
    assert times == [start+i*minute for i in range(113)]
    h = channel['values']
    assert len(h) == 113 and all(x is None or 0 < x < 80000 for x in h)
    # Compact the H trace in milli-nT. Check that rounding preserves every threshold decision.
    values = [None if x is None else round(x*1000) for x in h]
    for i in range(3,len(h)):
        if h[i] is not None and h[i-3] is not None:
            assert (h[i]-h[i-3] >= 10) == (values[i]-values[i-3] >= 10000)
    return dict(code=code,url=link,hMilliNt=values)


def replicate():
    events = sorted(t for year in range(2005, 2023) for t in catalog(year)
                    if t.strftime('%Y%m%d') != '20150622')
    assert len(events) == len(set(events)) == 221

    def triplet(t, grade):
        return [station(t, c, grade, grade) for c in ('BOU', 'FRD', 'HON')]

    def complete(sites):
        return all(None not in site['hMilliNt'] for site in sites)

    for t in events:
        row = dict(anchor=iso(t), wind=wind(t))
        if any('v' in s for s in row['wind']['spectra']):
            primary, alternate = ('definitive', 'quasi-definitive')
            if t.year >= 2012:
                primary, alternate = alternate, primary
            sites = triplet(t, primary)
            if not complete(sites):
                other = triplet(t, alternate)
                if complete(other):
                    sites = other
            row['sites'] = sites
        yield row


if '--replication' in sys.argv:
    print(json.dumps(list(replicate()), separators=(',', ':'), allow_nan=False))
    sys.exit()


events = catalog(2023)
assert len(events) == len(set(events)) == 20
controls = [a + 1440*minute for a in events if all(abs(a + 1440*minute - b)>180*minute for b in events)]
cases = [a for y in [2015, 2024] for a in catalog(y)
         if a.strftime('%Y%m%d') in ['20150622','20240324','20240510']]
assert len(cases) == 3
output = []
for t in events + controls + cases:
    row = dict(anchor=iso(t), wind=None if t in controls else wind(t))
    if t not in cases:
        row['sites'] = [station(t, c) for c in ('BOU','FRD','HON')]
    output.append(row)
print(json.dumps(output,separators=(',',':'),allow_nan=False))
