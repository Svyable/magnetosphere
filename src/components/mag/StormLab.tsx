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
  const [hash, slot] = token?.split(".") ?? [];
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
    (token && !/^[a-f0-9]{64}\.[0-7]$/.test(token))
  )
    return <p>Unsupported archive link</p>;
  const d = q.data;
  const evidence = d ? evidenceAt(d.storm[i]!.t, station.data) : null;
  const link = location.origin + location.pathname + "?storm=" + selected + "." + i;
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
              show(false);
            }}
          >
            {s.name}
          </button>
        ))}
      </div>
      {!d ? (
        <p>
          {q.isError ? "Archive unavailable or changed. No replacement data." : "Checking archive…"}
        </p>
      ) : (
        <>
          <p>Planetary Kp · definitive ground index · 0–9</p>
          <div className="paired">
            {[d.quiet, d.storm].map((day, j) => (
              <section key={j}>
                <small>{j ? "DISTURBED" : "QUIET"}</small>
                <strong>Kp {day[i]!.reading!.kp}</strong>
                {fmtUtcS(day[i]!.t).slice(0, 10)}
                <div className="bars">
                  {day.map((s, k) => (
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
              <small>DISTURBED DAY · INDEPENDENT OBSERVATIONS</small>
              {evidence.optical ? (
                <>
                  <p>{evidence.optical.observation}</p>
                  <p>{evidence.optical.context}</p>
                  <a href={evidence.optical.source}>{evidence.optical.credit} ↗</a>
                </>
              ) : (
                <button className="btn" onClick={() => seek(0)}>
                  See optical evidence at 00 UTC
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
            Lowest and highest daily peaks among complete UTC days in this{" "}
            <a href={d.source}>GFZ window ↗</a>. No local images, upstream timing or impact maps
            inferred.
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
                  quiet: d.quiet,
                  disturbed: d.storm,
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
