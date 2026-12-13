# EE703 · Engineering decision lab

**Hamed Mohammed Alanazi** · King Abdulaziz University · Advanced Modeling, Simulation and Optimization

[Open the Arabic web application](https://ee703-output.drhmalanazi.com/)

The lab answers questions such as “How many technicians will keep a fleet above 80% availability?” A single model describes the system, its events, the performance measures and the decisions to compare. The solver can optimize one objective subject to a mandatory second performance target.

## Reproduce the main result

Select the ECG fleet example. Keep three initially working devices, an eight-hour mean operating life and a two-hour mean repair time. Minimize the technician count over the integers 1 through 3, subject to mean availability of at least 0.80. Measure 24 hours with zero warm-up.

| Technicians | Mean availability over the first 24 hours | Steady-state availability |
| ---: | ---: | ---: |
| 1 | 76.1543% | 73.2394% |
| 2 | 81.0797% | 79.6813% |
| 3 | 81.3333% | 80.0000% |

Two technicians meet the first-day target. Three are needed at steady state. Starting with every device operational raises first-day availability. The table uses the analytical Markov reward calculation. The independent simulation estimate can differ.

Try changing only the first-day threshold to 0.75, 0.812 or 0.99. The expected outcomes are one technician, three technicians and no feasible staffing level, respectively. All cases use synthetic teaching inputs.

## Four stages

1. **Model.** Define boundaries, units, constants and output equations. Add probability distributions or a discrete-time transition matrix when appropriate.
2. **Simulate.** For event models, specify initial states, clock laws, enabling conditions and simultaneous updates. Inspect a trace and choose a measurement horizon, warm-up and replication count. Algebraic models can skip events.
3. **Optimize.** Set the decision names, integer or real domains, bounds and objective direction. The optional second target acts as a hard lower or upper bound. Enter constraints as nonnegative residuals or individual comparisons using `>=`, `<=` or `==`.
4. **Review.** Check feasibility, compare alternatives and inspect confidence intervals, convergence, cost and applicable analytical benchmarks. Save the model to repeat the experiment.

The solver reevaluates the model for each candidate. For stochastic runs it reuses a seed across candidates, then changes the seed to check the selected decision. Where the engine computes an analytical mean for the measurement window, that mean determines the score.

## Run locally

From the repository root, use Docker with Linux containers. These commands publish the application on the local machine only.

```sh
docker build -t ee703-output .
docker run --rm ee703-output python verify.py
docker run --rm -p 127.0.0.1:8080:8080 ee703-output
```

Open [the local lab](http://127.0.0.1:8080/). The [health endpoint](http://127.0.0.1:8080/health) returns `{"ok":true}`. The supplied Compose file targets the hosted reverse proxy. It expects an existing external Docker network named `drhmalanazi_web` and publishes no host port. The proxy connects to `ee703-output:8080` on that network.

For calculations without a browser, use a Python 3.13 virtual environment with the same package versions as the container.

```sh
python -m pip install numpy==2.3.5 scipy==1.16.3
python verify.py
```

The HTTP worker uses Linux resource limits. On Windows, use Docker for the web server. The numerical engine can run separately.

## Inspect a case in Python

```python
import json
from pathlib import Path
from engine import solve

cases = json.loads(Path("cases.json").read_text(encoding="utf-8"))
model = cases[1]
for threshold in (0.75, 0.80, 0.812, 0.99):
    result = solve({**model, "threshold": threshold})
    decision = result["solution"]["x"] if result["feasible"] else "infeasible"
    print(threshold, decision)
```

The first entry is a blank model. The six examples cover ECG maintenance, solar power margin, router capacity, Markov state transitions, electrical load dispatch and maintenance with Weibull and fixed clocks. The HTTP endpoint `POST /solve` accepts one model object as JSON. Check for an `error` field before reading the result. Set `_preview` to `true` to inspect an event trace at the lower decision bounds.

## Course coverage and interpretation

| Weeks | Evidence in the lab |
| --- | --- |
| 1–4 | Governing equations, sampling diagnostics, Monte Carlo convergence and analytical transition probabilities |
| 5–6, 8 | Event traces, competing clocks, warm-up and run-length comparisons, replication planning and confidence intervals |
| 9–11 | Feasibility, bounded enumeration, linear and nonlinear optimization, simulation-based ranking and independent checks |
| 12 | Integrated decision and supporting evidence across several engineering domains |
| 7, 13 | Assessment weeks. The model and outputs support the student's own calculation, argument and critical interpretation. |

The model author is responsible for the physical laws, consistent units and assumptions. An event model and a discrete-time transition matrix are separate representations. Confidence intervals describe individual estimated means. A constraint on an estimated mean does not guarantee compliance on every run. A search that fails to find a feasible candidate cannot establish infeasibility unless the method has ruled out the full domain. Inspect the solution status before using any diagnostic candidate.

The web service accepts one calculation at a time and limits worker resources. For long experiments, use the Python interface and retain the model, seed and dependency versions.

## Typography

The Arabic interface bundles three weights of IBM Plex Sans Arabic. See [FONT-LICENSE.txt](FONT-LICENSE.txt) for the SIL Open Font License.
