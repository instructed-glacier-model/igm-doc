# Aletsch: forward modeling

The Great Aletsch Glacier (Swiss Alps), the largest glacier in the Alps, is one of the best-observed glaciers in the world, with DEMs, velocity fields and meteorological records spanning more than a century: an ideal testbed for learning IGM.

This tutorial covers **forward modeling**, in **five steps** of increasing realism: from a simple ELA-based mass balance to a realistic climate/SMB pipeline with particle tracking. Steps 1–4 use the fast **pretrained emulator**; Step 5 repeats Step 1 with the **network trained online** to contrast the two.

!!! info "This is one part of a larger example"
    The same Aletsch example also includes four strategies for **data assimilation** (parameter tuning and inversion), listed in [Beyond forward modeling](#beyond-forward-modeling).

---

## Setup

Clone the examples repository and move into the Aletsch folder:

```bash
git clone https://github.com/instructed-glacier-model/igm-examples.git
cd igm-examples/aletsch
```

All input data ships with the repository in `data/` (geometry, surface velocities, climate records, historical DEMs). Every configuration lives in `experiment/` and is run with `igm_run +experiment=<name>`:

```
aletsch/
  data/                # input data (input.nc, climate records, observed DEMs, …)
  experiment/          # one params_<part>_*.yaml per step (+ common/ fragments)
  optuna/              # Optuna sweeper settings (parameter calibration)
  user/                # custom process modules
    code/processes/    # Python source files
    conf/processes/    # Hydra config stubs
  tools/               # post-processing scripts
```

!!! tip
    Prefix any command with `TF_CPP_MIN_LOG_LEVEL=3` to silence verbose TensorFlow logging.

---

## Step 1: Simple ELA-based SMB

The simplest setup: Aletsch over 1900–2000 with the built-in `smb` module (method `simple`) and a time-varying equilibrium-line altitude (ELA); no climate data is needed.

### How it works

`method: simple` computes the SMB as a piecewise-linear function of the surface elevation, described by:

- **`ela`**: elevation at which SMB = 0
- **`gradabl`**: ablation gradient below the ELA (m yr⁻¹ per m of elevation)
- **`gradacc`**: accumulation gradient above the ELA (m yr⁻¹ per m of elevation)
- **`accmax`**: cap on accumulation (m yr⁻¹)

The SMB is in meters of ice equivalent. The values are given at key years, and IGM interpolates linearly in between. Steps 1–4 load the pretrained emulator through the `common: iceflow_offline` fragment, which needs no knowledge of IGM's iceflow machinery (see [Step 5](#step-5-pretrained-emulator-vs-network-trained-online) for how the two differ).

### Configuration

```yaml title="experiment/params_A_step1.yaml"
# @package _global_

defaults:
  - common: iceflow_offline   # pretrained emulator (no tuning needed)
  - override /inputs:
    - local
  - override /processes:
    - smb
    - iceflow
    - time
    - thk
  - override /outputs:
    - local
    - live_dashboard          # live view of the model state during the run

inputs:
  local:
    filename: input.nc

processes:
  smb:
    method: simple
    simple:
      array:
        - ["time", "gradabl", "gradacc", "ela", "accmax"]
        - [1900, 0.009, 0.005, 2800, 2.0]
        - [2000, 0.009, 0.005, 2900, 2.0]
        - [2100, 0.009, 0.005, 3300, 2.0]
  time:
    start: 1900.0
    end: 2000.0
    save: 10.0
  iceflow:
    physics:
      sliding:
        tau_ref: 0.325   # basal shear stress (MPa) required ...
        u_ref: 100.0     # ... to reach this basal sliding speed (m/yr)
```

Over the run, the ELA rises from 2800 m (1900) to 2900 m (2000), thinning the glacier as the climate warms; the 2100 row only matters if you extend `time.end`. The friction `tau_ref` = 0.325 MPa lies just above the range the pretrained emulator was trained on (0.04–0.3 MPa, see its [validity envelope](../emulators/pretrained_emulator.md#validity-envelope)). The process order matters: `thk` comes last, as it updates the thickness from the SMB of `smb`, the velocity of `iceflow` and the time step of `time`.

### Run

```bash
igm_run +experiment=params_A_step1
```

The run takes a few seconds to a minute, depending on the hardware, and the dashboard shows the ice thickness and speed live. The output is in `outputs/<date>/<time>/output.nc`:

```bash
ncview outputs/*/*/output.nc
```

---

## Step 2: Custom user-defined SMB module

This step replaces `smb` with a **custom user module** (`mysmb`) that computes the SMB from a sinusoidal ELA signal. The physics are simple; the point is the workflow: how to write, register and plug in your own process module.

Custom modules live in `user/code/processes/`; a Hydra config stub in `user/conf/processes/`, registered in the `defaults` list, makes the module visible to IGM, which then uses it like any built-in:

```yaml title="experiment/params_A_step2.yaml (excerpt)"
defaults:
  - common: iceflow_offline
  - /user/conf/processes@processes: mysmb   # register the custom module
  - override /processes:
    - mysmb        # replaces smb
    - iceflow
    - time
    - thk
```

`user/code/processes/mysmb.py` is a minimal but complete example of the IGM module interface (`initialize`, `update`, `finalize`). This run extends to 2300 to show the full sinusoidal advance–retreat cycle.

```bash
igm_run +experiment=params_A_step2
```

See [User modules](../modules/user_modules.md) for a full guide to writing your own modules.

---

## Step 3: Realistic climate and accumulation/melt SMB

Step 3 replaces the toy mass-balance models of Steps 1–2 with a realistic pipeline driven by meteorological data (1880–2020), through three custom modules:

- **`clim_aletsch`**: loads the daily temperature and precipitation record for the Aletsch region.
- **`smb_accmelt`**: a temperature-index model converting temperature and precipitation into accumulation and melt.
- **`track_usurf_obs`**: compares the modeled surface elevation against 7 observed DEMs (1880, 1926, 1957, 1980, 1999, 2009, 2017) and writes the misfit into `state.score`.

```yaml title="experiment/params_A_step3.yaml (excerpt)"
processes:
  smb_accmelt:
    weight_accumulation: 1.84   # calibrated scale factor on accumulation
    weight_ablation: 2.01       # calibrated scale factor on melt
  time:
    start: 1880.0
    end: 2020.0
    save: 1.0                   # annual snapshots
```

```bash
igm_run +experiment=params_A_step3
```

The daily climate/SMB time step makes this run a few times more expensive. During the run, IGM reports the mismatch against the observed DEMs; the [parameter calibration](aletsch_da.md) minimizes its standard deviation, and the weights used here (1.84 and 2.01) are its result.

---

## Step 4: With particle tracking

Step 3 plus the `particles` module, to visualize ice-flow paths, and `rockflow`, which moves the particles down the ice-free slopes onto the glacier. A user-defined seeding highlights the two debris-producing regions that build the two legendary moraines of the Aletsch Glacier.

```yaml title="experiment/params_A_step4.yaml (excerpt)"
defaults:
  - override /processes:
    - track_usurf_obs
    - clim_aletsch
    - smb_accmelt
    - iceflow
    - time
    - thk
    - rockflow    # required for particle tracking
    - particles   # particle tracking
processes:
  particles:
    seeding:
      method: "user"   # custom seeding map (user/code/processes/particles)
      frequency: 500
      density: 1
    tracking:
      method: simple
```

```bash
igm_run +experiment=params_A_step4
```

The `plot2d` output shows the particles live (`outputs.plot2d.live=false` writes one PNG per saved step instead). Particle tracking makes this the most expensive step: it can take more than 10 minutes on a GPU.

---

## Step 5: Pretrained emulator vs network trained online

Step 1 (the same simple-ELA run, 1900–2000) **except for the iceflow component**: it loads `common: iceflow_online` (the network trained online) instead of `iceflow_offline`; compare the two runs. The two differ in what the neural network does:

- **Pretrained emulator** (Steps 1–4, `iceflow_offline`): a network pretrained beforehand and used **frozen**, with no training during the run: it *emulates* the ice-flow physics. Easiest and fastest for "standard" mountain glaciers, but trustworthy only within its [validity envelope](../emulators/pretrained_emulator.md#validity-envelope) (land-terminating glaciers, 50–250 m resolution, 2-layer MOLHO vertical basis).
- **Network trained online** (this step, `iceflow_online`; also offered for the inversions `params_C_online` and `params_E_online`): a fresh network trained from scratch at initialization and **retrained on the fly** every few steps to minimize the ice-flow energy: it *solves* the physics for the current state, adapting to the evolving geometry and to whatever sliding/rheology you set. The most generic option (ice sheets, marine-terminating ice, surging glaciers, …), at the cost of extra numerical parameters to tune and slower runs.

```bash
igm_run +experiment=params_A_step5
```

To check that the retraining converges, add `processes.iceflow.display.print_cost=True` to the command line: the printed ice-flow energy should decrease and level off at each retraining.

---

## Inspecting outputs

All steps write results to `outputs/<date>/<time>/` (or to the folder given by `hydra.run.dir=`):

| File | Contents |
|---|---|
| `output.nc` | Time series of all saved fields (`thk`, `usurf`, `velsurf_mag`, …) |
| `output_ts.nc` | Ice volume (`vol`, km³) and glaciated area (`area`, km²) at every save |
| `.hydra/config.yaml` | Complete merged configuration for this run |
| `.hydra/overrides.yaml` | Any command-line overrides applied |

Quick exploration in Python:

```python
import xarray as xr
ds = xr.open_dataset("outputs/.../output.nc")
print(ds)                                    # list all variables
ds["thk"].isel(time=-1).plot()               # ice thickness at end

ts = xr.open_dataset("outputs/.../output_ts.nc")
ts["area"].plot()                            # glaciated area over time
```

For Step 3, compare the modeled surface against the observed DEMs in `data/past_surf.nc`.

---

## Beyond forward modeling

The same example continues with four alternative strategies for **data assimilation**, which constrains model parameters or state from observations:

| Experiments | Strategy | IGM module / tool | What it does |
|------|----------|-------------------|--------------|
| `params_B_*` | Hyperparameter tuning | Optuna sweeper | Searches scalar parameters (SMB weights, friction) that best reproduce observed DEMs and velocities. → [Parameter calibration](aletsch_da.md) |
| `params_C_*` | Control optimization | `data_assimilation` | Inverts the ice thickness from surface velocities. → [Ice-thickness inversion](aletsch_inversion.md) |
| `params_D_*` | Control optimization | `field_inversion` | Inverts the ice thickness from surface velocities; newer, set to replace `data_assimilation` in the long term. |
| `params_E_*` | Time relaxation | `time_relaxation` | Nudges several fields jointly inside a transient forward run until model and observations are mutually consistent. |

Parameter calibration and the `data_assimilation` inversion have dedicated tutorials here; the other two are documented in the [`igm-examples` repository](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch).
