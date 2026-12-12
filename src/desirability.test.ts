import assert from "node:assert/strict";
import test from "node:test";
import { planningDiagnosis, tileAdvice } from "./desirabilityAdvice.ts";
import type { DesirabilityLot } from "./types.ts";

const lot: DesirabilityLot = {
  score: 20, target: 20, profile: "high_tech", powerReliability: 1, waterReliability: 1,
  poorMonths: 3, commuteMinutes: null, demand: 95, blockers: ["Desirability below 50"],
  eligible: false, declining: true, updatedMonth: 192,
  components: [
    { label: "Base suitability", points: 50, detail: "high tech profile" },
    { label: "Local workforce", points: 10, detail: "871 workers" },
    { label: "Parks", points: 0, detail: "0 road-accessible parks within two tiles; bonus capped at 12" },
    { label: "Industrial nuisance", points: -10, detail: "1 developed manufacturing lot nearby" },
    { label: "Coal power station", points: -30, detail: "Within 12-tile impact radius" },
  ],
};

test("tile adviser prioritises the intervention that can close the suitability gap", () => {
  const advice = tileAdvice(lot);
  assert.match(advice[0]!.action, /coal station/i);
  assert.match(advice[0]!.reason, /30 suitability points/i);
  assert.ok(advice.some(row => /manufacturing/i.test(row.action)));
  assert.ok(advice.some(row => /park/i.test(row.action)));
});

test("planning diagnosis distinguishes service blockers, committed score and recovering target", () => {
  const blocked = { ...lot, score: 60, target: 75, blockers: ["No power"], eligible: false };
  assert.match(planningDiagnosis(blocked).detail, /no power/i);
  const recovering = { ...lot, score: 42, target: 65, blockers: ["Desirability below 50"] };
  assert.match(planningDiagnosis(recovering).detail, /42\.0.*50/);
  assert.match(planningDiagnosis(recovering).detail, /recover/);
  const falling = { ...lot, score: 55, target: 35, blockers: [], eligible: true };
  assert.match(planningDiagnosis(falling).headline, /meets/);
});

test("essential connections take priority over land-use improvements", () => {
  const advice = tileAdvice({ ...lot, blockers: ["No road access", "No power", "Water shortage"] });
  assert.match(advice[0]!.action, /road/i);
  assert.match(advice[1]!.action, /powered grid/i);
  assert.match(advice[2]!.action, /water/i);
});

test("does not recommend parks where the profile cannot benefit", () => {
  const data = { ...lot, components: [{ label: "Parks", points: 0, detail: "0 road-accessible parks within two tiles; bonus capped at 0" }] };
  assert.equal(tileAdvice(data).length, 0);
});

