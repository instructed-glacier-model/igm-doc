# Aletsch: parameter calibration with Optuna

This tutorial of the Aletsch example does data assimilation by **hyperparameter tuning** (experiments `params_B_*`): rather than inverting a spatial field, it uses **Optuna** to search the few **scalar parameters** that best reproduce observations, which is faster and more rigorous than choosing them by hand.

The forward model is the realistic setup of [forward modeling, Step 3](aletsch.md#step-3-realistic-climate-and-accumulationmelt-smb) (`clim_aletsch` + `smb_accmelt` + observation tracking, pretrained emulator, 1880 to 2020). Its key unknowns are the accumulation and ablation scale factors (`weight_accumulation`, `weight_ablation`) and the basal friction (`tau_ref`).

---

## Setup

```bash
git clone https://github.com/instructed-glacier-model/igm-examples.git
cd igm-examples/aletsch
```

Input data (the observed DEMs and the surface-velocity field) ships in `data/`. The Optuna sweeper is bundled with IGM; the interactive **Optuna dashboard** is a separate web app (`pip install optuna-dashboard`).

## How the calibration works

Two custom modules turn the forward simulation into a calibration objective:

- **`track_usurf_obs`**: compares the modeled surface elevation against 7 observed DEMs (1880–2017) and writes the **mean standard deviation** across all years into `state.score` as `cost_usurf`.
- **`track_velsurf_obs`**: at the final time step (2020), computes the **RMSE between modeled and observed surface speeds** where observations exist, written as `cost_velsurf` (used in Step 2 only).

Optuna calls `igm_run` repeatedly, proposing new parameter values from the previous trials, and records every trial in an SQLite database.

---

## Step 1: Single-objective optimization

Find the `weight_accumulation` and `weight_ablation` that minimize the DEM misfit (`cost_usurf`).

| Parameter | Meaning | Search range | Sampler |
|---|---|---|---|
| `processes.smb_accmelt.weight_accumulation` | Scale factor on accumulation | 0.5 – 3.0 | TPE |
| `processes.smb_accmelt.weight_ablation` | Scale factor on melt | 0.5 – 3.0 | TPE |

The settings are in `optuna/optuna_1obj_params.yaml`: 50 trials, 4 in parallel, and the **TPE** sampler (Tree-structured Parzen Estimator), which models the objective from completed trials and samples promising regions, far more efficiently than random search.

```bash
# Single run (no optimization), to verify the setup:
igm_run +experiment=params_B_1obj

# With Optuna optimization (50 trials, 4 in parallel):
igm_run -m +experiment=params_B_1obj \
        hydra/sweeper=igm_optuna \
        hydra.sweeper.optuna_config=optuna/optuna_1obj_params.yaml
```

Results are stored under `multirun/`, and the study in `optuna_1obj.db`, to resume or inspect it at any time, e.g. interactively:

```bash
pip install optuna-dashboard          # one-off install
optuna-dashboard sqlite:///optuna_1obj.db
```

**Best parameters found:** `weight_accumulation = 1.84`, `weight_ablation = 2.01`, the values used in Steps 3–4 of the [forward-modeling tutorial](aletsch.md).

---

## Step 2: Multi-objective optimization

The same model, with **two** objectives:

- `cost_usurf`: mean STD between modeled and observed DEMs (as in Step 1)
- `cost_velsurf`: RMSE between modeled and observed surface **speeds** at 2020 (from `track_velsurf_obs`)

`optuna/optuna_2obj_params.yaml` declares both objectives, switches the sampler to **NSGA-II** (a genetic algorithm suited to Pareto-front exploration), and adds a third free parameter:

| Parameter | Meaning | Search range |
|---|---|---|
| `processes.iceflow.physics.sliding.tau_ref` | Basal shear stress (MPa) at `u_ref` = 100 m yr⁻¹ | 0.08 – 0.50 |

With `u_ref` = 100 m yr⁻¹, `tau_ref` *is* the basal shear stress at a typical Aletsch trunk speed, so fitting velocities requires tuning it alongside the SMB weights.

```bash
# Single run (no optimization):
igm_run +experiment=params_B_2obj

# With NSGA-II multi-objective optimization (200 trials, 4 in parallel):
igm_run -m +experiment=params_B_2obj \
        hydra/sweeper=igm_optuna \
        hydra.sweeper.optuna_config=optuna/optuna_2obj_params.yaml
```

The study is persisted in `optuna_2obj.db` (study `aletsch_2obj`).

### Analyze and visualize

A Pareto-front plot reads the database directly:

```bash
python tools/plot_pareto_front.py
# or with explicit arguments:
python tools/plot_pareto_front.py --storage sqlite:///optuna_2obj.db \
                                  --study   aletsch_2obj \
                                  --out     pareto_front.png --show
```

The Pareto front shows the trade-off: trials that fit the surface elevation best tend to fit the velocities less well, and vice versa, so choosing a point on it is a modeling decision. To inspect the **spatial** misfit of a trial (each writes `output.nc` + `output_ts.nc`):

```bash
# a single run saved under outputs/<timestamp>:
python tools/plot_misfit_maps.py --run outputs/<timestamp>

# a Pareto-optimal trial from the optimization:
python tools/plot_misfit_maps.py --run multirun/<date>/<time>/<trial_number>
```

---

## Next steps

To recover a spatial field instead of scalars, see the [ice-thickness inversion](aletsch_inversion.md); to scale the search to a cluster, see [Optimization with Optuna](../hydra/optuna_cluster.md).
