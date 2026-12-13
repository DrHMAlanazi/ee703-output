"""Run fixed scenarios without performing a search or applying objective constraints."""

import math
from scipy.stats import t

from engine import require, solve


def _number(value):
    return type(value) in (float, int) and math.isfinite(value)


def _settings(c, scenario, index):
    require(isinstance(scenario, dict), "Invalid scenario")
    require(set(scenario) <= {"name", "values", "duration", "warmup", "steps"},
            "Unsupported scenario setting")
    name = scenario.get("name", "")
    require(isinstance(name, str) and 0 < len(name.strip()) <= 100, "Enter a scenario name")
    changes = scenario.get("values", {})
    variables = c["variables"]
    require(isinstance(changes, dict) and changes.keys() <= variables.keys() | c["constants"].keys(),
            "Only defined constants and decision variables can be changed")
    require(not (variables.keys() & c["constants"].keys()), "Use distinct variable names")
    values = {**c["constants"], **{k: v[0] for k, v in variables.items()}, **changes}
    require(all(_number(v) for v in values.values()), "Use finite numeric scenario values")
    for k, (low, high, kind) in variables.items():
        require(_number(low) and _number(high) and low <= values[k] <= high,
                "Decision outside bounds: " + k)
        require(kind == "real" or (kind == "int" and max(abs(low), abs(high)) < 2**53
                                   and all(float(v).is_integer() for v in (low, high, values[k]))),
                "Check decision type and integer bounds: " + k)

    timing = {k: scenario.get(k, c.get(k)) for k in ("duration", "warmup", "steps")}
    if c["events"]:
        require(_number(timing["duration"]) and timing["duration"] > 0 and
                _number(timing["warmup"]) and timing["warmup"] >= 0,
                "Check measurement duration and warm-up")
    if c["matrix"]:
        require(type(timing["steps"]) is int and 1 <= timing["steps"] <= 500,
                "Check the number of Markov steps")

    # solve uses two seeds per row. Leave the baseline identical to a fixed
    # solve at the user's seed and reserve a disjoint pair for each alternative.
    settings = {**c, **timing, "constants": values, "variables": {}, "objective": "0",
                "sense": "min", "objective2": "", "constraints": [],
                "seed": (c["seed"] + 2 * index) % (2**32)}
    return name.strip(), values, timing, settings


def _difference(baseline, current, n, p, critical):
    """Welch interval for independent means, using the engine's t intervals."""
    delta = float(current[0] - baseline[0])
    if n == 1:
        return [delta, delta, delta]
    # Recover the two standard errors from the unrounded mean intervals.
    a, b = ((row[2] - row[1]) / (2 * critical) for row in (baseline, current))
    se = math.hypot(a, b)
    if not se:
        return [delta, delta, delta]
    df = (n - 1) / ((a / se)**4 + (b / se)**4)
    half = float(t.ppf(p, df)) * se
    return [delta, delta - half, delta + half]


def experiment(c):
    """Scenario 0 is the shared baseline. Differences are pointwise, not simultaneous."""
    scenarios = c.get("scenarios")
    require(isinstance(scenarios, list) and 1 <= len(scenarios) <= 6,
            "Choose between one and six scenarios")
    require(c["metrics"], "Define a performance measure")
    require(type(c["seed"]) is int and 0 <= c["seed"] < 2**32, "Invalid seed")
    stochastic = bool(c["events"] or c["matrix"] or c["random"])
    n = c["runs"] if stochastic else 1
    confidence = c["confidence"]
    require(not stochastic or (type(n) is int and 30 <= n <= 30000), "Invalid replication count")
    require(_number(confidence) and .5 < confidence < 1, "Invalid confidence")
    p = (1 + confidence) / 2
    require(p < 1, "Confidence too close to one")
    critical = float(t.ppf(p, n - 1)) if stochastic else None
    plans = [_settings(c, scenario, i) for i, scenario in enumerate(scenarios)]
    rows = []
    for name, values, timing, settings in plans:
        result = solve(settings)
        solution = result["solution"]
        intervals = solution["intervals"]
        differences = {key: (_difference(rows[0]["solution"]["intervals"][key], interval,
                                         n, p, critical) if rows else [0., 0., 0.])
                       for key, interval in intervals.items()}
        rows.append({"name": name, "values": values, **timing, "seed": result["seed"],
                     "solution": solution, "differences": differences, "runs": n,
                     **{key: result[key] for key in ("errors", "tests", "pilot", "seconds")}})
    return {"rows": rows, "confidence": confidence, "stochastic": stochastic}
