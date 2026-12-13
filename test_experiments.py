"""Run with python test_experiments.py alongside cases.json."""

from copy import deepcopy
from pathlib import Path
import json
from math import isclose
from numpy.random import default_rng
from scipy.stats import norm, ttest_ind
from experiments import experiment


def check():
    cases = json.loads(Path(__file__).with_name("cases.json").read_text(encoding="utf8"))
    settings = [
        ({"k": 1}, {"k": 2}),
        ({"panels": 1}, {"panels": 2, "load": 360}),
        ({"capacity": 1}, {"capacity": 4}),
        ({}, {}),
        ({"x": 50, "y": 50}, {"x": 60, "y": 40}),
        ({}, {}),
    ]
    for i, (a, b) in enumerate(settings, start=1):
        alternate = {"name": "Alternative", "values": b}
        if i == 4:
            alternate["steps"] = 1
        if i == 6:
            alternate.update(warmup=4, duration=48)
        c = {**cases[i], "scenarios": [{"name": "Baseline", "values": a}, alternate],
             "objective": "unused", "objective2": "unused", "constraints": ["unused"]}
        original = deepcopy(c)
        out = experiment(c)
        assert c == original
        assert len(json.dumps(out, allow_nan=False, default=lambda v: v.item())) < 5000000
        baseline, changed = out["rows"]
        assert out["stochastic"] == (i != 5)
        assert changed["values"] == {**c["constants"], **b}
        if i != 5:
            assert baseline["seed"] == c["seed"] + 1 and changed["seed"] == c["seed"] + 3
        for name in c["metrics"]:
            assert baseline["differences"][name] == [0., 0., 0.]
            diff, lo, hi = changed["differences"][name]
            assert lo <= diff <= hi
            assert isclose(diff, changed["solution"]["metrics"][name] -
                           baseline["solution"]["metrics"][name])
        sol = changed["solution"]
        if i == 1:
            assert isclose(sol["exact"]["window"]["metrics"]["availability"], .8107966436)
            assert changed["differences"]["availability"][1] > 0
            assert sol["trace"] and changed["pilot"]
        if i == 2:
            assert experiment(c)["rows"][1]["solution"] == sol
        if i == 4:
            assert len(sol["trace"]) == 1
            assert isclose(sol["exact"]["window"]["metrics"]["uptime"], .9)
        if i == 5:
            assert changed["differences"]["cost"] == [-700., -700., -700.]
        if i == 6:
            assert sol["trace"][-1]["time"] == 52
    normal = {**cases[0], "random": {"noise": ["normal", 0, 1]},
              "constants": {"scale": 1}, "metrics": {"value": "scale*noise"},
              "scenarios": [{"name": "A"}, {"name": "B", "values": {"scale": 3}}]}
    a, b = experiment(normal)["rows"]
    # Compare with an independent Welch calculation on reconstructed raw replicates.
    x, y = [scale * norm.ppf(default_rng(row["seed"]).random(normal["runs"]))
            for scale, row in ((1, a), (3, b))]
    delta, low, high = b["differences"]["value"]
    ci = ttest_ind(y, x, equal_var=False).confidence_interval()
    assert isclose(delta, y.mean()-x.mean())
    assert isclose(low, ci.low) and isclose(high, ci.high)
    bad = [[], [{}], [{"name": "A"}]*7, [{"name":"A", "values":{"unknown": 5}}]]
    bad.extend([{"name": "A", "values": {"k": v}}] for v in (0, 4, 1.5, float("inf"), "x"))
    for invalid in bad:
        try:
            experiment({**cases[1], "scenarios": invalid})
        except ValueError:
            continue
        raise AssertionError("Bad scenario accepted")
    print("PASS: fixed scenarios, six examples, independent Welch intervals and input checks")


if __name__ == "__main__":
    check()
