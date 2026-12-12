"""Deterministic regionwide daily weather, derived from the calendar and seed."""

import math

SEASONS = ("winter", "spring", "summer", "autumn")
CONDITIONS = ("sun", "rain", "snow")
# Monthly sunshine and snowfall percentages, January through December.
SUN  = (25, 30, 40, 48, 58, 68, 78, 72, 57, 43, 32, 25)
SNOW = (55, 38,  0,  0,  0,  0,  0,  0,  0,  0,  0, 40)
HAPPINESS = {"sun": 3, "rain": -2, "snow": -4}


def _roll(seed: int, period: int) -> int:
    n = (seed ^ ((period + 1) * 0x9E3779B9)) & 0xffffffff
    n = ((n ^ (n >> 16)) * 0x85EBCA6B) & 0xffffffff
    return n ^ (n >> 13)


def _condition(seed: int, absolute_day: int) -> str:
    month = (absolute_day // 30) % 12
    roll = _roll(seed, absolute_day // 2) % 100
    # Leave a day for the last winter front to thaw before March.
    if roll >= 100 - SNOW[month] and absolute_day % 360 != 59:
        return "snow"
    return "sun" if roll < SUN[month] else "rain"


def _wind(seed: int, days: float) -> dict:
    """Downwind bearing clockwise from north. Turn over the last day of each front."""
    period, phase = divmod(days, 3)
    start = _roll(seed ^ 0x7135, int(period)) % 360
    end   = _roll(seed ^ 0x7135, int(period) + 1) % 360
    t = max(0., phase - 2)
    bearing = (start + ((end - start + 180) % 360 - 180) * t*t*(3 - 2*t)) % 360
    angle = math.radians(bearing)
    return dict(x=round(math.sin(angle), 5), z=round(-math.cos(angle), 5),
                toward=("N", "NE", "E", "SE", "S", "SW", "W", "NW")[int((bearing + 22.5) / 45) % 8])


def weather(seed: int, month: int, clock: float) -> dict:
    season = SEASONS[((month + 1) % 12) // 3]
    day = int(clock // 1440)
    absolute_day = month * 30 + day
    # The old sky gives way to the new one throughout the day. The endpoints
    # match across midnight, so a new roll never causes a visual jump.
    phase = (clock % 1440) / 1440
    blend = phase * phase * (3 - 2 * phase)
    previous, current = _condition(seed, absolute_day - 1), _condition(seed, absolute_day)
    strengths = {kind: round((1 - blend if previous == kind else 0) +
                             (blend if current == kind else 0), 4) for kind in CONDITIONS}
    condition = max(CONDITIONS, key=lambda kind: strengths[kind])
    happiness = sum(HAPPINESS[kind] * strengths[kind] for kind in CONDITIONS)
    return {"season": season, "condition": condition, "happiness": round(happiness, 2),
            "day": day + 1, "wind": _wind(seed, absolute_day + phase), **strengths}
