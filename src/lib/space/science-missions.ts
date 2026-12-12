import type { LayerKey, Preset } from "../../components/mag/Scene";

export type MissionId = "overview" | "magnetosphere" | "aurora" | "geomagnetic" | "grid" | "geo" | "ionosphere";
export interface ScienceMission {
  id: MissionId;
  title: string;
  camera: Preset;
  layers: readonly LayerKey[];
  detail: string;
  broadcast: boolean;
}

/** Presets are presentation commands, not new physical models or measurements.
 * Stable layer keys also keep existing share links compatible. */
export const SCIENCE_MISSIONS: readonly ScienceMission[] = [
  { id: "overview", title: "Earth overview", camera: "earth", layers: ["saa", "poles", "mp", "bs", "fl", "tail", "wind", "aurora", "labels"], detail: "Current Earth, field and upstream context.", broadcast: false },
  { id: "magnetosphere", title: "Magnetosphere", camera: "global", layers: ["mp", "bs", "fl", "tail", "wind", "geo", "labels"], detail: "L1 drivers, empirical boundary and schematic field geometry.", broadcast: true },
  { id: "aurora", title: "Aurora", camera: "arctic", layers: ["aurora", "poles", "labels"], detail: "NOAA OVATION forecast and modeled magnetic poles.", broadcast: true },
  { id: "geomagnetic", title: "Core field", camera: "saa", layers: ["saa", "poles", "labels"], detail: "IGRF-14 main field and South Atlantic Anomaly; not storm-time disturbance.", broadcast: true },
  { id: "grid", title: "Geoelectric field", camera: "conus", layers: ["efield", "labels"], detail: "NOAA/USGS modeled ground electric field; not an outage map.", broadcast: true },
  { id: "ionosphere", title: "Ionosphere & RF", camera: "earth", layers: ["tec", "labels"], detail: "Native numerical NOAA GloTEC column content; original D-RAP and GloTEC maps remain available.", broadcast: true },
  { id: "geo", title: "Orbital instruments", camera: "global", layers: ["mp", "geo", "goes", "labels"], detail: "GOES magnetometers at NOAA-listed geostationary slots; possible boundary crossing.", broadcast: true },
];

export const ALL_LAYER_KEYS: readonly LayerKey[] = ["saa", "poles", "mp", "bs", "fl", "tail", "wind", "aurora", "axes", "geo", "labels", "efield", "goes", "tec"];

export function findMission(id: string | null): ScienceMission | undefined {
  return SCIENCE_MISSIONS.find(mission => mission.id === id);
}

export function missionLayers(mission: ScienceMission): Record<LayerKey, boolean> {
  return Object.fromEntries(ALL_LAYER_KEYS.map(key => [key, mission.layers.includes(key)])) as Record<LayerKey, boolean>;
}

export function matchMission(layers: Record<LayerKey, boolean>, camera: Preset): MissionId | null {
  return SCIENCE_MISSIONS.find(m => m.camera === camera && ALL_LAYER_KEYS.every(k => layers[k] === m.layers.includes(k)))?.id ?? null;
}

/** Dedicated OBS mission sources have fixed cameras. The legacy auto tour remains
 * unchanged unless a recognized broadcast mission is explicitly requested. */
export function broadcastMission(id: string | null): ScienceMission | undefined {
  const mission = findMission(id);
  return mission?.broadcast ? mission : undefined;
}
