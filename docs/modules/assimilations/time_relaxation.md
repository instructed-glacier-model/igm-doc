# Module `time_relaxation`

!!! info "Brief summary"

    The `time_relaxation` module assimilates observations by forward time relaxation (nudging): it runs the ice flow forward in time and, at every step, nudges control fields, such as the thickness `thk`, the surface `usurf`, the bed `topg` (m), the friction `tau_ref` (MPa) or the surface mass balance `smb`, so that residuals between modeled and observed fields vanish. A run is a list of `steps`, each a (residual, update law, control) triple; they reproduce several classical relaxation methods. It goes in the `assimilations` group and runs once, at initialization, in its own time loop from `time.start` to `time.end`, after which the run stops: the forward model [`iceflow`](../processes/iceflow/index.md) and the modules that the loop calls (e.g. [`smb`](../processes/smb.md)) must be in the process list, `[iceflow, smb]`, but not `time`. The relaxed fields stay on the state, and the output modules write them at every save time.

{{ render_module_io("time_relaxation") }}

## Usage

The apparent-mass-balance bed inversion of Frank & van Pelt (2024): two steps nudge the thickness and the surface, with a shared residual, until the flux divergence `divflux` equals the apparent mass balance `amb = smb - dhdt_obs`. The input file holds `thk`, `usurf`, `icemask` and the observed elevation change `dhdt`; the `smb` module gives the surface mass balance before each ice-flow solve:

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [iceflow, smb]
  - override /assimilations: [time_relaxation]
  - override /outputs: [local]

inputs:
  local:
    filename: input.nc

processes:
  smb:
    method: simple
    simple:
      array:
        - ["time", "gradabl", "gradacc", "ela", "accmax"]
        - [0, 0.007, 0.004, 3050, 2.0]

assimilations:
  time_relaxation:
    pre_processes: [smb]
    time:
      start: 0.0
      end: 100.0
      save: 10.0
    steps:
      - name: amb_thk
        residual: {kind: linear, target: amb, current: divflux}
        update: {kind: additive, alpha: 0.138}
        control: {field: thk, bounds: [0.0, 2000.0]}
        mask: icemask
        geometry_policy: recompute_topg
      - name: amb_usurf
        shares_residual_with: amb_thk
        residual: {kind: linear, target: amb, current: divflux}
        update: {kind: additive, alpha: 0.0422}
        control: {field: usurf, floor_at: topg}
        mask: icemask
        geometry_policy: recompute_topg
    outputs:
      misfits:
        path: misfits.csv
        track:
          - {step: amb_thk, kind: rmse}

outputs:
  local:
    vars_to_save: [thk, topg, usurf, velsurf_mag, divflux, amb]
```

At every save time, the line `[time_relaxation] t=…  amb_thk_rmse=…` is printed and appended to `misfits.csv`: the root-mean-square residual should decrease. The ratio of the two gains `alpha` (here 0.0422 / 0.138) sets how much of the correction goes into the surface rather than into the thickness. To start a forward run from the relaxed state, read the output file as input with [`local`](../inputs/local.md), with `inputs.local.time` set to the last save time.

## Choosing an inversion module

IGM has three modules that assimilate spatial fields:

- [`data_assimilation`](data_assimilation.md) minimizes, before the run, a cost function of predefined terms (surface velocities, thickness profiles, surface elevation, flux divergence, glacier mask) over the thickness, friction, Arrhenius factor or surface elevation.
- [`field_inversion`](field_inversion.md) minimizes a cost function that you assemble from misfit and regularization terms, over any input field of the network, with a bounded L-BFGS optimizer, and can fine-tune the network on the inverted geometry. It is set to replace `data_assimilation`.
- [`time_relaxation`](time_relaxation.md) has no cost function: it runs the ice flow forward in time and nudges fields (thickness, surface, friction, surface mass balance, ...) toward the observations at every step.

Use `data_assimilation` or `field_inversion` for a thickness or friction map that fits the surface velocities, and `time_relaxation` for a geometry consistent with the ice dynamics and the mass balance (e.g. a flux divergence equal to the apparent mass balance).

The first two differentiate the velocities through the network, so they need `processes.iceflow.mapping: network` (the default): `field_inversion` stops otherwise, and with the classical solver the velocity misfit of `data_assimilation` would not depend on the controls. `time_relaxation` works with any `iceflow` setup, the classical solver (`mapping: identity`) included.

## Writing steps

Each step nudges one control field $C$ (`control.field`) so that a residual $r$ between a target field $T$ (`residual.target`, e.g. an observation) and a modeled field $M$ (`residual.current`) vanishes:

| Key | Options |
|---|---|
| `name` | Name of the step, for `shares_residual_with` and `outputs.misfits.track`. |
| `residual` | `kind`: `linear`, `relative` or `log_ratio` (see [Method](#method)); `target` and `current`: `state` fields; `eps`; `atol`, `rtol`: tolerances within which the residual is zero. |
| `update` | `kind`: `additive` (default), `multiplicative`, `multiplicative_linear` or `replace`; the gain `alpha`; `r_max`, which clips the residual to $[-r_\max, r_\max]$; `apply`: `per_step` ($\Delta t$ = the time step) or `per_application` ($\Delta t = 1$, the default with a `cadence`). |
| `control` | `field`: any `state` field (`smb`, `tau_ref`, `topg`, `thk`, `usurf`, ...); `bounds: [lo, hi]`; `floor_at`, `ceil_at`: a `state` field below or above which the control cannot go (e.g. `floor_at: topg` keeps the surface above the bed); `outside_mask`: the value written outside the mask. |
| `mask` | `state` field outside which the residual is zero (e.g. `icemask`). |
| `cadence` | Apply the step every `cadence` years only (0, every iteration, by default); it is first applied one full cadence after `time.start`. |
| `start_time`, `end_time` | Apply the step in this time window only. |
| `smoother` | `sigma` (in cells): a Gaussian filter of the residual, restricted to the mask with `mask_aware: true` (the default), for noisy observations. |
| `geometry_policy` | After a step that writes `thk`, `topg` or `usurf`: `none`, `recompute_usurf` ($z_s = z_b + h$) or `recompute_topg` ($z_b = z_s - h$). |
| `shares_residual_with` | Reuse the residual of an earlier step of the same iteration instead of computing it again. |

Cells where the residual is not finite, such as gaps in the observations, get a zero residual. Several steps run together in the same time loop and share the ice-flow solve, e.g. a bed inversion and a friction inversion.

At the start, the module creates, unless they already exist, the observation fields `usurf_obs` and `thk_obs` (copies of the initial `usurf` and `thk`), `dhdt_obs` (a copy of the input `dhdt`) and `velsurf_magobs` (the speed of `uvelsurfobs`, `vvelsurfobs`). At every iteration, it recomputes the surface speed `velsurf_mag`, the flux divergence `divflux` and, with an `smb` and a `dhdt_obs`, the apparent mass balance `amb = smb - dhdt_obs` (zero outside `icemask`), so that residuals can refer to them.

## Classical methods

The same steps reproduce several relaxation methods, with no code change:

- the apparent-mass-balance bed inversion of Frank & van Pelt (2024), in [Usage](#usage);
- friction inversions that nudge `tau_ref` from the misfit of the surface elevation, e.g. `usurf_obs - usurf` [@Pollard2012], of the ice thickness [@Pattyn2017; @Leclech2019], or of the surface speed;
- a surface mass balance written from the thickness misfit (`control.field: smb`, `update.kind: replace`), with `post_processes: [thk]` for the mass conservation, which relaxes the thickness toward a target.

For example, this step, added to the `steps` of Usage, multiplies `tau_ref` by $(1 + \alpha\, r)$, with the relative misfit $r$ of the surface speed, every 50 years; the residual is zero where the speeds agree within 10 m yr⁻¹ or 10 %. With `velsurf_magobs`, the input file must hold `uvelsurfobs` and `vvelsurfobs`. The experiments `params_E_*` of the [Aletsch example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) combine it with the bed inversion.

```yaml
- name: friction
  residual: {kind: relative, target: velsurf_magobs, current: velsurf_mag,
             eps: 1.0, atol: 10.0, rtol: 0.1}
  update: {kind: multiplicative_linear, alpha: -1.0, r_max: 0.3}
  control: {field: tau_ref, bounds: [0.05, 0.5]}
  mask: icemask
  cadence: 50.0
```

## Output

With `outputs.misfits.path` and `outputs.misfits.track`, the root-mean-square (`rmse`) or mean absolute (`mae`) residual of the tracked steps, over their mask, is printed and written to a CSV file at every save time. The output modules listed in `outputs` ([`local`](../outputs/local.md), [`write_ncdf`](../outputs/write_ncdf.md), [`write_ts`](../outputs/write_ts.md), [`write_vtp`](../outputs/write_vtp.md)) also write at these save times.

## Method

Each iteration of the relaxation loop

1. updates the `pre_processes` (e.g. `smb`), which give fields that the forward model reads;
2. updates the forward model `forward_model` (`iceflow` by default);
3. recomputes the derived fields `velsurf_mag`, `divflux` and `amb`;
4. advances the time: the step is `time.step`, limited by the CFL condition with the number `time.cfl` when a step writes `thk`, `topg` or `usurf` or when `thk` is a post-process, and shortened to land on the save times (every `time.save` years);
5. applies the steps that are due: residual, mask, smoother, update law, bounds and geometry policy;
6. updates the `post_processes` (e.g. `thk`, for the mass conservation with the `smb` just written);
7. writes the outputs at the save times.

The modules of `pre_processes` and `post_processes` are process modules, which must also be in the process list for their configuration to be loaded. The forward model runs with its own settings: an `iceflow` network trained online is retrained every `retrain_freq` iterations of the loop, while a [pretrained emulator](../../emulators/pretrained_emulator.md) run offline is never retrained.

With the target $T$, the modeled field $M$ and the gain $\alpha$, the residuals are

$$\begin{aligned}
\text{linear:}     \quad & r = T - M, \\
\text{relative:}   \quad & r = (T - M) / \max(|T|, \varepsilon), \\
\text{log\_ratio:} \quad & r = \log\!\bigl(\max(M,\varepsilon)/\max(T,\varepsilon)\bigr),
\end{aligned}$$

with $\varepsilon$ = `residual.eps`. With `residual.atol` and `residual.rtol`, the residual is zero where $|T - M| \le \max(\text{atol},\, \text{rtol}\,|T|)$, and reduced by that tolerance elsewhere. The update laws are

$$\begin{aligned}
\text{additive:}              \quad & C \leftarrow C + \alpha\, r\, \Delta t, \\
\text{multiplicative:}        \quad & C \leftarrow C \exp(\alpha\, r\, \Delta t), \\
\text{multiplicative\_linear:}\quad & C \leftarrow C \,(1 + \alpha\, r\, \Delta t), \\
\text{replace:}               \quad & C \leftarrow \alpha\, r \quad (\Delta t \text{ ignored}).
\end{aligned}$$

## Parameters

{% set module_path = 'assimilations/time_relaxation' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("time_relaxation") }}
