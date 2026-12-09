import { describe, expect, it } from "vitest";
import { ALL_LAYER_KEYS, SCIENCE_MISSIONS, broadcastMission, findMission, matchMission, missionLayers } from "./science-missions";

describe("science mission presets", () => {
  it("round-trips every preset with exactly the intended layer keys", () => {
    for (const mission of SCIENCE_MISSIONS) {
      const layers = missionLayers(mission);
      expect(Object.keys(layers).sort()).toEqual([...ALL_LAYER_KEYS].sort());
      expect(Object.values(layers).filter(Boolean)).toHaveLength(mission.layers.length);
      expect(matchMission(layers, mission.camera)).toBe(mission.id);
    }
  });
  it("recognizes custom layer and camera changes instead of falsely labelling a preset", () => {
    const mission = findMission("grid")!;
    expect(matchMission({ ...missionLayers(mission), aurora: true }, mission.camera)).toBeNull();
    expect(matchMission(missionLayers(mission), "earth")).toBeNull();
  });
  it("rejects unknown or non-broadcast mission IDs", () => {
    expect(broadcastMission("invalid")).toBeUndefined();
    expect(broadcastMission("overview")).toBeUndefined();
    expect(broadcastMission(null)).toBeUndefined();
    expect(broadcastMission("geo")?.camera).toBe("global");
  });
  it("keeps grid and orbital instrument data in distinct views", () => {
    expect(missionLayers(findMission("grid")!).goes).toBe(false);
    expect(missionLayers(findMission("geo")!).efield).toBe(false);
  });
});
