import type { DesirabilityLot, Tile } from "./types";

export interface TileAdvice { priority: number; action: string; reason: string }

/** Explain the committed score separately from the target it approaches each month. */
export function planningDiagnosis(data: DesirabilityLot, tile?: Tile) {
  const profile = data.profile.replaceAll("_", " ");
  const services = data.blockers.filter(blocker => blocker !== "Desirability below 50");
  const score = data.score.toFixed(1), target = data.target.toFixed(1);
  if (services.length) return {
    headline: `${profile} development needs essential services`,
    detail: `Growth is blocked by ${services.join(", ").toLowerCase()}. Suitability is ${score} / 100; the current conditions target is ${target}.`,
  };
  if (data.score < 50) return {
    headline: `${profile} development needs higher suitability`,
    detail: `The current score is ${score} / 100; growth requires 50. Conditions target ${target}${data.target >= 50 ? ", so the score can recover over subsequent months if conditions hold" : "; improve local conditions to raise it"}. Demand is ${Math.round(data.demand)}.`,
  };
  const growth = data.growth;
  const months = (n: number) => n === 1 ? "next month" : `in ${n} months`;
  switch (growth?.state) {
    case "rezoning": return {
      headline: "Rezoning is under way",
      detail: `The current building stays until conversion ${months(growth.months ?? 1)}. Expansion is on hold until then.`,
    };
    case "maximum": return {
      headline: `Level ${tile?.level ?? ""} is the limit for this zone`,
      detail: tile?.kind === "residential"
        ? `${tile.residents} of ${tile.level * 24} resident places are occupied. To add more capacity, zone more homes${tile.level < 4 ? " or rezone for higher density" : ""}.`
        : "This building has reached its development limit. Zone more serviced land to accommodate further demand.",
    };
    case "staff":
    case "workers": return {
      headline: `This site needs ${growth.needed} more local worker${growth.needed === 1 ? "" : "s"}`,
      detail: growth.state === "staff"
        ? "Staffing is below the 80% needed to maintain this building. Connect occupied, powered homes to this road network."
        : "There are too few spare workers for the next level. Connect occupied homes to this road network before adding more employers.",
    };
    case "repairs": return {
      headline: "Repairs must come first",
      detail: `Condition is ${tile?.condition}%. Growth requires 60%. Keep staffing at 80% or above and clear any waste backlog so repairs can catch up.`,
    };
    case "ready": return {
      headline: tile?.level ? "Ready to expand" : "Ready for construction",
      detail: `Suitability is ${score}/100 and demand is ${Math.round(data.demand)}/100. At current demand, the next opportunity is ${growth.months ? months(growth.months) : "more than two years away"}. Keep services reliable${tile?.kind === "residential" ? "." : " and workers available."}`,
    };
  }
  return {
    headline: "This location meets the local growth requirements",
    detail: `Suitability is ${score} / 100, with conditions targeting ${target}. Demand, staffing and the monthly development roll also affect growth.`,
  };
}

/** Convert the tile's explainable score into ordered, concrete interventions. */
export function tileAdvice(data: DesirabilityLot, tile?: Tile): TileAdvice[] {
  if (data.growth && data.eligible) return [];
  const advice: TileAdvice[] = [];
  const add = (priority: number, action: string, reason: string) => advice.push({ priority, action, reason });
  if (data.blockers.includes("No road access")) add(1000, "Connect this lot to a road", "Development cannot begin without adjacent road access.");
  if (data.blockers.includes("No power")) add(999, "Connect this lot to a powered grid", "Development is blocked until the tile has electricity.");
  if (data.blockers.includes("Water shortage")) add(998, "Extend a supplied water network here", "Development is blocked until its water demand is served.");
  for (const component of data.components) {
    const recovered = Math.abs(component.points);
    if (component.points < 0 && component.label === "Coal power station")
      add(90 + recovered, "Replace or relocate the nearby coal station", `Moving outside its impact radius recovers ${recovered.toFixed(0)} suitability points.`);
    else if (component.points < 0 && component.label === "Industrial nuisance")
      add(80 + recovered, "Separate this lot from manufacturing", `Relocate nearby manufacturing or choose a site farther away to recover up to ${recovered.toFixed(0)} points.`);
    else if (component.points < 0 && component.label === "Local workforce")
      add(85, "Add occupied homes on this road network", "This business area cannot find enough local workers.");
    else if (component.points < 0 && component.label === "Local jobs")
      add(85, "Add staffed businesses on this road network", "Nearby employment improves residential suitability.");
    else if (component.points < 0 && component.label === "Commute")
      add(70 + recovered, "Shorten or add capacity to commuter routes", `Current journeys cost ${recovered.toFixed(0)} suitability points.`);
    else if (component.points < 0 && component.label === "Power reliability")
      add(88, "Increase reliable generation or repair this grid", "Recent power shortfalls are reducing suitability.");
    else if (component.points < 0 && component.label === "Water reliability")
      add(88, "Increase connected water production or storage", "Recent water shortfalls are reducing suitability.");
  }
  const parks = data.components.find(c => c.label === "Parks");
  if (parks?.points === 0 && parks.detail.startsWith("0 ") && !parks.detail.endsWith("capped at 0"))
    add(45, "Add a road-accessible park within two tiles", "This profile can gain suitability from nearby parks.");
  for (const service of data.components.filter(c => ["Fire station", "Police station", "School"].includes(c.label) && c.detail.startsWith("Not covered")))
    add(35, `Add ${service.label.toLowerCase()} coverage`, service.detail);
  if (tile && tile.pollution >= 20)
    add(30, "Reduce local emissions or preserve more trees", `Pollution is ${tile.pollution.toFixed(1)} / 100; trees accelerate cleanup, though pollution does not yet alter suitability.`);
  return advice.sort((a, b) => b.priority - a.priority).slice(0, 4);
}
