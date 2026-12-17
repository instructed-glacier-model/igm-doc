# Module `field_inversion`

!!! info "Brief summary"

    The `field_inversion` module inverts input fields of the ice flow, by default the ice thickness `thk` (m), and also `tau_ref` (MPa), `arrhenius` or `usurf`, so that the surface velocities of the [`iceflow`](../processes/iceflow/index.md) network match the observed ones, `uvelsurfobs` and `vvelsurfobs` (m yr⁻¹). It minimizes, with a bounded L-BFGS optimizer, a cost made of the misfit and regularization terms you choose, and can fine-tune the network between minimizations. It goes in the `assimilations` group and runs in the update stage, once per pass of the main loop: list only `iceflow` (with `mapping: network`, the default) in the processes, since with `time` the inversion would run again at every time step. The inverted fields stay on the state, for an output module to write, and the iterations are written to `optimize.nc`.

{{ render_module_io("field_inversion") }}

## Usage

Invert the thickness from the surface velocities, with a robust (Huber) misfit, a smooth bed and the [pretrained emulator](../../emulators/pretrained_emulator.md) kept fixed, as in the experiments `params_D_*` of the [Aletsch example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch). The input file holds `usurf`, `icemask`, `uvelsurfobs` and `vvelsurfobs`:

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [iceflow]
  - override /assimilations: [field_inversion]
  - override /outputs: [local]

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
  field_inversion:
    optimization:
      retrain_iter: 0          # keep the emulator fixed
    variables:
      - {name: thk, lower_bound: 0.0, upper_bound: 1000.0, mask: icemask}
    objective:
      misfit:
        - {name: velsurf, kind: huber, components: [uvelsurf, vvelsurf],
           obs: [uvelsurfobs, vvelsurfobs], std: 1.0}
      regularization:          # ref: usurf smooths thk - usurf, i.e. the bed
        - {name: thk, penalty: squared_laplacian, lam: 1.0e+6, ref: usurf}

outputs:
  local:
    vars_to_save: [usurf, thk, velsurf_mag, icemask]
```

The data cost `da_cost_data`, written to `optimize.nc` with the total and regularization costs (`da_cost_total`, `da_cost_reg`), should decrease. The inverted thickness is in `output.nc`.

## Choosing an inversion module

IGM has three modules that assimilate spatial fields:

- [`data_assimilation`](data_assimilation.md) minimizes, before the run, a cost function of predefined terms (surface velocities, thickness profiles, surface elevation, flux divergence, glacier mask) over the thickness, friction, Arrhenius factor or surface elevation.
- [`field_inversion`](field_inversion.md) minimizes a cost function that you assemble from misfit and regularization terms, over any input field of the network, with a bounded L-BFGS optimizer, and can fine-tune the network on the inverted geometry. It is set to replace `data_assimilation`.
- [`time_relaxation`](time_relaxation.md) has no cost function: it runs the ice flow forward in time and nudges fields (thickness, surface, friction, surface mass balance, ...) toward the observations at every step.

Use `data_assimilation` or `field_inversion` for a thickness or friction map that fits the surface velocities, and `time_relaxation` for a geometry consistent with the ice dynamics and the mass balance (e.g. a flux divergence equal to the apparent mass balance).

The first two differentiate the velocities through the network, so they need `processes.iceflow.mapping: network` (the default): `field_inversion` stops otherwise, and with the classical solver the velocity misfit of `data_assimilation` would not depend on the controls. `time_relaxation` works with any `iceflow` setup, the classical solver (`mapping: identity`) included.

## Control variables

`variables` is a list with one entry per field to invert:

| Key | Required | Default | Meaning |
|-----|----------|---------|---------|
| `name` | yes | - | Name of the `state` field to invert (e.g. `thk`, `tau_ref`, `arrhenius`). |
| `transform` | no | `identity` | Parameterization used by the optimizer (see below). |
| `lower_bound` | no | unbounded | Lower bound, in **physical** units (e.g. meters for `thk`). |
| `upper_bound` | no | unbounded | Upper bound, in **physical** units. |
| `mask` | no | `icemask` | `state` field (dotted paths such as `iceflow.some_mask` are resolved on `state`) where the field is optimized; elsewhere, it keeps its initial value. |

Duplicate names, a mask of another shape than the field, and a mask without active cells are errors. Any `state` field can be declared, but a control only changes the modeled velocities if it is an input of the network (`processes.iceflow.inputs`, by default `thk`, `usurf`, `arrhenius`, `tau_ref`, `dX`). The supported controls start from:

| Name | Physical meaning | Initial value |
|------|------------------|---------------|
| `thk` | Ice thickness (m) | Estimated from the observations, unless `use_existing_thk: true`, which keeps the input `thk`. |
| `tau_ref` | Basal shear stress at the sliding speed `u_ref` (MPa) | Uniform, `processes.iceflow.physics.sliding.tau_ref`. |
| `arrhenius` | Arrhenius factor | Uniform, `processes.iceflow.physics.viscosity.arrhenius`. |
| `usurf` | Surface elevation (m) | The input `usurf`. |

The thickness estimate blends, by surface speed, a shallow-ice estimate from the surface slope and the observed speed (reliable where the ice is fast) with a function of the distance to the glacier margin (reliable near the margin), then smooths it and clamps it to 10–3000 m inside `icemask`.

The optimizer works on an internal variable $\theta$, related to the physical field $x$ by `transform`; the bounds are given in physical units and converted:

| `transform` | Mapping | When to use |
|-------------|---------|-------------|
| `identity` | $x = \theta$ | Fields of moderate range (e.g. `thk`). |
| `log10` | $x = 10^{\theta}$ | Positive fields spanning orders of magnitude (e.g. `arrhenius`, `tau_ref`); keeps them positive. |
| `softplus` | $x = \log(1 + e^{\theta})$ | Positive fields; a smooth alternative to `log10`, linear for large values. |
| `mpa_to_kpa_theta` | $x\,[\mathrm{MPa}] = \theta / 1000$ | A stress optimized in kPa while the field stays in MPa (a rescaling for a better-conditioned optimization). |

For example, to invert the thickness and the friction together:

```yaml
variables:
  - {name: thk, transform: identity, lower_bound: 0.0, upper_bound: 1000.0, mask: icemask}
  - {name: tau_ref, transform: log10, lower_bound: 0.001, upper_bound: 1.0}
```

!!! warning "Simultaneous inversions"
    In `field_inversion`, simultaneous inversions are largely untested, and more work is needed to make them robust: for now, invert one field at a time. [`data_assimilation`](data_assimilation.md) inverts several controls together, e.g. the thickness and the friction (`control_list: [thk, tau_ref]`, as in its [Usage](data_assimilation.md#usage)).

## Misfit and regularization terms

The cost function is the sum of the terms of `objective.misfit` and `objective.regularization`; at least one term is required. Each entry of `objective.misfit` compares modeled quantities with observation fields on `state`:

| Key | Required | Default | Meaning |
|-----|----------|---------|---------|
| `name` | yes | - | Label of the term. |
| `kind` | no | `gaussian` | Error model: `gaussian` or `huber`. |
| `components` | no | `[<name>]` | Modeled quantities: `uvelsurf`, `vvelsurf` (surface velocity of the network), `divflux` (flux divergence of the depth-averaged velocity and `thk`; requires `thk` in `variables`), or any control variable. |
| `obs` | yes | - | Observation fields on `state`, one per component. |
| `std` | yes | - | Standard deviation $\sigma$ of the observations, in their units. |
| `mask` | no | `icemask` | `state` field restricting where the misfit is evaluated. |
| `delta` | no | `1.0` | Huber transition, in units of $\sigma$ (`huber` only). |
| `eps` | no | `1e-12` | Numerical guard. |

Cells where an observation is `NaN` are excluded: mark missing observations with `NaN`, never with a value such as 0. Each entry of `objective.regularization` penalizes one control variable:

| Key | Required | Default | Meaning |
|-----|----------|---------|---------|
| `name` | yes | - | Control variable to penalize (declared in `variables`). |
| `penalty` | yes | - | `squared_laplacian` (smoothness) or `l2` (magnitude). |
| `lam` | yes | - | Weight $\lambda$. |
| `mask` | no | whole grid | `state` field restricting where the penalty is evaluated (unlike misfits, the default is the whole grid, not `icemask`). |
| `ref` (or `prior`) | no | none | `state` field $x_\text{ref}$ (physical units): the penalty applies to the deviation from it. Cells where it is `NaN` are excluded. |
| `eps` | no | `1e-12` | Numerical guard. |

For example, a robust velocity misfit with a flux-divergence constraint (which needs a `divfluxobs` field on `state`), and a smooth thickness:

```yaml
objective:
  misfit:
    - {name: velsurf, kind: huber, delta: 2.0, components: [uvelsurf, vvelsurf],
       obs: [uvelsurfobs, vvelsurfobs], std: 1.0}
    - {name: divflux, kind: gaussian, components: [divflux], obs: [divfluxobs], std: 0.5}
  regularization:
    - {name: thk, penalty: squared_laplacian, lam: 100000.0}
```

## Fine-tuning the emulator

With `optimization.retrain_iter` > 0 (5 by default), the module alternates minimizations and fine-tunings of the network on the current geometry: after the first minimization, it fine-tunes the network for `optimization.retrain_steps` Adam steps (learning rate `retrain_lr`), then minimizes again, `retrain_iter` times. This keeps the emulator consistent with the inverted fields as they evolve, but retraining too aggressively can overfit the network and lose its generalization. `retrain_anchor_weight` penalizes the departure of the weights from the pretrained ones.

??? note "Retraining losses"
    Each fine-tuning minimizes a weighted sum of:

    - the **local physics loss**, the energy of the ice flow on the current inputs;
    - the **anchor loss** (`retrain_anchor_weight`), the L2 distance between the current and the pretrained weights;
    - the **replay data loss** (`retrain_replay_data_weight`), a supervised loss on a TFRecord dataset of reference velocities (`replay_data_dir`, in the format of the [`pretraining`](pretraining.md#training-data) module);
    - the **replay physics loss** (`retrain_replay_phys_weight`), the physics loss on the replay samples.

    The local and replay terms are normalized at the start of each fine-tuning, so that no term dominates. The replay terms are still being tested, and the TFRecord files used to train the bundled emulators are not public yet, pending publication.

## Monitoring and output

`optimize.nc` is written at the start of each minimization, every `output.freq` accepted iterations, and at its end. It holds the fields of `output.vars_to_save` (`velbase_mag`, `velsurf_mag`, `velsurfobs_mag` and `sliding_ratio` are computed when requested), the total, data and regularization costs with their history, and the fine-tuning counter `retrain_iter_num`. With `processes.iceflow.display.print_cost: true`, the cost is also printed during the minimization.

The inverted fields stay on the state, where an output module such as [`local`](../outputs/local.md) writes them. The bed `topg` keeps its input value: when inverting `thk` with a fixed `usurf`, the inverted bed is `usurf - thk`.

## Method

Each minimization runs a bounded L-BFGS optimizer on the cost $J(\boldsymbol{\theta})$, the sum of the misfit and regularization terms. It stops after `optimization.nbitmax` iterations, or after `optimization.minimizer_patience` iterations without a decrease of the cost; its line search and memory are those of the ice flow (`processes.iceflow.line_search`, `processes.iceflow.lbfgs.memory`).

With model components $m_k$, observations $y_k$, standard deviation $\sigma$ and the area $A_m$ of the mask $m$, the **Gaussian** misfit is

$$
J^{\text{misfit}} = \frac{1}{2 A_m} \int_{m} \sum_{k} \left( \frac{y_k - m_k}{\sigma} \right)^{2} dA .
$$

The **Huber** misfit applies to the norm of the residual, $r = \sqrt{\sum_k \left((y_k - m_k)/\sigma\right)^2 + \epsilon}$, with the transition $\delta$:

$$
J^{\text{misfit}} = \frac{1}{A_m} \int_{m} \rho(r)\, dA,
\qquad
\rho(r) =
\begin{cases}
\tfrac{1}{2} r^2 & r \le \delta, \\[2pt]
\delta\left(r - \tfrac{1}{2}\delta\right) & r > \delta.
\end{cases}
$$

It is quadratic for residuals below $\delta$ and linear beyond, which bounds the gradient of each cell so that outliers cannot dominate the inversion; it tends to the Gaussian misfit as $\delta \to \infty$.

The **squared Laplacian** penalty promotes smoothness,

$$
J^{\text{reg}} = \frac{\lambda}{2 A_m} \int_{m} \left( \nabla^2_m \left(x - x_\text{ref}\right) \right)^{2} dA ,
$$

where $\nabla^2_m$ is a 5-point Laplacian that uses only the neighbors inside the mask, so that the values outside it never enter the penalty; without `ref`, $x_\text{ref} = 0$; both penalties apply to the physical field $x$, not to $\theta$. The **L2** penalty pulls the field toward $x_\text{ref}$ (a prior), or toward zero without `ref`:

$$
J^{\text{reg}} = \frac{\lambda}{2 A_m} \int_{m} \left(x - x_\text{ref}\right)^{2} dA .
$$

## Parameters

{% set module_path = 'assimilations/field_inversion' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("field_inversion") }}
