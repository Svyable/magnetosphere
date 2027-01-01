import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { groundArchiveUrl } from "@/lib/space/may-2024-ground";
import { storms, reconstruct, evidenceAt, sitka, sitkaHash } from "@/lib/space/storm-lab";
import { archiveKpAssetUrl } from "@/lib/space/event-kp-archive";
import { fmtUtcS } from "./ui";

export function receipt(name: string, body: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function StormLab({ token }: { token?: string }) {
  const [hash, slot, date] = token?.split(".") ?? [];
  const [chosen, choose] = useState(date);
  const [selected, set] = useState(hash ?? storms[0]!.hash);
  const [i, seek] = useState(slot === undefined ? 0 : Number(slot));
  const storm = storms.find((s) => s.hash === selected);
  const [share, show] = useState(false);
  const q = useQuery({
    queryKey: ["storm-evidence", selected],
    enabled: !!storm,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const r = await fetch(archiveKpAssetUrl(storm!.id, import.meta.env.BASE_URL));
      if (!r.ok) throw Error();
      return reconstruct(storm!, await r.arrayBuffer());
    },
  });
  const station = useQuery({
    queryKey: ["station-evidence", sitkaHash],
    enabled: storm?.id === "may-2024" && !!q.data,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const r = await fetch(groundArchiveUrl("SIT", import.meta.env.BASE_URL));
      if (!r.ok) throw Error();
      return sitka(await r.arrayBuffer());
    },
  });
  if (
    !storm ||
    !Number.isInteger(i) ||
    i < 0 ||
    i > 7 ||
    (token && !/^[a-f0-9]{64}\.[0-7](?:\.\d{8})?$/.test(token))
  )
    return <p>Unsupported archive link</p>;
  const d = q.data;
  const dayKey = (day: NonNullable<typeof d>["storm"]) =>
    new Date(day[0]!.t).toISOString().slice(0, 10).replaceAll("-", "");
  const day = d && (chosen ? d.days.find((x) => dayKey(x) === chosen) : d.storm);
  if (d && !day) return <p>Invalid archive date.</p>;
  const evidence = day ? evidenceAt(day[i]!.t, station.data) : null;
  const link =
    location.origin +
    location.pathname +
    "?storm=" +
    selected +
    "." +
    i +
    (chosen ? "." + chosen : "");
  return (
    <div className="ep lab">
      <small>STORM LAB · GFZ POTSDAM / CC BY 4.0</small>
      <div className="switches">
        {storms.map((s) => (
          <button
            key={s.id}
            aria-pressed={s.hash === selected}
            onClick={() => {
              set(s.hash);
              choose(undefined);
              show(false);
            }}
          >
            {s.name}
          </button>
        ))}
      </div>
      {!d || !day ? (
        <p>
          {q.isError ? "Archive unavailable or changed. No replacement data." : "Checking archive…"}
        </p>
      ) : (
        <>
          <p>Planetary Kp · definitive ground index · 0–9</p>
          <label>
            Replay day · UTC
            <select value={dayKey(day)} onChange={(e) => choose(e.target.value)}>
              {d.days.map((x) => (
                <option key={dayKey(x)} value={dayKey(x)}>
                  {fmtUtcS(x[0]!.t).slice(0, 10)} · peak Kp{" "}
                  {Math.max(...x.map((y) => y.reading!.kp))}
                </option>
              ))}
            </select>
          </label>
          <div className="day-strip">
            {d.days.map((x) => (
              <button
                key={dayKey(x)}
                aria-label={"Replay " + fmtUtcS(x[0]!.t).slice(0, 10)}
                aria-pressed={x === day}
                onClick={() => choose(dayKey(x))}
              >
                {x.map((y) => (
                  <span key={y.t} style={{ height: 3 + 3 * y.reading!.kp + "px" }} />
                ))}
              </button>
            ))}
          </div>
          <div className="paired">
            {[d.reference, day].map((panel, j) => (
              <section key={j}>
                <small>
                  {j
                    ? panel === d.storm
                      ? "DISTURBED"
                      : "SELECTED"
                    : d.quiet
                      ? "QUIET"
                      : "REFERENCE"}
                </small>
                <strong>Kp {panel[i]!.reading!.kp}</strong>
                {fmtUtcS(panel[i]!.t).slice(0, 10)}
                <div className="bars">
                  {panel.map((s, k) => (
                    <button
                      key={k}
                      onClick={() => seek(k)}
                      aria-label={fmtUtcS(s.t) + " Kp " + s.reading!.kp}
                      aria-pressed={k === i}
                    >
                      <span style={{ height: (s.reading!.kp / 9) * 100 + "%" }} />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <label>
            Both days · {String(i * 3).padStart(2, "0")}:00 UTC · three-hour bin
            <input type="range" min="0" max="7" value={i} onChange={(e) => seek(+e.target.value)} />
          </label>
          {evidence && (
            <section aria-live="polite">
              <small>SELECTED DAY · INDEPENDENT OBSERVATIONS</small>
              {evidence.shock && (
                <p>
                  Wind crossing · {fmtUtcS(Date.parse(evidence.shock.wind))}
                  <br />
                  <a href={evidence.shock.url}>Kakioka commencement ↗</a> ·{" "}
                  {fmtUtcS(Date.parse(evidence.shock.utc))}
                </p>
              )}
              {evidence.optical ? (
                <>
                  <p>{evidence.optical.observation}</p>
                  <p>{evidence.optical.context}</p>
                  <a href={evidence.optical.source}>{evidence.optical.credit} ↗</a>
                </>
              ) : (
                <button
                  className="btn"
                  onClick={() => {
                    choose("20240511");
                    seek(0);
                  }}
                >
                  See May 11 optical evidence at 00 UTC
                </button>
              )}
              {evidence.source ? (
                <p>
                  <a href={evidence.source}>USGS Sitka ↗</a> · horizontal field range{" "}
                  {evidence.rangeNt === null ? "unavailable" : evidence.rangeNt.toFixed(1) + " nT"}{" "}
                  · {evidence.samples.length}/36 five-minute samples. Local measurement only.
                </p>
              ) : (
                <p>USGS Sitka · {station.isPending ? "Loading…" : "Archive unavailable"}</p>
              )}
            </section>
          )}
          <p>
            Reference = lowest daily peak. Replay starts on the last day with the highest peak in
            this <a href={d.source}>GFZ window ↗</a>. No local images, upstream timing or impact
            maps inferred.
          </p>
          <a href="https://doi.org/10.5880/Kp.0001">GFZ Kp attribution ↗</a>
          <footer>
            <button className="btn" onClick={() => show(true)}>
              Share event card
            </button>
            <button
              className="btn"
              onClick={() =>
                receipt(storm.id, {
                  link,
                  archiveSHA256: selected,
                  archive: d.raw,
                  reference: d.reference,
                  quietReference: d.quiet,
                  selectedDay: day,
                  bin: i,
                  evidence,
                })
              }
            >
              Save evidence
            </button>
          </footer>
          {share && (
            <label>
              Frozen selection
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
          )}
        </>
      )}
    </div>
  );
}
