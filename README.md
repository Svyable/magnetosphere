# Magnetosphere forecast archive

Written hourly by `.github/workflows/forecast-archive.yml` on `main`. Do not edit by hand.

- `snapshots/<product>/…` — every issued NOAA 3-day forecast, 3-day geomagnetic bulletin and 27-day outlook (named by their own issue time), WSA–Enlil hourly summaries (when the model content changes), CCMC CME Scoreboard snapshots, and all NOAA alerts/watches/warnings by month.
- Kp forecasts and observed Kp live on the separate `forecast-ledger` branch, which also scores them.
- `latest/` — newest copies for the website, plus `manifest.json` with per-product success/failure.

Sources: NOAA SWPC (public domain) and NASA CCMC CME Scoreboard (public). Archive times are when this job fetched a product; issue times come from the products themselves.
