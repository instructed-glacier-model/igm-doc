# Optimization with Optuna

IGM includes a Hydra sweeper plugin (`igm_optuna`) that uses [Optuna](https://optuna.org/) to optimize parameters. It supports single- and multi-objective optimization, parallel trials, GPU distribution, and persistent storage with dashboard visualization. Optuna is installed with IGM.

---

## Overview

The optimization workflow has two parts:

1. **User process** (`eval_objective.py`): computes `state.score`, a dictionary of metrics, at the end of a simulation.
2. **Optuna config** (`optuna_params.yaml`): selects the scores to optimize and defines the control parameters, target values, sampler and parallelism.

Each trial runs as a **separate subprocess** (`igm_run` with the trial's parameters), so TensorFlow starts afresh for every trial.

---

## Defining scores in user code

Create a [user process module](../modules/user_modules.md) (e.g. `user/code/processes/eval_objective.py`) that computes the metrics in `finalize()`:

```python
import tensorflow as tf

def initialize(cfg, state):
    pass

def update(cfg, state):
    pass

def finalize(cfg, state):
    ecfg = cfg.processes.eval_objective
    dx = state.dx

    volume_km3 = float(tf.reduce_sum(state.thk) * dx * dx / 1.0e9)
    max_thk = float(tf.reduce_max(state.thk))
    velsurf_mag = tf.norm(
        tf.stack([state.uvelsurf, state.vvelsurf], axis=-1), axis=-1
    )
    max_speed = float(tf.reduce_max(velsurf_mag))

    state.score = {
        "cost_volume": abs(volume_km3 - ecfg.target_volume),
        "cost_speed": abs(max_speed - ecfg.target_max_speed),
        "cost_thickness": abs(max_thk - ecfg.target_max_thk),
    }
```

The corresponding config (`user/conf/processes/eval_objective.yaml`) provides default target values:

```yaml
eval_objective:
  target_volume: 18.0      # km^3
  target_max_speed: 200.0  # m/y
  target_max_thk: 300.0    # m
```

Import this config and add `eval_objective` to the processes of the experiment file (see [Custom configurations](custom_configurations.md)). At the end of the run, IGM writes `state.score` to `_igm_score.json` in the run folder, so its values must be Python numbers (hence the `float(...)` above). A trial that crashes is marked as failed; a trial that ends without `state.score` gets an infinite cost.

---

## The `optuna_params.yaml` config file

All optimization settings live in a single YAML file (default name: `optuna_params.yaml`, in the folder `igm_run` is launched from).

### Objectives

`state.score` can hold any number of metrics; this list selects the ones to optimize:

```yaml
objectives:
  - name: cost_volume      # key in state.score dict
    direction: minimize
  - name: cost_speed       # key in state.score dict
    direction: minimize
```

Each entry needs a `name` (a key of `state.score`) and a `direction` (`minimize` or `maximize`). A single entry gives a single-objective optimization, several entries a multi-objective one; changing the active scores needs no change to the Python code.

### Control parameters

The parameters tuned by Optuna. `name` is the full Hydra override path: Optuna suggests a value within the range, passed to `igm_run` as `name=value`.

```yaml
parameters:
  - name: processes.iceflow.physics.sliding.tau_ref
    type: float
    low: 0.01
    high: 1.0
    log: true       # sample in log-space (good for parameters spanning orders of magnitude)

  - name: processes.iceflow.physics.viscosity.arrhenius
    type: float
    low: 30.0
    high: 150.0

  - name: processes.smb.simple.array.1.3    # ELA (row 1, column 3 of the SMB array)
    type: float
    low: 2500.0
    high: 3200.0
    log: false
```

Supported types:

| Type | Required fields | Optional |
|------|----------------|----------|
| `float` | `low`, `high` | `log` (default: `false`) |
| `int` | `low`, `high` | `log` (default: `false`) |
| `categorical` | `choices` (list) | - |

### Fixed overrides

Values passed to every trial as Hydra overrides, not tuned by Optuna; this keeps the controls and the targets in the same file:

```yaml
overrides:
  processes.eval_objective.target_volume: 18.0
  processes.eval_objective.target_max_speed: 200.0
```

### Trials and parallelism

```yaml
n_trials: 200       # total number of trials to run
n_jobs: 1           # number of parallel trials (default: 1 = sequential)
```

When `n_jobs > 1`, trials are launched in batches of `n_jobs` parallel subprocesses; a batch starts when the previous one has finished. For parallel trials on GPUs, see [GPU distribution](#gpu-distribution).

### Sampler

```yaml
sampler:
  method: NSGAIISampler    # Optuna sampler class name (default: TPESampler)
  population_size: 10      # other keys are passed to the sampler constructor
```

Common samplers (all from `optuna.samplers`):

| Method | Multi-obj? | Best for |
|--------|-----------|----------|
| `TPESampler` | Yes | General purpose, good default |
| `NSGAIISampler` | Yes | Multi-objective, diverse Pareto front (2-3 obj) |
| `NSGAIIISampler` | Yes | Multi-objective, 3+ objectives |
| `CmaEsSampler` | No | Continuous parameters, covariance-based (single-obj only) |
| `RandomSampler` | Yes | Baseline / exploration |
| `QMCSampler` | Yes | Quasi-Monte Carlo, uniform space coverage |

Any other sampler of `optuna.samplers` works the same way, and any keyword argument of its constructor can be added under `sampler:` (e.g. `population_size` for the NSGA samplers, `seed`, `n_startup_trials`).

### Storage and study name

```yaml
storage: sqlite:///optuna.db
study_name: my_experiment
```

- `storage`: Optuna storage URL; `sqlite:///optuna.db` is a local SQLite file. Omit it for in-memory storage.
- `study_name`: the study is created, or resumed if it already exists in `storage`.

### Trial timeout

```yaml
trial_timeout: 3600    # seconds; a longer trial is stopped and marked as failed
```

---

## Running the optimization

```bash
# Uses optuna_params.yaml by default
igm_run -m +experiment=params hydra/sweeper=igm_optuna

# Specify a custom config file
igm_run -m +experiment=params hydra/sweeper=igm_optuna \
  hydra.sweeper.optuna_config=my_other_config.yaml
```

The `-m` flag enables Hydra **multirun** mode (required for sweepers).

---

## GPU distribution

IGM turns on TensorFlow's memory growth, so each trial takes only the GPU memory it needs, and parallel trials can share a GPU as long as their memory fits on it. Two options control where the trials run:

```yaml
n_jobs: 8
gpu_ids: [0, 1]
gpu_allow_growth: true
```

- `gpu_ids`: the trials of a batch are spread over these GPUs in turn, via `CUDA_VISIBLE_DEVICES`. Here, 8 parallel trials run on 2 GPUs, 4 per GPU. Without `gpu_ids`, all trials use the GPU set by `core.hardware.visible_gpus`.
- `gpu_allow_growth`: also sets `TF_FORCE_GPU_ALLOW_GROWTH=true` for each trial.

On a CPU-only machine, only `n_jobs` is needed.

---

## Cluster deployment

Several `igm_run -m` commands, on one or several nodes, can contribute to the same study: give them the same `storage` (e.g. the same SQLite file on a shared file system) and `study_name`. Each command runs its own `n_trials` trials, and all trials land in the same database, where they can be monitored together.

??? example "Example: one optimization per GPU on several nodes (SSH + tmux)"
    ```bash
    #!/bin/bash
    for GPU in 0 1 2 3; do
      for NODE in node01 node02 node03; do
        SESSION="${NODE}_GPU${GPU}"
        ssh $NODE "tmux new-session -d -s $SESSION 'cd /path/to/experiment && CUDA_VISIBLE_DEVICES=$GPU igm_run -m +experiment=params hydra/sweeper=igm_optuna'"
        sleep 5
      done
    done
    ```

---

## Output

After a run:

- **`multirun/`**: one subfolder per trial, with the full IGM output and `_igm_score.json`
- **`optimization_results.csv`**: all trials with named objective columns and parameter values, in the folder `igm_run` was launched from
- **Console summary**: the best trials (the Pareto front with several objectives)

---

## Dashboard

To follow the optimization interactively:

```bash
pip install optuna-dashboard
optuna-dashboard sqlite:///optuna.db
```

The dashboard shows the objective values per trial, the best parameters, the parameter importance, parallel-coordinate plots and, with several objectives, the Pareto front. Alternatively, upload `optuna.db` to the [Optuna Dashboard web app](https://optuna.github.io/optuna-dashboard/).

---

## Full configuration template

```yaml
# --- Objectives (selected from state.score dict) ---
objectives:
  - name: cost_volume
    direction: minimize
  - name: cost_speed
    direction: minimize

# --- Trials and parallelism ---
n_trials: 200
n_jobs: 2
# gpu_ids: [0, 1, 2, 3]
# trial_timeout: 3600

# --- Persistent storage ---
storage: sqlite:///optuna.db
study_name: my_experiment

# --- Sampler ---
sampler:
#  method: TPESampler          # Bayesian, good default (1+ obj)
  method: NSGAIISampler        # Genetic, good Pareto diversity (2-3 obj)
#  method: NSGAIIISampler      # Genetic, for 3+ objectives
#  method: CmaEsSampler        # Covariance-based (1 obj only)
  population_size: 10          # for NSGA-II/III only

# --- Fixed overrides (target values, applied to every trial) ---
overrides:
  processes.eval_objective.target_volume: 18.0
  processes.eval_objective.target_max_speed: 200.0

# --- Control parameters (tuned by Optuna) ---
parameters:
  - name: processes.iceflow.physics.sliding.tau_ref
    type: float
    low: 0.01
    high: 1.0
    log: true

  - name: processes.iceflow.physics.viscosity.arrhenius
    type: float
    low: 30.0
    high: 150.0

  - name: processes.smb.simple.array.1.3    # ELA
    type: float
    low: 2500.0
    high: 3200.0
```
