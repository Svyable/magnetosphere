# Solar System atlas · Phase 1

Earth Now remains the default. The same site now accepts `?view=solar-system&planet=jupiter&planetDate=2024-05-10` (case-insensitive planet names). Earth, Sun–Earth, Sun and the new Solar System mode remain accessible; the frozen event passport is not converted into a different planet's measurements.

## Model and source boundaries

- Eight planets: local Astronomy Engine 2.1.19 (existing lock, MIT), geometric heliocentric distance in AU and true ecliptic longitude of date at midnight UTC. The radial display is logarithmically compressed; the orbit diagram contains a coordinate grid, not predicted trajectories. JPL [Horizons](https://ssd.jpl.nasa.gov/horizons/) is linked as a separate, high-precision reference. This is not a Horizons API product or a live spacecraft position.
- Jupiter: NASA [PIA25035](https://science.nasa.gov/photojournal/mapping-jupiters-great-blue-spot/), published 2021-12-17, source credit NASA/JPL-Caltech/SwRI/John E. Connerney. [JRM33](https://doi.org/10.1029/2021JE007055) is a separate named model/paper; no coefficients evaluated here. The Great Blue Spot represents invisible magnetic flux, not a color feature of the visible cloud image.
- Mars: NASA [PIA02819](https://science.nasa.gov/photojournal/mars-crustal-magnetic-field-remnants/), published 2001-01-17, NASA/JPL and MGS magnetometer team. Radial field measured on tracks below 200 km. Link [MAVEN MAG calibrated archive](https://pds-ppi.igpp.ucla.edu/release_data/138/maven.mag.calibrated); no global dipole, no current samples ingested.
- Two original NASA images are opt-in remote source views, not recolored, locally rehosted or represented as computed field arrays. Both exact URLs in the typed source records were downloaded on 2027-01-02 UTC and JPEG integrity checked. Hash/length/dimensions are recorded as historical download receipts only. Raw Juno PDS directory retrieval timed out on this check; no fabricated data or off-Earth forecast. A failed image has a source link fallback. Frozen passport view never loads an external image.
- Other worlds have primary mission context and local computed positions, not measured magnetic-field values. No NOAA Earth feed is reused for them. The illustrations are original schematic portraits, independent from the selected epoch and source field map. Not an operational forecast.

## Validation

`npm run test` includes the planetary metadata, dates, position ranges and query parser. Existing `scripts/impact-smoke.mjs` covers the actual root entry and new selection, eight buttons, NASA map unavailability (offline fixture), date/share/reload, mode switching, Earth return and overflow at 320/390/1440 plus 1280. No additional network polling, dependency, archive schedule or workflow. Future raw model ingestion requires exact dataset release, coordinates/units/normalization, independent sample values and rendering tests.
