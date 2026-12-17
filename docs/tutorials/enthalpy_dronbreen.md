# Drønbreen: polythermal glacier and the enthalpy module

Many glaciers outside the tropics are **polythermal**: part of the ice is *cold*, below its pressure-melting point and effectively free of liquid water, and part is *temperate*, at the melting point and carrying water between the grains. Temperate ice is softer, deforms faster and lets water reach the bed, so the position of the boundary between the two shapes how the glacier flows.

This tutorial models that boundary, the **cold–temperate transition surface (CTS)**, on Drønbreen, a Scandinavian-type polythermal glacier in Nordenskiöld Land, Svalbard, and calibrates it against ten ground-penetrating radar (GPR) lines that mapped the real CTS in March 2022 [@Mannerfelt2025]. It is the reference example for IGM's [`enthalpy`](../modules/processes/enthalpy.md) module, and also exercises [`subglacial_hydrology`](../modules/processes/subglacial_hydrology.md) in `till_storage` mode.

!!! info "Why an enthalpy formulation"
    Tracking temperature alone cannot describe temperate ice, whose temperature is pinned at the melting point however much heat is added: the extra energy goes into water content instead. Enthalpy carries both in one variable: the ice is temperate wherever `E >= E_pmp`, and the CTS is the level where the two meet. IGM follows the enthalpy formulation developed for PISM [@Aschwanden2012].

---

## Setup

Clone the examples repository and move into the Drønbreen folder:

```bash
git clone https://github.com/instructed-glacier-model/igm-examples.git
cd igm-examples/enthalpy-dronbreen
```

All data ships with the repository: nothing is downloaded. The folder layout is:

```
enthalpy-dronbreen/
  data/                # input_dronbreen.nc + cts_gpr/ (the radar observations)
  experiment/          # one params_stepN_*.yaml per step (+ common/ fragment)
  optuna/              # sweeper configuration for Step 2
  tools/               # post-processing scripts, and the shared CTS diagnostic
  user/                # custom process modules
    code/processes/    # Python source files
    conf/processes/    # Hydra config stubs
```

The calibration and plotting scripts need nothing beyond the dependencies of IGM.

!!! tip
    Prefix any command with `TF_CPP_MIN_LOG_LEVEL=3` to silence verbose TensorFlow logging. Results are written to a timestamped subfolder under `outputs/` (or to the directory passed via `hydra.run.dir=`).

---

## Step 1: Thermal spin-up on a fixed geometry

Drønbreen runs from 1900 to 2022 under a constant climate derived from the CARRA reanalysis, letting its thermal state come into equilibrium with it.

### How it works

Four processes form a loop, in this order:

1. **`clim_carra_ela`** (custom) turns the two 2-D air-temperature fields in the input file into the monthly series the enthalpy surface boundary condition expects.
2. **`iceflow`** solves for the velocity field, which supplies the strain heating inside the ice and the frictional heating at the bed.
3. **`enthalpy`** advects and diffuses that heat, producing `E`, `E_pmp`, the temperature `T` and the water content `omega`.
4. **`arrhenius`** converts the new temperature into a flow-rate factor, which softens the ice and feeds back into the next ice-flow solve.

`subglacial_hydrology` closes the loop at the bed: in `till_storage` mode it stores the basal melt water in the till, which tells `enthalpy` whether the bed is wet (held at the melting point) or dry. It also derives an effective pressure, which the Weertman sliding law of this example does not use. It reads the basal melt rate computed by `enthalpy` at the previous step, and `enthalpy` in turn needs its till water `h_water_till`: keep `subglacial_hydrology` in the list whenever `enthalpy` runs.

There is deliberately **no `thk` process**: the geometry is fixed, and only the thermal state evolves. The observations to reproduce are a thermal structure, not a geometry, and this keeps the run cheap.

!!! tip "How long does a thermal spin-up need to be?"
    Long enough to forget its initial condition, and no longer. For this glacier the modeled CTS settles within about **70 years** of the start, so 1900–2022 is comfortable; starting in 1600 instead costs four times the compute and moves the misfit by under 2%. Measure it for your own setup rather than assuming centuries are required: save at a short interval, plot a bulk diagnostic such as the mean temperate-layer thickness against time, and read off where it flattens.

!!! note "The two vertical grids are independent"
    `iceflow` uses `Nz: 2` because the MOLHO basis represents the vertical velocity profile analytically: two degrees of freedom per column are enough. `enthalpy` uses `Nz: 30`, packed towards the bed by `vert_spacing: 4.0`, because the CTS is a sharp feature in the lower part of the column. Mixing the two up is the classic mistake here; the example keeps them separate, also in the saved NetCDF (see [Inspecting outputs](#inspecting-outputs)).

### The refreezing proxy

On a Scandinavian-type polythermal glacier, most temperate ice does not form at the bed but in the accumulation area, where summer meltwater percolates into the firn and refreezes, releasing latent heat that warms the ice to the melting point before it is buried and carried downglacier.

IGM does not model firn refreezing explicitly, so this example uses a deliberate proxy: **above the equilibrium line, the air temperature driving the surface boundary condition is replaced by a constant**.

```yaml title="experiment/params_step1_spinup.yaml (excerpt)"
processes:
  clim_carra_ela:
    ela: 666.0         # m a.s.l.
    T_ela: 0.42        # °C imposed above the ELA -- the refreezing proxy
```

This is a parameterization, not physics: read `T_ela` as "the surface forcing that reproduces the observed thermal structure", not as a measured temperature. That is why Step 2 calibrates it, and the value above comes from that calibration. The enthalpy module caps the surface temperature at 0 °C, so any `T_ela` ≥ 0 °C gives exactly the same run as 0.42: the surface above the ELA is held at the melting point, and only a negative `T_ela` makes it cold.

### Configuration

```yaml title="experiment/params_step1_spinup.yaml (excerpt)"
defaults:
  - common: iceflow_molho                                     # shared ice-flow setup
  - /user/conf/processes@processes.clim_carra_ela: clim_carra_ela
  - override /inputs:
    - local
  - override /processes:
    - clim_carra_ela          # surface air temperature -> enthalpy boundary condition
    - iceflow                 # velocities -> strain and friction heating
    - enthalpy                # the thermal state: E, E_pmp, T, omega
    - arrhenius               # temperature-dependent flow factor -> back into iceflow
    - subglacial_hydrology    # till water storage -> effective pressure
    - time
  - override /outputs:
    - local

processes:
  enthalpy:
    numerics:
      Nz: 30                        # fine thermal grid...
      vert_spacing: 4.0             # ...packed towards the bed, where the CTS sits
    thermal:
      basal_heat_flux_ref: 0.044    # W m^-2, calibrated in Step 2

  subglacial_hydrology:
    mode: till_storage              # Tulaczyk till hydrology

  time:
    start: 1900.0
    end: 2022.0
    save: 20.0
```

### Run

```bash
igm_run +experiment=params_step1_spinup
```

Roughly two minutes on a GPU. The reported ice volume stays constant, as expected on a fixed geometry. Then compare the modeled thermal structure with the radar:

```bash
python tools/plot_cts_sections.py --run outputs/<date>/<time>
```

The figures are written to `outputs/<date>/<time>/plots/`. Each is a vertical section along one GPR line: modeled temperate ice in red, modeled cold ice in blue, and the radar-observed CTS as a dashed black line. The modeled CTS *is* the boundary between the two fills, so where the dashed line runs through blue, the model made too little temperate ice; where it runs through red, too much.

<figure class="doc-figure doc-figure--narrow">
<img src="../../assets/dronbreen_cts_section.png" alt="Modeled thermal structure along a GPR line, with the observed CTS overlaid">
<figcaption>Modeled thermal structure along a GPR line: temperate ice in red, cold ice in blue, and the CTS observed by the radar as a dashed black line.</figcaption>
</figure>

This is the polythermal structure the example reproduces: cold ice fills the deep central trough, where the ice is thick and the surface low, while temperate ice occupies both flanks, thinner and closer to the accumulation area. The radar sees the transition climbing the right-hand flank, and the model puts it in much the same place.

Without `--line` or `--all`, the script picks a radar line that crosses a transition and fits about as well as the survey median (`--line T3` picks another one). Several of the ten lines cross almost entirely cold, or entirely temperate, ice and come out as one flat color: informative about the glacier, but not about the CTS.

### The whole survey

`--all` plots every transect, which is worth doing once:

```bash
python tools/plot_cts_sections.py --run outputs/<date>/<time> --all
```

Transects are labeled `T1`–`T10` in order of how much temperate ice the radar found (`T1` is the most temperate line). The labels come from the observations alone, so they do not change with the model.

Across the ten lines the model reproduces about **89% of the observed temperate ice** in total, but this aggregate hides real differences: `T5` and `T7` come out essentially cold where the radar sees a clear temperate layer, while `T6` carries nearly twice the observed amount. A single misfit number conceals such compensating errors, so look line by line before trusting the headline score.

---

## Step 2: Calibrating the thermal forcing against the radar

Step 1 prescribes the two heat sources that set the thermal structure, and neither is well known: the latent heat the accumulation area delivers from above (`T_ela`, applied above `ela`), and the geothermal heat arriving from below (`basal_heat_flux_ref`). Step 2 lets the observations decide.

### How the misfit reaches Optuna

The custom `track_cts_err` process module loads the GPR profiles when the run starts and, in its `finalize` hook, extracts the modeled CTS at every radar point by interpolating `E - E_pmp` to its zero crossing. Columns with no sign change are not discarded but resolved: an entirely cold column has its CTS at the bed, an entirely temperate one at the surface. Dropping them would make the misfit blind in one direction: a model that froze the whole glacier solid would contribute no points and so incur no penalty. The module writes the mean per-profile RMSE into `state.score`:

```python
state.score["cost_cts"] = cost
```

`igm_run` serializes `state.score` at the end of every run, and the IGM Optuna sweeper reads it back, so the objective name in the sweeper configuration must match the key:

```yaml title="optuna/optuna_cts.yaml (excerpt)"
objectives:
  - name: cost_cts
    direction: minimize

n_trials: 40
n_jobs: 3                     # three concurrent runs saturate a single mid-range GPU
storage: sqlite:///optuna_cts.db
study_name: dronbreen_cts

sampler:
  method: TPESampler

parameters:
  - name: processes.clim_carra_ela.T_ela
    type: float
    low: -0.5
    high: 2.0
  - name: processes.clim_carra_ela.ela
    type: float
    low: 650.0
    high: 720.0
  - name: processes.enthalpy.thermal.basal_heat_flux_ref
    type: float
    low: 0.030        # W m^-2, brackets the Svalbard estimates
    high: 0.080
```

!!! note "Choosing what to calibrate"
    The length of the spin-up is deliberately *not* a search parameter: the thermal state equilibrates within ~70 years and every trial starts in 1900, so the start date cannot affect the cost, and searching over it would burn a third of the sweep on a dimension the data cannot constrain. Before adding a parameter, ask whether the observations can see it at all; `tools/plot_optuna.py` shows an uninformative parameter as a flat cloud of cost against its value.

### How to tell whether a misfit is any good

A misfit in meters means nothing on its own: compare it with what a model that knows nothing would score. Here, 60% of the radar points have no temperate ice at all: there `temperate_elevation` equals the bed elevation, so the "observation" is really *there is no CTS here*, not a measured surface. If those points dominated, a trivially cold glacier would score well and the calibration would measure nothing.

Two null models, the same diagnostic on a glacier forced entirely cold (CTS pinned to the bed) and entirely temperate (CTS at the surface), answer the question:

| | `cost_cts` |
|---|---|
| All cold (CTS pinned to the bed) | 37.4 m |
| All temperate | 89.9 m |
| Calibrated model | ≈19 m |

The numbers are for this setup; what matters is the *ratio*. Roughly halving the error of the best null shows that the objective carries real information, whereas a calibrated run near 37 m would be no better than a glacier frozen throughout.

Split by error mode, the misfit averages about 27 m where temperate ice is observed against 14 m where the ice is observed cold: the headline figure flatters the model on what matters most, the position of the CTS where one exists. Quoting a null baseline alongside any calibrated misfit is a cheap habit that catches objectives that only look meaningful.

### Run

First check that a single trial produces a cost:

```bash
igm_run +experiment=params_step2_optuna
cat outputs/<date>/<time>/_igm_score.json     # {"cost_cts": ...}
```

Then launch the sweep:

```bash
igm_run -m \
    +experiment=params_step2_optuna \
    hydra/sweeper=igm_optuna \
    hydra.sweeper.optuna_config=optuna/optuna_cts.yaml
```

Each trial is a full Step 1 run of a couple of minutes; with three in parallel, a forty-trial sweep takes roughly half an hour on a single GPU. Trials land in `multirun/optuna_cts/<trial>/`, and the study persists in `optuna_cts.db`, so re-running the same command extends the sweep.

!!! note "Changing the trial count"
    `n_trials` and `n_jobs` have to be edited in `optuna/optuna_cts.yaml`. They cannot be overridden from the command line, because Hydra treats `optuna_config` as a path to a file rather than as a config group: `hydra.sweeper.optuna_config.n_trials=10` fails with a merge error.

### Inspecting the result

```bash
python tools/plot_optuna.py --storage sqlite:///optuna_cts.db --study dronbreen_cts
python tools/plot_cts_sections.py --best-of sqlite:///optuna_cts.db
```

`plot_optuna.py` prints the best parameters and draws the cost against each of them. A flat cloud means the observations do not constrain that parameter; an optimum against a bound means the bound should be widened in `optuna/optuna_cts.yaml`. `plot_cts_sections.py --best-of` plots the section of the lowest-cost trial, without hunting for its trial number.

The values shipped in `params_step1_spinup.yaml` come from a 64-trial sweep, which brought the misfit to **18.8 m**, with an equilibrium line near 666 m: Step 1 reproduces its best trial.

An interactive alternative is the Optuna dashboard, a separate web app (`pip install optuna-dashboard`):

```bash
optuna-dashboard sqlite:///optuna_cts.db
```

---

## Inspecting outputs

Each run writes `output.nc` in its Hydra directory, next to the complete merged configuration (`.hydra/config.yaml`). Its main fields:

| Field | Contents |
|---|---|
| `E` | Ice enthalpy (J kg⁻¹), on the 30-layer thermal grid |
| `E_pmp` | Enthalpy at the pressure-melting point, the temperate threshold |
| `T` | Ice temperature (K) |
| `omega` | Water content fraction in temperate ice |
| `thk`, `usurf`, `topg` | Geometry (constant here) |

The thermal fields carry their own vertical dimension, named after the number of layers (`z30` for `Nz: 30`) so that it cannot collide with the ice-flow one:

```python
import xarray as xr
ds = xr.open_dataset("outputs/.../output.nc")

temperate = ds["E"] >= ds["E_pmp"]          # boolean, (time, z30, y, x)
temperate.isel(time=-1, z30=0).plot()       # where the bed is temperate, at the end
temperate.sum(("z30", "y", "x")).plot()     # temperate layer count over time
```

The layers are **not** evenly spaced (`vert_spacing: 4.0` packs them towards the bed), so the fraction of temperate *layers* is not the fraction of temperate *thickness*. To convert a column into a CTS elevation, use `cts_elevation` from `tools/cts.py`, which accounts for the stretched grid.

The temperate extent across the saved time slices is the clearest check that the spin-up has reached equilibrium: if it is still growing at the final year, the run was too short.

---

## Next steps

- **The module reference**: [`enthalpy`](../modules/processes/enthalpy.md) and [`subglacial_hydrology`](../modules/processes/subglacial_hydrology.md)
- **Calibration on a different problem**, mass-balance parameters against historical DEMs: [Aletsch: parameter calibration](aletsch_da.md)
- **Standard forward modeling**, with an evolving geometry: [Aletsch: forward modeling](aletsch.md)

## Data and citation

The radar observations are those of Mannerfelt et al. (2025), trimmed in the example repository to the columns used here; please cite the original dataset if you use them. The surface DEM is from the Norwegian Polar Institute, the bed is reconstructed by kriging of GPR measurements, and the climate fields are CARRA 1990–2024 means.

The physics uses the enthalpy formulation and the till hydrology of PISM [@Aschwanden2012; @Bueler2015], with a geothermal flux estimated for Svalbard [@Schaefer2012].
