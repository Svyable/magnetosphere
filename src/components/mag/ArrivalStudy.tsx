import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { readStudy, studyFile, protocol, type Evaluated } from "@/lib/space/arrival-study";
import { receipt } from "./StormLab";
import { fmtUtcS } from "./ui";

const minutes = (m: number | null) => (m === null ? "—" : m.toFixed(1) + " min");
const signed = (m: number) => (m > 0 ? "+" : "") + minutes(m);
const catalog = (year: string) => "https://www.cfa.harvard.edu/shocks/wi_data/wi_" + year + ".html";

export function ArrivalStudy() {
  const q = useQuery({
    queryKey: ["wind-study-v1"],
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const r = await fetch(import.meta.env.BASE_URL + studyFile);
      if (!r.ok) throw Error();
      return readStudy(await r.arrayBuffer());
    },
  });
  const [test, setTest] = useState(false);
  const [index, setIndex] = useState(0);
  const d = q.data;
  if (!d)
    return (
      <p role="status">
        {q.isError
          ? "Arrival archive unavailable or changed. No scores shown."
          : "Checking arrival evidence…"}
      </p>
    );
  const s = d.summary;
  const rows = test ? d.test : d.cases;
  const selected = rows[index]!;
  return (
    <div className="study">
      <small>FORECAST OLYMPICS · RETROSPECTIVE</small>
      <h3>When did Earth respond?</h3>
      <p>
        Follow a Wind spacecraft shock to a magnetic response on the ground. These estimates use
        archived measurements. No forecasts were issued by this study.
      </p>
      <div className="switches">
        {["Published SSCs", "2023 holdout"].map((label, j) => (
          <button
            key={label}
            aria-pressed={test === (j === 1)}
            onClick={() => {
              setTest(j === 1);
              setIndex(
                j === 1
                  ? Math.max(
                      0,
                      d.test.findIndex((x) => x.status === "Match"),
                    )
                  : 0,
              );
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {test ? (
        <section>
          <strong>
            {s.matches} matched responses · {s.windows} windows
          </strong>
          <p>
            20 catalog shocks and 20 next-day controls. A response requires a rise of ≥10 nT in
            three minutes at two of three USGS stations. This proxy can include unrelated activity.
          </p>
          <div className="paired">
            {s.methods.map((m) => (
              <section key={m.method}>
                <small>{m.method}</small>
                <strong>{minutes(m.maeMinutes)}</strong>mean absolute error
                <p>Bias {m.biasMinutes === null ? "—" : signed(m.biasMinutes)}</p>Inside bounds{" "}
                {s.matches ? m.covered + "/" + s.matches : "—"}
              </section>
            ))}
          </div>
          <p>
            Shared triggers · {s.misses} misses · {s.falseAlarms} false alarms · {s.negative}{" "}
            correct negatives.
          </p>
          <p>
            Excluded · {s.incomplete} incomplete ground windows · {s.abstained} speed abstentions ·{" "}
            {s.outside} outside horizon.
          </p>
          <p>
            Selected windows only. Only two timing matches. No ranking or operational skill
            inferred. <a href={protocol}>Frozen rules ↗</a>
          </p>
        </section>
      ) : (
        <p>
          Three hand-picked storm sudden commencements (SSCs). Ground times are approximate and
          separate from the holdout.
        </p>
      )}
      <label>
        Inspect a window · UTC
        <select value={index} onChange={(e) => setIndex(+e.target.value)}>
          {rows.map((r, j) => (
            <option value={j} key={r.t}>
              {fmtUtcS(r.t).slice(0, 16)} · {test ? r.status : "SSC"}
            </option>
          ))}
        </select>
      </label>
      <Comparison key={selected.t} event={selected} />
      <footer>
        <button
          className="btn"
          onClick={() =>
            receipt("wind-to-ground", {
              ...d,
              selected: selected.row.anchor,
              units:
                "Unix ms UTC, km, km/s, Earth radii (6371 km), H in milli-nT at +8…120 min, errors in minutes",
              source:
                "CfA Wind FF catalog, NASA SPDF Wind SWE H1 (K. W. Ogilvie), USGS quasi-definitive H",
              method:
                "Crossing plus distance / Wind bulk speed. Bounds use speed ± fit error. No issuance.",
            })
          }
        >
          Save study JSON
        </button>
      </footer>
    </div>
  );
}

function Comparison({ event: e }: { event: Evaluated }) {
  const { row, observed, arms, sample, ground, ssc, t } = e;
  const [cursor, seek] = useState(ground?.delay ?? 11);
  return (
    <section className="comparison">
      <a href={catalog(row.anchor.slice(0, 4))}>{row.wind ? "Wind shock" : "Next-day control"} ↗</a>{" "}
      · {fmtUtcS(t)}
      {sample && (
        <p>
          <a href={row.wind!.url}>NASA SWE ↗</a> · {fmtUtcS(Date.parse(sample.at))}
          <br />
          {sample.v!.toFixed(1)} ± {sample.sigma!.toFixed(1)} km/s · x {sample.xRe!.toFixed(2)} Rᴇ
        </p>
      )}
      <strong>
        {ssc ? "Published SSC" : ground ? "Ground threshold" : e.status}{" "}
        {observed ? "· " + fmtUtcS(observed) : ""}
      </strong>
      {ssc && <a href={ssc.url}>{ssc.label} ↗</a>}
      {row.sites && (
        <p>
          USGS H ·{" "}
          {row.sites.map((s) => (
            <a key={s.code} href={s.url}>
              {s.code} {s.hMilliNt.filter((x) => x !== null).length}/113 ↗{" "}
            </a>
          ))}
          {ground && " · crossed at " + ground.votes.join(" + ")}
        </p>
      )}
      {row.sites && (
        <div className="samples">
          <label>
            Three-minute H change · {fmtUtcS(t + cursor * 60000)}
            <input
              type="range"
              min={11}
              max={120}
              value={cursor}
              onChange={(ev) => seek(+ev.target.value)}
            />
          </label>
          {row.sites.map((site) => {
            const h = site.hMilliNt,
              k = cursor - 8;
            const change = h.slice(k - 3, k + 1).some((v) => v === null)
              ? null
              : (h[k]! - h[k - 3]!) / 1000;
            return (
              <div key={site.code}>
                <b>{site.code}</b>{" "}
                {change === null
                  ? "Gap"
                  : change.toFixed(3) + " nT" + (change >= 10 ? " · reached threshold" : "")}
              </div>
            );
          })}
          {ground && (
            <button className="btn" onClick={() => seek(ground.delay)}>
              First joint crossing
            </button>
          )}
        </div>
      )}
      {arms && (
        <>
          <div className="limits">
            <span>Shock</span>
            <span>+60 min</span>
            <span>+120 min</span>
          </div>
          {arms.map((a, i) => (
            <div key={a.km + "-" + i}>
              <div className="track" aria-hidden="true">
                {observed && <i style={{ left: (observed - t) / 72000 + "%" }} />}
                <span
                  style={{
                    left: (a.early - t) / 72000 + "%",
                    width: (a.late - a.early) / 72000 + "%",
                  }}
                />
                <b style={{ left: (a.eta - t) / 72000 + "%" }} />
              </div>
              <p>
                {i ? "GSE x" : "Fixed"} · {Math.round(a.km).toLocaleString("en-US")} km ·{" "}
                {fmtUtcS(a.eta).slice(11, 19)} UTC
              </p>
              {a.error !== null && (
                <strong>
                  {signed(a.error)} · {a.covered ? "inside" : "outside"} bounds
                </strong>
              )}
              <p>
                Bounds {fmtUtcS(a.early).slice(11, 19)} – {fmtUtcS(a.late).slice(11, 19)} UTC
              </p>
            </div>
          ))}
          <p>
            Gold line = ground time when observed. Dot = estimate. Positive error = late. The shaded
            interval varies speed by its reported fit error. It has no assigned probability.
          </p>
        </>
      )}
      <p>
        Wind measures plasma speed. Shock speed, front tilt and the time to reach ground instruments
        can all change the delay.
      </p>
    </section>
  );
}
