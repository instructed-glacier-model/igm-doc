# Pretrained ice-flow emulators

!!! info "Brief summary"

    IGM ships **pretrained neural ice-flow emulators**, the DahuNet emulators [@Rosier2026],
    that predict higher-order (Blatter–Pattyn) horizontal velocities **in a single forward
    pass**, with **no glacier-specific retraining and no iterative solve**. They were trained
    offline on a large synthetic catalog of mountain-glacier states, under a **fixed set of
    physical and numerical settings**, and are only valid in that regime: IGM checks these
    settings when it loads an emulator. This page explains which emulator to choose, how to use
    it, and when to trust it; the [`iceflow`](../modules/processes/iceflow/index.md) module
    describes the underlying physics, discretization and optimizers.

---

## Available pretrained emulators

Four DahuNet variants are bundled with IGM in `igm/processes/iceflow/networks/pretrained/`.
They share the input representation, the $5\times5$ residual convolutions and the $N_z=2$
MOLHO/Q1 velocity basis, and differ only in depth and width.

| Artifact | Depth (conv layers) | Filters/layer | Parameters | GPU mem. (inference)[^mem] |
|---|---|---|---|---|
| `dahunet.keras` | 12 | 64 | 1,234,703 | 125 MiB |
| **`dahunet_mini.keras`** *(recommended)* | 8 | 48 | 464,271 | 93 MiB |
| `dahunet_micro.keras` | 6 | 32 | 155,343 | 73 MiB |
| `dahunet_edu.keras` | 6 | 16 | 39,023 | |

Use `dahunet_mini.keras`, the emulator selected in the accompanying paper: the larger `dahunet.keras` is
hardly more accurate, and the smaller `dahunet_micro.keras` is clearly less accurate in the tail
of its errors (see the [recommendations](../modules/processes/iceflow/guide.md#pretrained-emulator)).
`dahunet_edu.keras` is a very small emulator for [teaching](../edu/index.md), fast on a laptop
CPU but less accurate. The older `pinnbp` emulators, meant to be retrained online, are
described in the [appendix](#appendix-legacy-pinnbp-emulators).

The bundled names are shifted by one size from those of the accompanying paper: `dahunet_mini.keras` is its preferred model, Dahu<sub>λ</sub>, while `dahunet.keras` is its Dahu<sub>λ</sub><sup>maxi</sup> and `dahunet_micro.keras` its Dahu<sub>λ</sub><sup>mini</sup>.

[^mem]: Peak allocation for a single forward pass on a $256\times256$ grid, excluding fixed
runtime overhead.

---

## Using a pretrained emulator

A minimal configuration, to add to an experiment whose processes include `iceflow`:

```yaml
processes:
  iceflow:
    physics:
      sliding:
        u_ref: 100.0
    numerics:
      basis_vertical: molho
      Nz: 2
      basis_horizontal: q1 
    mapping: network
    inputs: [thk, usurf, arrhenius, tau_ref, dX]
    nbit_init: 0
    nbit: 0
    retrain_freq: 0
    network:
      pretrained: true
      pretrained_path: dahunet_mini.keras
```

!!! danger "Defaults will not work unchanged"

    The `iceflow` defaults are `Nz: 4`, `basis_vertical: Lagrange` and
    `basis_horizontal: central`: **all three must be overridden** as above, or the artifact
    refuses to load (see [what you must not change](#what-you-must-not-change-and-why)).

A bare filename in `pretrained_path` names an emulator bundled with IGM. Your own artifacts,
from the [`pretraining`](../modules/assimilations/pretraining.md) module or from a run that
trained its network online with `network.save_model: true` (see the
[iceflow user guide](../modules/processes/iceflow/guide.md#training-a-network-during-the-run)),
are given by their path: a `.keras` file, or a folder holding `emulator.keras` (as written by
`pretraining`); `emulator_init.keras` and `emulator_final.keras` must be named in full. A
relative path is taken from the folder `igm_run` is launched from.

On a successful load, IGM prints a panel, *Emulator loaded successfully*, with the
architecture, the numbers of inputs and outputs, $N_z$ and the path of the artifact; without
it, the emulator was not loaded and you are running something else. The input normalization is
stored in the artifact, so the `normalization` settings are ignored.

### Running it truly offline

Three settings make the run *offline*: `nbit_init: 0` skips the initial optimization,
`retrain_freq: 0` disables the periodic retraining, and `nbit: 0` makes any retraining still
triggered a no-op. At their defaults, the pretrained weights are re-optimized: a different,
much more expensive experiment, in which the emulator is no longer the one characterized here.
With these settings and no assimilation module, `network.fp16_inference: true` evaluates the
emulator in float16, faster and lighter on memory.

---

## Validity envelope

The [checks](#what-you-must-not-change-and-why) at load time catch configuration mismatches,
but **not** a glacier outside the training distribution: that remains your responsibility. The
emulator is a pretrained mapping over a sampled distribution of mountain-glacier states, not a
general ice-flow solver.

| Dimension | Trained range | Notes |
|---|---|---|
| Glacier type | Land-terminating mountain glaciers and ice caps | No calving, no floating ice, no marine boundary forcing |
| Horizontal grid spacing | 50–250 m | Not stored in the artifact and **not validated**: your responsibility |
| Ice rheology $A$ | 5–140 MPa$^{-3}$ yr$^{-1}$, uniform over each training glacier | Fields that vary in space are fine: the velocity of a cell depends on the inputs around it |
| Basal resistance $\tau_{\mathrm{ref}}$ | 0.04–0.3 MPa (40–300 kPa), uniform over each training glacier, sampled independently of $A$ | Same as $A$ |
| Boundary condition | Neumann / stress-free | |
| Thermomechanics | None | Couples through $A$: with [`enthalpy`](../modules/processes/enthalpy.md), [`arrhenius`](../modules/processes/arrhenius.md) gives the emulator the vertical average of $A$ |
| Basal hydrology | None | Basal melt was zero throughout |

Inside these ranges, the inputs are free: the ice thickness, the surface elevation, the
Arrhenius factor (`physics.viscosity.arrhenius`), the basal shear stress
(`physics.sliding.tau_ref`) and the grid spacing were all varied in training. The modules other
than `iceflow` (mass balance, climate forcing, time stepping, outputs) are unaffected.

!!! warning "Resolution is not checked automatically"

    The grid spacing enters the network as the input channel `dX`, but is **not** validated at
    load time: at 500 m or 10 m, the emulator extrapolates without any error. Stay within
    50–250 m, or validate explicitly.

---

## What you must not change, and why

The network learned a mapping *conditioned on* the physics and discretization it was trained
under. Changing one of them silently would give velocities that look plausible but are wrong,
and the error would be invisible: there is no residual to inspect and no solver to fail to
converge. IGM therefore stores the training settings in the artifact and checks them against
your configuration at every load (`igm/processes/iceflow/networks/artifacts.py`): a mismatch in
the settings that define the problem (vertical basis and `Nz`, inputs, sliding law, exponents,
density) stops the run; a mismatch in a regularization or threshold only warns.

??? note "Hard checks: a mismatch stops the run"

    These define the physical or numerical problem the network represents, or the meaning of
    its input and output channels.

    | Config path (relative to `processes.iceflow`) | Value in the bundled artifacts | Why it is locked |
    |---|---|---|
    | `numerics.Nz` | `2` | Sets the number of output channels ($2N_z = 4$ velocity DOFs per cell). |
    | `numerics.basis_vertical` | `molho` | The outputs *are* MOLHO coefficients (basal motion + SIA shear); they mean nothing in a Lagrange basis. |
    | `numerics.basis_horizontal` | `q1` | Sets the quadrature used to assemble $\mathcal{J}_H$ and hence the targets the network was fit to. |
    | `physics.sliding.u_ref` | `100.0` | Fixes the units of `tau_ref`; the input channel scaling depends on it. |
    | `inputs` | `[thk, usurf, arrhenius, tau_ref, dX]` | Input channel **set and order** are part of the model contract. |
    | `physics.ice_density` | `910.0` | Enters the driving stress and hence the energy the targets minimize. |
    | `physics.gravity_cst` | `9.81` | Same. |
    | `physics.energy_components` | `[viscosity, gravity, sliding]` | Which physics the targets contain (order is ignored; duplicates are not). |
    | `physics.sliding.law` | `weertman` | A different sliding law is a different basal boundary condition. |
    | `physics.sliding.exponent` | `3.0` | The Weertman exponent $m$; the sliding response is trained at $m=3$. |
    | `physics.viscosity.exponent` | `3.0` | The Glen exponent $n$; the deformation response is trained at $n=3$. |
    | `network.output_scale` | `1.0` | Rescales network outputs; anything else rescales the velocities. |

??? note "Warning checks: a mismatch warns, the run continues"

    Regularizations and thresholds perturb the trained regime rather than redefine it: IGM
    issues a `UserWarning` and proceeds. Validate against an identity-mapping run before
    trusting the results.

    | Config path | Value in the bundled artifacts |
    |---|---|
    | `physics.sliding.regularization` | `1e-10` |
    | `physics.viscosity.regularization` | `1e-5` |
    | `physics.thr_ice_thk` | `0.1` m |
    | `physics.max_sr` | `1e+20` |

---

## Troubleshooting

**`Incompatible emulator artifact: ...`**
: Hard-checked settings differ from those of the artifact; the message lists each path with
  both values. Change your configuration to match the artifact, not the other way around.

**`Missing emulator artifact settings: ...`**
: The artifact does not store all the settings that IGM checks, so it is not loaded. Train a
  new one.

**`UserWarning: Emulator artifact training differences: ...`**
: A soft-checked regularization or threshold differs; the run continues. Validate against an
  identity-mapping run before trusting the output.

**`Loading old-format pretrained emulator.`**
: Expected when `pretrained_path` names a [legacy `pinnbp` emulator](#appendix-legacy-pinnbp-emulators)
  (a folder holding `model.h5` and `fieldin.dat`), of which only the input names are validated.

**`network.pretrained is true but network.pretrained_path is empty`**
: `pretrained: true` needs `pretrained_path`: a bundled DahuNet artifact or legacy `pinnbp`
  folder, or the path to your own emulator.

**`Missing Keras emulator artifact '<...>', looked for: ...`**
: `pretrained_path` matches neither a `.keras` artifact nor a legacy emulator folder; the
  message lists the paths tried. Check the name (bundled emulators are listed
  [above](#available-pretrained-emulators) and in the
  [appendix](#appendix-legacy-pinnbp-emulators)) or the path.

**`No pretrained emulator selected. Starting from scratch.`**
: `pretrained: false`: you are training a network online, not using the offline emulator.

**Velocities look plausible but the glacier evolves strangely**
: Check that retraining is disabled (`nbit_init` and `retrain_freq` both `0`) and that your
  domain is inside the [validity envelope](#validity-envelope), especially the grid spacing,
  which is not validated.

---

## Background

### Three ways to get a velocity field

The `iceflow` module always minimizes the *same* discretized Blatter–Pattyn energy
$\mathcal{J}_H$, over the parameters of a mapping $\mathcal{M}$ that produces the velocity
degrees of freedom:

$$
\boldsymbol{\theta}^{*} = \arg\min_{\boldsymbol{\theta}}\;
\mathcal{J}_H\!\left[\mathcal{M}(\boldsymbol{\theta};\mathbf{Z}_H)\right],
\qquad
\mathbf{U}_H = \mathcal{M}(\boldsymbol{\theta}^{*};\mathbf{Z}_H).
$$

The three setups differ in **what $\boldsymbol{\theta}$ is** and **how often it is
re-optimized** during a run; two of them share `mapping: network`, which makes them easy to
confuse.

| | Network trained online | Pretrained emulator | Classical solver |
|---|---|---|---|
| Config | `mapping: network`<br>`network.pretrained: false` | `mapping: network`<br>`network.pretrained: true`<br>`network.pretrained_path: dahunet_mini.keras` | `mapping: identity`<br>`optimizer: cg_newton`<br>`retrain_freq: 1` |
| $\boldsymbol{\theta}$ is | network weights | network weights | the velocity field itself |
| Optimized during the run? | **Yes**, every `retrain_freq` steps | **No**, weights frozen | **Yes**, every `retrain_freq` steps (1 for a reference) |
| Number of unknowns | fixed (network size) | fixed (network size) | grows with domain size |
| Needs training data? | no (self-supervised on $\mathcal{J}_H$) | already trained, offline | no |
| Accuracy | good, but depends on optimizer settings | fixed; good inside the training regime | reference solution |
| Cost per step | intermediate | lowest (one forward pass) | highest |
| Role | general-purpose solver | cheap drop-in for mountain glaciers | ground truth / verification |

The network trained online is re-fitted to the glacier at hand, at the cost of settings to
tune and validate (`retrain_freq`, `nbit`, learning rates); it is the Deep Ritz method adapted
to ice flow [@E2018; @Jouvet2023b]. A pretrained emulator needs neither solve nor optimizer
settings, but **cannot specialize itself** to a state it handles poorly: it relies on the state
being inside its training distribution, hence the [validity envelope](#validity-envelope). The
classical solver (`mapping: identity`) solves in the full discrete velocity space: it generated
every training target of the emulators, and is the reference to validate a new setup against.

### How the emulators were trained

The DahuNet emulators were trained once, offline, on a synthetic catalog of **347,751
higher-order velocity solutions** computed with IGM. Synthetic glaciers were grown on mostly
ice-free mountain topography in five regions, over a wide range of grid spacings, ice
rheologies, basal resistances and climate histories; every target was then recomputed with the
**identity mapping**, so that the emulator fits reference solutions, not another network's
output. The training combined a supervised velocity misfit with a variational penalty on the
same discretized energy; the accompanying paper describes the catalog, the architecture, this
hybrid objective and the validation. To train your own emulator with the same machinery, use
the [`pretraining`](../modules/assimilations/pretraining.md) module.

---

## Citation

If you use any of the pretrained DahuNet emulators, please cite their paper and the IGM model
paper [@Rosier2026; @Jouvet2026]; [Citing IGM](../about/cite.md) gathers their BibTeX entries.

??? note "BibTeX"

    {% raw %}
    ```bibtex
    @article{DahuNet,
      author  = {Rosier, Sebastian H. R. and Gregov, Thomas and Jouvet, Guillaume and Vieli, Andreas},
      title   = {Cheap and accurate higher-order ice flow emulator for mountain glaciers},
      journal = {EGUsphere [preprint]},
      year    = {2026},
      doi     = {10.5194/egusphere-2026-5523},
    }
    ```
    {% endraw %}

---

## Appendix: legacy `pinnbp` emulators

Older `pinnbp` emulators are still bundled and **fully supported** [@Jouvet2023b], but none
of the DahuNet guidance above (bundled artifacts, compatibility checks, validity envelope,
offline recipe) applies to them. They are selected by name, like the DahuNet artifacts:

```yaml
processes:
  iceflow:
    physics:
      sliding:
        u_ref: 1.0            # legacy emulators use the u_ref = 1 convention
        tau_ref: 0.0464       # basal shear stress at u_ref = 1 m/yr (former slidingco)
    numerics:
      Nz: 10                  # must match the emulator (here 10 layers)
      vert_spacing: 4.0       # must match the emulator
    mapping: network
    network:
      pretrained: true
      pretrained_path: pinnbp_10_4_cnn_16_32_2_1_a
```

The bundled folders are named

```
pinnbp_{Nz}_{vert_spacing}_{architecture}_{nb_layers}_{nb_out_filter}_{...}_{a|e}
```

where the trailing letter is `e` for a Legendre vertical basis and `a` otherwise. Pick the
folder whose `Nz`, `vert_spacing` and vertical basis match your `numerics` settings. The only
`e` folder shipped, `pinnbp_5_4_cnn_16_32_2_1_e`, has no `fieldin.dat` and cannot be loaded:
all the usable bundled legacy emulators use the Lagrange basis (`a`). A folder of your own
holding `model.h5` and `fieldin.dat` works the same way (a relative path is looked up in the
directory `igm_run` is launched from).

Legacy emulators predate the compatibility metadata, so **none of the
[checks above](#what-you-must-not-change-and-why) apply to them**: IGM only checks that the
input names in `fieldin.dat` match your inputs, and warns if `physics.sliding.u_ref` is not 1.
Matching the physics and discretization they were trained under is entirely your
responsibility. Their friction input is **`slidingco`** (`thk usurf arrhenius slidingco dX`),
matched to `tau_ref` in your inputs: it belongs to the legacy friction parametrization (the
basal shear stress at 1 m yr⁻¹), so set `physics.sliding.u_ref: 1.0` and `tau_ref` accordingly
(e.g. 0.0464); see the [v3.1 → v3.2 migration guide](../about/transition-IGM-3.1-to-3.2.md).

!!! danger "Legacy emulators expect to be retrained"

    `pinnbp` emulators are *pretrained starting points* for online retraining, not frozen
    mappings. Do **not** apply the `nbit: 0` / `retrain_freq: 0` recipe above to them: frozen,
    they are substantially less accurate than retrained. Leave retraining enabled.
