# Independent timing replication · 2005–22

Design frozen before fetching the event ground windows. Use every CfA Wind FF crossing from 2005 through 2022 except the previously inspected 2015-06-22 storm. Keep v1, its controls and published illustrations separate. This is an archival test of generalization across years. No issued forecasts or independent-event assumption.

Apply [v1](ARRIVAL-PROTOCOL.md) unchanged for crossing, first qualifying Wind spectrum, cutoff, both transports, sensitivity intervals, ground threshold, coverage requirement and timing eligibility. Screen speed first. Abstain without fetching ground when no spectrum qualifies. Use USGS definitive H through 2011 and quasi-definitive thereafter for historical availability. If any station lacks complete coverage try the alternate grade for the entire triplet and use it only if complete. Never splice. No OMNI.

Primary comparison on matched triggers only is mean paired absolute error reduction in minutes (fixed minus position, positive favors position). Report wins, ties, both biases and interval hits. Check sensitivity by omitting each represented year in turn. Count incomplete windows, abstentions, outside predictions and triggered negatives. No new controls in this timing-only extension, so missed events and population rates are unidentifiable. A proxy coincidence may precede the physical response or be unrelated. Nearby storms may be dependent. No tuning or operational claims.

## Replication result

The [frozen protocol](https://github.com/Svyable/magnetosphere/blob/e913eb57ec038caf5e26a4b1cc2369e7be6ce884/ARRIVAL-REPLICATION.md) preceded retrieval of the ground windows. Among 221 crossings, 129 lacked a qualifying speed and 8 more lacked complete ground coverage. Of the other 84, 58 were false alarms against this proxy and 26 matched. No predictions fell outside the horizon. No controls were sampled here.

| Distance | Mean absolute error (min) | Mean error (min, late positive) | Closer | Inside speed bounds |
| --- | ---: | ---: | ---: | ---: |
| 1,500,000 km | 8.917 | +8.305 | 13 | 5/26 |
| Wind GSE x | 8.097 | +6.883 | 13 | 4/26 |

The average advantage shrank from 4.94 minutes on two 2023 matches to 0.82 minutes on 26 new pairs. Omitting each of 14 represented years gave reductions of 0.31–1.22 minutes. The direction survived this check. The methods split individual wins evenly and both generally ran late. Fit-error intervals missed most responses. They describe sensitivity to the speed fit alone. These checks cannot establish an operational advantage or quantify future coverage.

## Reproduce

Open Event Passport → Forecast Olympics → 2005–22 replication. Filter by outcome, inspect a minute and follow the source links. Export the entire study as JSON. The time cursor and filters leave the score unchanged. In Earth Mission Lab → Earth receipts, inspect recent provisional station H or jump to the largest absolute three-minute change in the available record. The local statistic requires four consecutive minutes and is separate from the archive's joint threshold.

* [Pinned archive](public/data/arrivals/wind-2005-22-v2.json) SHA-256 `5a1396fd3ea423c5e3ad273dd625db19269e17026db5430320aa903ee905e426`. Run `python3 scripts/check-arrival-replication.py` for an independent offline calculation using median increments, decimal delays and an inverted speed test.
* Rebuild with `python3 scripts/snapshot-arrivals.py /path/to/new-cache --replication > candidate.json` using the dependencies in the script. Archive revisions can change bytes. Each processed triplet carries the source request and grade. When neither grade is complete, the primary remains visible and excluded. H values use 0.001 nT storage precision. The importer checks every threshold decision before release.
* Sources include the [CfA Wind shock catalog](https://www.cfa.harvard.edu/shocks/wi_data/wi_2005.html) (change the year for each table), [NASA SPDF Wind SWE H1](https://spdf.gsfc.nasa.gov/pub/data/wind/swe/swe_h1/) (K. W. Ogilvie and team), and the [USGS Geomagnetism Program](https://www.usgs.gov/tools/web-service-geomagnetism-data).
