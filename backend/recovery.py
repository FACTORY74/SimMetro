"""Fill missing save metadata without guessing missing or invalid map data."""
import math

from backend.desirability import VERSION as DESIRABILITY_VERSION
from backend.facilities import Facility
from backend.power import STEP_MINUTES
from backend.simulation import (MONTH_MINUTES, SAVE_VERSION, SIZE, START_CLOCK, TILE_COUNT,
                                KIND_BY_CODE, Tile, _BUILDINGS)


def prepare_save(data):
    warnings = []

    def missing(record, key, value, label):
        if key not in record:
            record[key] = value
            warnings.append(f"{label}: missing {key}; used a default")

    def district(state, label, seed=None, generator=None):
        if not isinstance(state, dict):
            return
        missing(state, "version", SAVE_VERSION, label)
        version = state["version"]
        if type(version) is not int or not 2 <= version <= SAVE_VERSION:
            return
        missing(state, "seed", seed if seed is not None else 0, label)
        missing(state, "tick", 0, label)
        missing(state, "money", 24000, label)
        missing(state, "speed", 0, label)
        if "clock" not in state:
            clock, accumulator = state.get("power_clock"), state.get("power_accumulator")
            value = ((clock + accumulator) % MONTH_MINUTES
                     if all(type(v) in (int, float) and math.isfinite(v) for v in (clock, accumulator))
                     else START_CLOCK)
            missing(state, "clock", value, label)
        if generator is not None:
            missing(state, "terrain_generator", generator, label)
        missing(state, "history", [], label)
        if version >= 3:
            missing(state, "conditions", [100] * TILE_COUNT, label)
        if version >= 4:
            missing(state, "variants", None, label)
        kinds, levels, variants = state.get("kinds"), state.get("levels"), state.get("variants")
        valid_columns = (isinstance(kinds, str) and len(kinds) == TILE_COUNT and
                         isinstance(levels, str) and len(levels) == TILE_COUNT and
                         (variants is None or isinstance(variants, str) and len(variants) == TILE_COUNT))
        if version >= 6 and "residents" not in state and valid_columns:
            residents = []
            for i, code in enumerate(kinds):
                kind = KIND_BY_CODE.get(code, "empty")
                level = int(levels[i]) if levels[i] in "01234" else 0
                variant = variants[i] if variants is not None else ""
                tile = Tile(i % SIZE, i // SIZE, kind=kind, level=level, variant=variant)
                residents.append(level * tile.residents_per_level if kind == "residential" else 0)
            missing(state, "residents", residents, label)
        if version >= 12 and "power_installations" not in state and valid_columns:
            pending = set()
            for i, code in enumerate(kinds):
                variant = variants[i] if variants is not None else "c"
                if code == "p" and _BUILDINGS.get(("power", variant), {}).get("installation"):
                    pending.add(i)
            roots = []
            while pending:
                root = min(pending)
                variant = variants[root] if variants is not None else "c"
                spec = _BUILDINGS[("power", variant)]["installation"]
                x, z = root % SIZE, root // SIZE
                points = {((z + dz) * SIZE + x + dx) for dz in range(spec["depth"])
                          for dx in range(spec["width"]) if x + dx < SIZE and z + dz < SIZE}
                if (len(points) != spec["width"] * spec["depth"] or not points <= pending or
                        variants is not None and any(variants[i] != variant for i in points)):
                    break
                pending.difference_update(points)
                roots.append(root)
            if not pending:
                missing(state, "power_installations", roots, label)
        if version >= 5:
            clock, accumulator = state.get("clock"), state.get("power_accumulator", 0)
            if "power_clock" not in state and all(
                    type(v) in (int, float) and math.isfinite(v) for v in (clock, accumulator)):
                missing(state, "power_clock", (clock - accumulator) % MONTH_MINUTES, label)
            if "power_accumulator" not in state:
                power_clock = state.get("power_clock")
                if all(type(v) in (int, float) and math.isfinite(v) for v in (clock, power_clock)):
                    value = (clock - power_clock) % MONTH_MINUTES
                    if value < STEP_MINUTES:
                        missing(state, "power_accumulator", value, label)
            if "battery_storage" not in state and valid_columns:
                storage = {str(i): 0 for i, code in enumerate(kinds)
                           if code == "p" and variants is not None and variants[i] == "b"}
                missing(state, "battery_storage", storage, label)
            missing(state, "power_history", [], label)
        if version >= 7:
            missing(state, "water", {}, label)
            water = state["water"]
            if isinstance(water, dict):
                missing(water, "pipes", [], f"{label} water")
                if "facilities" not in water and valid_columns:
                    pending = {i for i, code in enumerate(kinds) if code == "w"}
                    facilities = []
                    while pending:
                        root = min(pending)
                        variant = variants[root] if variants is not None else "p"
                        if variant not in ("p", "t"):
                            break
                        facility = None
                        for rotation in (0, 1):
                            candidate = Facility(len(facilities) + 1, variant, root % SIZE, root // SIZE, rotation)
                            points = {z * SIZE + x for x, z in candidate.footprint()
                                      if 0 <= x < SIZE and 0 <= z < SIZE}
                            if len(points) == len(candidate.footprint()) and points <= pending and (
                                    variants is None or all(variants[i] == variant for i in points)):
                                facility = candidate
                                break
                        if facility is None:
                            break
                        pending.difference_update(points)
                        facilities.append(facility.record())
                    if not pending:
                        missing(water, "facilities", facilities, f"{label} water (facility orientations may differ)")
                facilities = water.get("facilities")
                ids = [f["id"] for f in facilities if isinstance(f, dict) and type(f.get("id")) is int] if isinstance(facilities, list) else []
                missing(water, "next_id", max(ids, default=0) + 1, f"{label} water")
                missing(water, "grace", 24, f"{label} water")
                missing(water, "shortages", {}, f"{label} water")
                if isinstance(facilities, list):
                    for facility in facilities:
                        if isinstance(facility, dict):
                            missing(facility, "stored", 0, f"{label} water facility")
        if version >= 8:
            missing(state, "desirability", {}, label)
            desirability = state["desirability"]
            if isinstance(desirability, dict):
                missing(desirability, "version", DESIRABILITY_VERSION, f"{label} desirability")
                missing(desirability, "state", {}, f"{label} desirability")
                missing(desirability, "samples", {}, f"{label} desirability")
        if version >= 14:
            missing(state, "rezoning", [], label)
        if version >= 12:
            missing(state, "pollution", [0.] * TILE_COUNT, label)
            missing(state, "pollution_accumulator", 0., label)
        if version >= 13:
            if "trees" not in state:
                warnings.append(f"{label}: missing trees; woodland will be regenerated")
        if version >= 15:
            missing(state, "trash", [0] * TILE_COUNT, label)
        if version >= 16:
            missing(state, "waste_processed", [], label)
        if version == SAVE_VERSION:
            missing(state, "fast_seconds", 0., label)

    if not isinstance(data, dict):
        return data, warnings
    if "region_version" not in data and "cities" not in data:
        district(data, "City")
        return data, warnings
    missing(data, "region_version", 1, "Region")
    if data["region_version"] != 1:
        return data, warnings
    entries = data.get("cities")
    if not isinstance(entries, list) or not entries or any(not isinstance(e, dict) for e in entries):
        return data, warnings
    states = [e.get("state") for e in entries]
    seeds = {s["seed"] for s in states if isinstance(s, dict) and type(s.get("seed")) is int}
    if len(seeds) == 1:
        missing(data, "seed", next(iter(seeds)), "Region")
    generators = {s["terrain_generator"] for s in states
                  if isinstance(s, dict) and type(s.get("terrain_generator")) is int}
    if len(generators) <= 1:
        missing(data, "terrain_generator", next(iter(generators), 1), "Region")
    missing(data, "focus", [entries[0].get("x"), entries[0].get("z")], "Region")
    missing(data, "explored", [], "Region")
    if "terrain_base" not in data:
        origin = next((e for e in entries if e.get("x") == 0 and e.get("z") == 0), entries[0])
        state = origin.get("state")
        if isinstance(state, dict) and isinstance(state.get("heights"), list):
            missing(data, "terrain_base", state["heights"][:], "Region")
    for entry in entries:
        label = f"District ({entry.get('x')}, {entry.get('z')})"
        district(entry.get("state"), label, data.get("seed"), data.get("terrain_generator"))
    return data, warnings
