import { useState } from "react";
import { isHfFrequency, parseFrequencyMHz, RECEIVER_BANDS, RECEIVER_SOURCE, RECEIVER_VIEW, withinReportedTuningRange } from "@/lib/space/rf-receiver";

const PRESETS = [
  { label: "HF · 10 MHz", value: "10" },
  { label: "GPS L1 · 1575.42 MHz", value: "1575.42" },
  { label: "2.4 GHz reference", value: "2400" },
] as const;

/** Local-only instrument planning. The companion station is viewed on its own site. */
export default function RfReceiverContext() {
  const [input, setInput] = useState("10");
  const frequency = parseFrequencyMHz(input);
  return (
    <details className="iono-explanation">
      <summary>Receiver observatory · instrument capability</summary>
      <p>Compare the reported tuning range of a bare ESP32 receiver with the frequencies relevant to the NOAA model products. This is a capability check, not a radio measurement or a reception prediction.</p>
      <div className="seg" role="group" aria-label="Reference frequencies" style={{ flexWrap: "wrap" }}>
        {PRESETS.map(preset => (
          <button key={preset.value} type="button" aria-pressed={input === preset.value} onClick={() => setInput(preset.value)}>{preset.label}</button>
        ))}
      </div>
      <label style={{ display: "block", margin: "0.75rem 0" }}>
        Frequency (MHz){" "}
        <input className="btn" type="number" min="0.001" step="any" inputMode="decimal" value={input} onChange={e => setInput(e.currentTarget.value)} style={{ maxWidth: "100%", width: "9rem" }} />
      </label>
      <div aria-live="polite">
        {frequency === null ? <p role="status">Enter a positive frequency in MHz.</p> : <>
          <p>{frequency.toLocaleString("en-US", { maximumFractionDigits: 6 })} MHz · {isHfFrequency(frequency) ? "HF (3–30 MHz), the D-RAP propagation domain" : "Outside the HF domain of D-RAP"}</p>
          <ul>
            {RECEIVER_BANDS.map(band => <li key={band.name}>{band.name}: {withinReportedTuningRange(frequency, band) ? "inside reported tuning range" : "outside reported tuning range"} ({band.minMHz}–{band.maxMHz} MHz)</li>)}
          </ul>
        </>}
      </div>
      <p className="caveat">Reported tuning does not guarantee usable reception. These boards do not measure magnetic field, TEC or GPS L1 range delay; the bare boards cannot tune GPS L1 or HF. Received band levels may change with local interference, antenna, transmitter and geometry. They cannot validate NOAA’s models without a separately calibrated experiment.</p>
      <div className="iono-source" style={{ flexWrap: "wrap" }}>
        <a href={RECEIVER_VIEW} target="_blank" rel="noopener noreferrer">Open ListenToSpace public station view ↗</a>
        <a href={RECEIVER_SOURCE} target="_blank" rel="noopener noreferrer">Reported hardware ranges · Keven Crick</a>
      </div>
      <p className="sub">External observatory: its own provenance and timestamps apply. Magnetosphere does not retrieve receiver data, request location, connect to hardware or contribute station reports.</p>
    </details>
  );
}
