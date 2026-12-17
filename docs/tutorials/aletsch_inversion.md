# Aletsch: ice-thickness inversion

Where [parameter calibration](aletsch_da.md) tunes a few scalars, this tutorial of the Aletsch example recovers a full **spatial field**, the ice thickness, with IGM's `data_assimilation` module (experiments `params_C_*`). The inversion optimizes the thickness so that the modeled surface velocities (Blatter–Pattyn physics) best match the observed ones, while regularization keeps the solution physically plausible.

!!! note "Newer alternatives exist"
    `data_assimilation` is IGM's current inversion. Two further strategies, [`field_inversion`](../modules/assimilations/field_inversion.md) (experiments `params_D_*`, a lighter route set to replace it) and [`time_relaxation`](../modules/assimilations/time_relaxation.md) (`params_E_*`), are documented on their module pages and in the [`igm-examples` repository](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch). This tutorial and `field_inversion` recover a single field (`thk`); `time_relaxation` nudges several fields jointly inside a transient forward run.

---

## Setup

```bash
git clone https://github.com/instructed-glacier-model/igm-examples.git
cd igm-examples/aletsch
```

Geometry and observations (surface velocities `uvelsurfobs/vvelsurfobs`, GPR thickness `thkobs`, `icemask`) ship in `data/input.nc`. The ice flow is computed by the [`iceflow`](../modules/processes/iceflow/index.md) module: Steps 1–3 use `params_C_offline.yaml` (pretrained emulator), Step 4 `params_C_online.yaml` (network trained online). Both share the same assimilation setup:

- **Control variable**: ice thickness (`thk`)
- **Cost function**: surface-velocity misfit (`velsurf`) + ice-mask penalty (`icemask`)
- **Optimizer**: ADAM with learning-rate decay, up to 1000 iterations
- **Regularization**: gradient penalty on `thk` (weight `regularization.thk`)

```yaml title="experiment/params_C_offline.yaml (excerpt)"
assimilations:
  data_assimilation:
    control_list: [thk]
    cost_list: [velsurf, icemask]
    optimization:
      nbitmax: 1000
      retrain_iceflow_model: false   # frozen emulator (Steps 1–3)
    regularization:
      thk: 300.0
      to_regularize: thk
    output:
      save_result_in_ncdf: geology-optimized.nc
      save_iterat_in_ncdf: true
```

---

## Step 1: Single inversion (pretrained emulator)

```bash
igm_run +experiment=params_C_offline hydra.run.dir=outputs/DA_step1
```

This takes 1–5 min on a GPU. Key results in `outputs/DA_step1/`:

- `geology-optimized.nc`: final ice thickness, velocities and other fields
- `optimize.nc`: optimization history (per iteration)

---

## Step 2: L-curve analysis

The regularization weight sets the trade-off between fitting the data and keeping the thickness smooth. The **L-curve** method plots data misfit against solution roughness for several weights and looks for the "elbow". Sweep with Hydra multirun, in parallel with the joblib launcher (one-off `pip install hydra-joblib-launcher`, not bundled with IGM):

```bash
igm_run -m +experiment=params_C_offline \
    assimilations.data_assimilation.regularization.thk=1,3,10,30,100,300,1000,3000,10000 \
    hydra/launcher=joblib hydra.launcher.n_jobs=3 \
    hydra.sweep.dir=outputs/DA_step2

python tools/analyze_step1.py outputs/DA_step2
```

This produces `outputs/DA_step2/lcurve_step1.png` (L-curve + misfit-vs-regularization). The elbow (typically reg ≈ 100–300 for Aletsch) gives the best balance.

---

## Step 3: Friction sweep with thickness validation

Thickness observations (GPR), when available, validate the inversion and constrain the basal friction. Sweep `physics.sliding.tau_ref` (the basal shear stress at `u_ref` = 100 m yr⁻¹) with the regularization weight fixed:

```bash
igm_run -m +experiment=params_C_offline \
    processes.iceflow.physics.sliding.tau_ref=0.05,0.075,0.1,0.15,0.2,0.25,0.3,0.35,0.4 \
    hydra/launcher=joblib hydra.launcher.n_jobs=3 \
    hydra.sweep.dir=outputs/DA_step3

python tools/analyze_step2.py outputs/DA_step3 --param processes.iceflow.physics.sliding.tau_ref
```

This produces `outputs/DA_step3/sweep_tau_ref.png` (velocity RMSE, thickness RMSE vs GPR, and ice volume as functions of `tau_ref`). The best coefficient minimizes thickness RMSE while keeping velocity RMSE acceptable.

---

## Step 4: Single inversion (network trained online)

The inversion of Step 1 with the **network trained online** (`params_C_online`) instead of the frozen pretrained emulator: `data_assimilation` **retrains the network during the inversion** (`retrain_iceflow_model: true`), so the ice-flow physics follows the thickness as it evolves. More faithful than Step 1, but slower.

```bash
igm_run +experiment=params_C_online hydra.run.dir=outputs/DA_step4
```

---

## Next steps

To tune scalar parameters instead of a field, see [Parameter calibration with Optuna](aletsch_da.md); for the newer inversions, see [`field_inversion`](../modules/assimilations/field_inversion.md) (`params_D_*`) and [`time_relaxation`](../modules/assimilations/time_relaxation.md) (`params_E_*`).
