# Juno MAG calibrated PDS3 replay products

Exact, unmodified ASCII data and detached labels from the NASA Planetary Data System, Planetary Plasma Interactions node. Credit: Juno Fluxgate Magnetometer team / J. E. P. Connerney, NASA GSFC / PDS. Dataset [JUNO J FLUXGATE MAGNETOMETER CALIBRATED DATA V1.0](https://doi.org/10.17189/1519711). Original scientific data and labels retain their source attribution and terms; the repository's software license does not relicense them. No separate CC0 assertion is made. See [PDS3 data citation guidance](https://pds.nasa.gov/datastandards/pds3/citing-pds3-data.shtml).

Retrieved 2027-01-02 UTC. All four source files independently SHA-256 checked; both STS MD5 values match their detached PDS labels.

| Product | Rows | STS bytes | Source label MD5 |
|---|---:|---:|---|
| FGM_JNO_L3_2022310PC_PJ46_R60S v02 | 658 | 93960 | d83f8caf93512e3a7bd0fbc4d60d2c15 |
| FGM_JNO_L3_2021158PC_GA_R60S v02 | 119 | 23566 | 3d756e801e982a5dd8f299a0b6d9643d |

See typed `src/lib/space/planetary-flyby.ts` catalog for full source URLs, byte lengths, SHA-256 of both products and both labels, per-product frame/sensor, and sample extent. The files preserve CRLF and fixed-width fields; do not normalize or manually edit. Original labels' one-based table pointers establish exact header lengths. Source label row count, units, product identity, date extent and per-product header command are checked independently from content hashes.

Jupiter PJ46 uses outboard FGM, body-fixed planetocentric Jupiter-centered coordinates with right-handed IAU axes. Ganymede PJ34 uses inboard FGM, body-fixed Ganymede-centered coordinates. The generic J2000 vector alias does not override the actual -pc product command and detached label's planetocentric vector columns. Position is km; field is nT; explicit sample UTC columns are authoritative. Six PJ46 rows differ from redundant decimal-day timestamps by more than 0.0864 s; max observed discrepancy 0.913402 s. Parser preserves the explicit UTC and requires redundant decimal-day consistency within one second. No SPICE transform or model evaluation. PDS [software interface specification](https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DOCUMENT/VOLSIS.PDF#page=34).

Deterministic checks: PJ46 earliest 2022-11-06T17:21:44.289Z, latest 2022-11-07T04:20:27.996Z, nearest sampled point 73,106.65979 km (1.022585 Jupiter equatorial reference radii) at 21:38:23.996Z, max sampled |B| 674,506.37647 nT at 21:34:23.995Z. Gap 157.001 s (20:03:45.002Z to 20:06:22.003Z), rendered as a break, not an inferred trajectory. Ganymede first 2021-06-07T15:56:37.993Z, last 17:54:38.000Z, closest 3717.02498 km and maximum 321.61333 nT both at 16:56:38.005Z. These are sampled one-minute values, not instantaneous physical extrema. Radius references: NASA Jupiter fact sheet (71,492 km equatorial) and JPL satellite physical parameters (Ganymede mean 2631.20 km). Reference circles are not surface topography.

The replay is separate from the atlas date, Earth NOAA feeds, source science maps, and any model. Ganymede vectors are local **total** field, not separated intrinsic field. Browsers load only same-origin files and require their pinned SHA-256 (secure WebCrypto). The UTC scrubber selects retained source samples only, with no animation or extrapolation.
