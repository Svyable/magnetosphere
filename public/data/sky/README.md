# Sky data

- `stars-v7.json` — every star with V ≤ 7.0 from the **HYG Database v4.1** (David Nash / astronexus, https://github.com/astronexus/HYG-Database), reduced to J2000 RA/Dec (degrees), V magnitude, B–V colour index and proper names. **Licensed CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/); this adapted file is shared under the same licence. The Sun row is excluded.
- `milkyway-hyg-1024.png` — equirectangular (RA 0→360° left→right, Dec +90° top) glow map built from the summed V-band flux of HYG stars with 7.0 < V ≤ 9.5, divided by cos(Dec) for solid angle, Gaussian-blurred (σ ≈ 9×7 px, RA-wrapped), background-subtracted at the 35th percentile and stretched. It is a star-count map, not a photograph. **CC BY-SA 4.0** (derived from HYG).

Regenerate with the script in the pull request that introduced these files (Python + NumPy + Pillow over `hygdata_v41.csv`).
