import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { readStudy, studyFile, replicationFile, type Evaluated } from "@/lib/space/arrival-study";
import { receipt } from "./StormLab";
import { fmtUtcS } from "./ui";

const minutes = (m: number | null) => (m === null ? "—" : m.toFixed(1) + " min");
const signed = (m: number) => (m > 0 ? "+" : "") + minutes(m);
const catalog = (year: string) => "https://www.cfa.harvard.edu/shocks/wi_data/wi_" + year + ".html";

export function ArrivalStudy() {
  const [tab, setTab] = useState(0);
  return (
    <div className="study">
      <small>FORECAST OLYMPICS · RETROSPECTIVE</small>
      <h3>When did Earth respond?</h3>
      <p>
        Follow a Wind spacecraft shock to a magnetic response on the ground. These estimates use
        archived measurements. No forecasts were issued by this study.
      </p>
      <div className="switches">
        {["Published SSCs", "2023 holdout", "2005–22 replication"].map((label, j) => (
          <button key={label} aria-pressed={tab === j} onClick={() => setTab(j)}>
            {label}
          </button>
        ))}
      </div>
      <Cohort key={tab} tab={tab} />
    </div>
  );
}

function Cohort({ tab }: { tab: number }) {
  const replication = tab === 2,
    test = tab !== 0;
  const file = replication ? replicationFile : studyFile;
  const q = useQuery({
    queryKey: ["wind-study", file],
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const r = await fetch(import.meta.env.BASE_URL + file);
      if (!r.ok) throw Error();
      return readStudy(await r.arrayBuffer(), replication);
    },
  });
  const [status, setStatus] = useState(replication ? "Match" : "All");
  const [anchor, select] = useState("");
  const d = q.data;
  if (!d)
    return (
      <p role="status">
        {q.isError ? (
          <>
            Arrival archive unavailable or changed. No scores shown.{" "}
            <button className="btn" onClick={() => q.refetch()}>
              Retry archive
            </button>
          </>
        ) : (
          "Checking arrival evidence…"
        )}
      </p>
    );
  const s = d.summary;
  const rows = test ? d.test.filter((x) => status === "All" || x.status === status) : d.cases;
  const selected =
    rows.find((x) => x.row.anchor === anchor) ?? rows.find((x) => x.status === "Match") ?? rows[0]!;
  const omitted = d.paired?.omitYear.flatMap((x) => (x.minutes === null ? [] : [x.minutes])) ?? [];
  return (
    <>
      {test ? (
        <section>
          <strong>
            {s.matches} matched responses · {s.windows} windows
          </strong>
          <p>
            {replication
              ? "221 catalog shocks across 18 years."
              : "20 catalog shocks and 20 next-day controls."}{" "}
            A response requires a rise of ≥10 nT in three minutes at two of three USGS stations.
            This proxy can include unrelated activity.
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
          {d.paired ? (
            <>
              <strong>
                Mean error reduction · {d.paired.minutes === null ? "—" : signed(d.paired.minutes)}
              </strong>
              <p>
                Fixed minus GSE x, using absolute errors. Positive favors position. GSE x closer on{" "}
                {d.paired.positionWins} · fixed closer on {d.paired.fixedWins} · {d.paired.ties}{" "}
                ties.
              </p>
              {omitted.length > 0 && (
                <details>
                  <summary>
                    Omit one year · {signed(Math.min(...omitted))} to {signed(Math.max(...omitted))}
                  </summary>
                  {d.paired.omitYear.map((x) => (
                    <div key={x.year}>
                      Without {x.year} · {x.minutes === null ? "—" : signed(x.minutes)}
                    </div>
                  ))}
                </details>
              )}
              <p>
                {s.falseAlarms} false alarms against this proxy. Triggered windows only. Misses
                cannot be measured here.
              </p>
            </>
          ) : (
            <p>
              Shared triggers · {s.misses} misses · {s.falseAlarms} false alarms · {s.negative}{" "}
              correct negatives.
            </p>
          )}
          <p>
            Excluded · {s.incomplete} incomplete ground windows · {s.abstained} speed abstentions ·{" "}
            {s.outside} outside horizon.
          </p>
          <p>
            {replication
              ? "Speed screened first. Nearby storms may be related."
              : "Only two timing matches."}{" "}
            No operational skill inferred. <a href={d.protocol}>Frozen rules ↗</a>
          </p>
        </section>
      ) : (
        <p>
          Three hand-picked storm sudden commencements (SSCs). Ground times are approximate and
          separate from the holdout.
        </p>
      )}
      {replication && (
        <label>
          Browse outcomes · scores stay fixed
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              select("");
            }}
          >
            {["All", ...new Set(d.test.map((r) => r.status))].map((x) => (
              <option key={x} value={x}>
                {x} ({x === "All" ? s.windows : d.test.filter((r) => r.status === x).length})
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Inspect a window · UTC
        <select value={selected.row.anchor} onChange={(e) => select(e.target.value)}>
          {rows.map((r) => (
            <option value={r.row.anchor} key={r.t}>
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
                "CfA Wind FF catalog, NASA SPDF Wind SWE H1 (K. W. Ogilvie), USGS H (grade in each station URL)",
              method:
                "Crossing plus distance / Wind bulk speed. Bounds use speed ± fit error. No issuance.",
            })
          }
        >
          Save study JSON
        </button>
      </footer>
    </>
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
          USGS H · {new URL(row.sites[0]!.url).searchParams.get("type")} ·{" "}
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
          <StationTraces sites={row.sites} cursor={cursor} />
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

// One scale for all three traces. Missing readings break the line.
function StationTraces({
  sites,
  cursor,
}: {
  sites: NonNullable<Evaluated["row"]["sites"]>;
  cursor: number;
}) {
  const traces = sites.map(({ code, hMilliNt: h }) => ({
    code,
    changes: h
      .slice(3)
      .map((end, i) =>
        end === null || h.slice(i, i + 3).includes(null) ? null : (end - h[i]!) / 1000,
      ),
  }));
  const full = Math.max(12, ...traces.flatMap((r) => r.changes.map((v) => Math.abs(v ?? 0))));
  const y = (v: number) => 40 - (37 * v) / full;
  return (
    <>
      <p>Each strip spans ±{full.toFixed(1)} nT · dashed line +10 nT · gold cursor</p>
      {traces.map(({ code, changes }) => {
        const change = changes[cursor - 11]!;
        return (
          <div key={code}>
            <b>{code}</b>{" "}
            {change === null
              ? "Gap"
              : change.toFixed(3) + " nT" + (change >= 10 ? " · reached threshold" : "")}
            <svg
              viewBox="0 0 436 80"
              width="100%"
              height="64"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d={`M0 40H436`} stroke="#48617d" />
              <path d={`M0 ${y(10)}H436`} stroke="#d4dfea" strokeDasharray="5 5" />
              <path
                d={changes
                  .map((v, i) =>
                    v === null
                      ? ""
                      : (i === 0 || changes[i - 1] === null ? "M" : "L") + 4 * i + " " + y(v),
                  )
                  .join(" ")}
                fill="none"
                stroke="#8aede1"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
              <path d={`M${4 * (cursor - 11)} 0V80`} stroke="#ffbc60" strokeWidth="2" />
            </svg>
          </div>
        );
      })}
      <div className="limits">
        <span>+11 min</span>
        <span>+120 min</span>
      </div>
    </>
  );
}
