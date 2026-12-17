# Module `data_assimilation`

!!! info "Brief summary"

    The `data_assimilation` module inverts the ice thickness `thk` (m) and, optionally, the basal friction `tau_ref` (MPa), the Arrhenius factor `arrhenius` and the surface elevation `usurf` (m), so that the ice flow of [`iceflow`](../processes/iceflow/index.md) matches the observations: surface velocities `uvelsurfobs`, `vvelsurfobs` (m yr⁻¹), thickness profiles `thkobs`, surface elevation `usurfobs` and glacier mask `icemaskobs`. It goes in the `assimilations` group and runs once, at initialization, before the processes, which start from the inverted fields; `iceflow` must be in the process list (`[iceflow]` for the inversion alone). The inverted fields stay on the state, with the bed `topg = usurf - thk`, and those of `output.vars_to_save` are written to `geology-optimized.nc`.

!!! note
    This module will be removed in a future release in favor of [`field_inversion`](field_inversion.md), still under testing; both are provided until then.

A dedicated paper describes the method and the terms of the cost function [@Jouvet2023c].

{{ render_module_io("data_assimilation") }}

## Usage

Invert the thickness and the basal friction from surface velocities and thickness profiles, with the [pretrained emulator](../../emulators/pretrained_emulator.md) as ice flow, not retrained during the inversion (`optimization.retrain_iceflow_model: false`, the default): retraining it on the evolving geometry tends to destabilize the optimization. The input file holds the fields of [Observations](#observations).

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [iceflow]
  - override /assimilations: [data_assimilation]

inputs:
  local:
    filename: input.nc

processes:
  iceflow:                     # the pretrained emulator, not retrained
    numerics:
      Nz: 2
      basis_horizontal: q1
      basis_vertical: molho
    network:
      pretrained: true
      pretrained_path: dahunet_mini.keras
    nbit_init: 0
    nbit: 0
    retrain_freq: 0

assimilations:
  data_assimilation:
    control_list: [thk, tau_ref]
    cost_list: [velsurf, thk, icemask]
    regularization:
      tau_ref: 1.0e+8          # smoothness of tau_ref (Aletsch example)
    scaling:
      tau_ref: 0.01            # step of tau_ref relative to thk
    output:
      plot2d_live: false
      vars_to_save: [usurf, thk, topg, tau_ref, velsurf_mag, velsurfobs_mag, icemask]
```

The progress line `Data assim.` shows the iteration, the ice volume (`Vol`, km³) and each cost term, which should decrease. The [Aletsch inversion tutorial](../../tutorials/aletsch_inversion.md) is a complete example, including the choice of the regularization by an L-curve.

## Choosing an inversion module

IGM has three modules that assimilate spatial fields:

- [`data_assimilation`](data_assimilation.md) minimizes, before the run, a cost function of predefined terms (surface velocities, thickness profiles, surface elevation, flux divergence, glacier mask) over the thickness, friction, Arrhenius factor or surface elevation.
- [`field_inversion`](field_inversion.md) minimizes a cost function that you assemble from misfit and regularization terms, over any input field of the network, with a bounded L-BFGS optimizer, and can fine-tune the network on the inverted geometry. It is set to replace `data_assimilation`.
- [`time_relaxation`](time_relaxation.md) has no cost function: it runs the ice flow forward in time and nudges fields (thickness, surface, friction, surface mass balance, ...) toward the observations at every step.

Use `data_assimilation` or `field_inversion` for a thickness or friction map that fits the surface velocities, and `time_relaxation` for a geometry consistent with the ice dynamics and the mass balance (e.g. a flux divergence equal to the apparent mass balance).

The first two differentiate the velocities through the network, so they need `processes.iceflow.mapping: network` (the default): `field_inversion` stops otherwise, and with the classical solver the velocity misfit of `data_assimilation` would not depend on the controls. `time_relaxation` works with any `iceflow` setup, the classical solver (`mapping: identity`) included.

## Observations

The module reads the surface and the observations from the inputs, the latter as fields whose names end with `obs`; use `NaN` where velocities or thicknesses are not observed:

- `usurf`: the surface elevation (m), required (or `topg` and `thk`, from which it is computed);
- `icemask`: the glacier mask of the thickness regularization, required with a `thk` control (it may equal `icemaskobs`);
- `uvelsurfobs`, `vvelsurfobs`: the surface velocity (m yr⁻¹), for the `velsurf` cost;
- `thkobs`: thickness profiles (m), for the `thk` cost; required, even without any profile (all `NaN`);
- `usurfobs`: the surface elevation (m), for the `usurf` cost;
- `icemaskobs`: the glacier mask (1 on the glacier), required;
- `thkinit` (optional): a first guess of the ice thickness (m).

The inversion starts from `thkinit` if the inputs hold it, otherwise from zero thickness (also with `optimization.init_zero_thk: true`); the input `thk` is not used. The [`oggm_shop`](../inputs/oggm_shop.md) input module provides all these fields for a glacier of the Randolph Glacier Inventory.

## Controls and cost terms

`control_list` selects the fields to optimize, among `thk`, `tau_ref`, `arrhenius` and `usurf`, and `cost_list` the terms of the cost function:

| Component | What it fits | Main parameters |
|---|---|---|
| `velsurf` | `uvelsurfobs`, `vvelsurfobs` | `fitting.velsurfobs_std`, `fitting.velsurf_fit` |
| `thk` | `thkobs` (dropped if `thkobs` holds no data) | `fitting.thkobs_std` |
| `usurf` | `usurfobs`; `usurf` must be in both `control_list` and `cost_list`, or in neither | `fitting.usurfobs_std` |
| `icemask` | zero ice thickness outside `icemaskobs` | |
| `divfluxfcz` | a flux divergence that is a linear function of the surface elevation | `fitting.divfluxobs_std` |
| `divfluxobs` | `divfluxobs`, or SMB − `dhdt` if absent | `fitting.divfluxobs_std`, `regularization.divflux` |
| `divfluxpen` | no target: penalizes the roughness of the flux divergence | `regularization.divflux` |
| `thkprior` | `thkinit`, within its error `thkinit_err` | `fitting.thkprior_scale`, `fitting.thkprior_std_floor` |
| `volume_init` | the ice volume of `thkinit` | `fitting.volobsprop_std` |

Only one of the three `divflux*` components is used, in the order of the table.

Start simple: without thickness profiles, invert `thk` alone with `cost_list: [velsurf, icemask]`, as in the tutorial. Add one control at a time, and only with observations that constrain it, e.g. `tau_ref` with thickness profiles (the `thk` cost): the controls can compensate each other (a thin, slippery glacier flows like a thick, sticky one), so a good fit to all the data does not guarantee that each field is right.

## Tuning

The expected errors of the data, `fitting.velsurfobs_std` (m yr⁻¹), `fitting.thkobs_std` and `fitting.usurfobs_std` (m) and `fitting.divfluxobs_std` (m yr⁻¹), weight the misfit terms: a smaller value fits the data more closely. The regularization weights `regularization.thk`, `regularization.tau_ref` and `regularization.arrhenius` smooth the controls: larger values give smoother fields. `regularization.thk` smooths the bed (`regularization.to_regularize: topg`, the default) or the thickness (`to_regularize: thk`). The weights depend on the glacier, the data and the grid: choose them with an L-curve, as in [Step 2 of the tutorial](../../tutorials/aletsch_inversion.md#step-2-l-curve-analysis). The factors `scaling.*` set the step of each control relative to the others.

The default optimizer, `optimization.method: ADAM`, runs `optimization.nbitmax` iterations with the step `step_size`, decreased by the factor `step_size_decay` every 100 iterations. With `method: L-BFGS` (which needs `tensorflow-probability`), each of the `nbitmax` iterations runs at most `optimization.lbfgs_nbitmax` L-BFGS iterations. With `optimization.patience` > 0, the optimization stops early, after at least `nbitmin` iterations, when the velocity misfit averaged over the last `patience` iterations exceeds 1.1 times its best earlier average.

??? note "Thickness regularization, version 2"
    With `regularization.thk_version: 2` (default 1), the thickness regularization adds second-derivative terms to the first-derivative ones: this "thin plate" approach may improve on the "membrane" approach of version 1. Of its two weights, `regularization.thk_2nd_der` and `regularization.thk_1st_der`, the first seems to be the main control. In initial tests, it gave visually better beds with the default parameters and removed the chessboard pattern of version 1 with anisotropic smoothing; it still needs further testing.

??? note "Parameter inference (S. Cook)"
    The empirical inference of the friction and of the convexity weight (`cook.*`) is currently unavailable: it is calibrated for the `slidingco` friction field of the removed `emulated` method and does not support `tau_ref`, so `cook.infer_params: true` raises an error.

## Monitoring and output

- The cost terms are printed at every iteration and saved in `costs.dat`; at the end, `convergence.png` plots them, and `rms_std_vol.dat` lists, for each iteration, the mean and standard deviation of the misfits (thickness, velocity, flux divergence, surface) and the ice volume.
- Every `output.freq` iterations, `output.plot2d` draws the optimized fields, shown live with `output.plot2d_live` (both on by default) or saved as `resu-opti-<iteration>.png`, and `output.save_iterat_in_ncdf` (on by default) appends the fields of `output.vars_to_save` to `optimize.nc`; when `pyvista` is installed, the bed and surface are also written as VTP files in `vtp/`, for ParaView.
- At the end, the fields of `output.vars_to_save` are written to `output.save_result_in_ncdf` (`geology-optimized.nc` by default); with a `divflux*` cost, add `divflux` to them to check the flux divergence.

## Relaxation

The noisy flux divergence of raw data or of an inversion is a non-physical artifact, which causes shocks at the start of a forward run. With `optimization.nb_relaxation_steps` > 0 (default 0), the geometry is relaxed after the last iteration: over that many steps, the thickness evolves, with the bed fixed, under a surface mass balance equal to a linear fit of the flux divergence against the surface elevation (corrected to conserve mass). The thickness and the surface change slightly, but the flux divergence becomes much smoother. This is an alternative to the `divfluxfcz` cost, a strong constraint that often degrades the fit to the other data: e.g. remove `divfluxfcz` and set `nb_relaxation_steps: 1000`. With `optimization.relaxation_freq` > 0, the relaxation also runs every `relaxation_freq` iterations. It reads `processes.thk.slope_type`, so `thk` must be in the process list.

## Parameters

{% set module_path = 'assimilations/data_assimilation' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("data_assimilation") }}
