# Module `subglacial_hydrology`

!!! info "Brief summary"

    The `subglacial_hydrology` module computes the basal effective pressure $N = p_i - p_w$, `effective_pressure` (MPa), used by the Budd, regularized Coulomb and Mohr–Coulomb sliding laws of the [`iceflow`](iceflow/index.md) module. With `mode: till_storage`, it also evolves the till water layer `h_water_till` (m of water), which the [`enthalpy`](enthalpy.md) module needs. It goes before `iceflow`, since the first ice-flow solve already needs $N$: `[smb, subglacial_hydrology, iceflow, time, thk]`. With the Weertman law (the default), $N$ does not enter the friction, and the module is needed only by the enthalpy.

{{ render_module_io("subglacial_hydrology") }}

## Usage

A marine glacier at sea level, with the Budd sliding law and a bed connected to the ocean. The ice flow reads $N$ from its inputs (with these sliding laws, IGM stops if `effective_pressure` is missing there), and needs the `floating` component and the water level, as in the [`thk`](thk.md#usage) module:

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, subglacial_hydrology, iceflow, time, thk]

inputs:
  local:
    water_level:
      include: true
      value: 0.0               # m

processes:
  subglacial_hydrology:
    mode: ocean_connected
  iceflow:
    physics:
      energy_components: [viscosity, gravity, sliding, floating]
      sliding:
        law: budd
        use_mask_gr: true      # no basal friction under floating ice
        N_ref: 1.0             # MPa
        q_exponent: 1.0
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level, effective_pressure]
```

To check it, list `effective_pressure` in `outputs.local.vars_to_save` of the [`local`](../outputs/local.md) output: $N$ equals the overburden pressure $\rho_i g h$ where the bed is above the water level, and drops to `N_min` where the ice nears flotation.

Till hydrology with the enthalpy and the Mohr–Coulomb sliding law; the till is fed by the basal melt rate computed by `enthalpy` at the end of the previous time step:

```yaml
# @package _global_

defaults:
  - override /processes:
    - climate
    - subglacial_hydrology     # before iceflow
    - iceflow
    - time
    - thk
    - enthalpy                 # basal melt rate, for the next till update
    - arrhenius

processes:
  subglacial_hydrology:
    mode: till_storage
    till_storage:
      h_water_till_max: 2.0    # m
      drainage_rate: 0.001     # m/yr
  iceflow:
    physics:
      sliding:
        law: mohr_coulomb
    inputs: [thk, usurf, arrhenius, tau_ref, dX, effective_pressure]
```

Saving `h_water_till` too shows the till filling up to `h_water_till_max` where the bed melts, and draining at `drainage_rate` elsewhere.

## Choosing a mode

`mode` selects how $N$ is computed, at initialization and at every time step; the densities $\rho_i$, $\rho_w$ and the gravity $g$ are those of `iceflow.physics`.

- **`ocean_connected`** (default): $N = \rho_i g h - \rho_w g \max(w - b,\, 0)$, with the water level $w$ (`water_level`) and the bed elevation $b$ (`topg`): the basal water is connected to the ocean or a proglacial lake, for marine and lake-terminating glaciers. Without a water level (see the [`local`](../inputs/local.md) input module), $N$ is the full overburden pressure.
- **`percentage`**: $N = (1 - \texttt{percentage})\,\rho_i g h$, a fixed fraction of the overburden pressure.
- **`constant_one`**: $N = 1$ MPa everywhere. With the Budd law and `N_ref: 1`, the friction is that of the Weertman law: a sanity check.
- **`from_input`**: `effective_pressure` is read from the inputs (e.g. an inversion product) and kept as it is.
- **`till_storage`**: till hydrology [@Bueler2015]: the till water layer `h_water_till` evolves at every time step, and $N$ follows from it (see below). The [`enthalpy`](enthalpy.md) module needs this mode.

In the first three modes, $N$ is at least `N_min` (1 kPa by default), which avoids the singularity of the sliding laws at $N \to 0$.

## Till hydrology (`mode: till_storage`)

At every time step, the module first integrates the till water equation

$$W^{n+1} = \text{clip}\!\left(W^n + \Delta t \left(\frac{\rho_i}{\rho_w}\,\dot{m}_b - d_r\right),\; 0,\; W_{\max}\right),$$

where $\dot{m}_b$ is the basal melt rate `basal_melt_rate` (m ice yr⁻¹) of the enthalpy, converted to water with the density `till_storage.water_density`, $d_r$ is the drainage rate `till_storage.drainage_rate`, and $W_{\max}$ the till capacity `till_storage.h_water_till_max`. The till is empty where there is no ice on land, and full ($W = W_{\max}$) under floating ice and in the ice-free ocean, as in PISM.

The saturation $s = W / W_{\max}$ then gives the effective pressure, by the parameterization of Tulaczyk et al. (2000):

$$N = \min\!\left(p_i,\; N_\text{ref} \left(\frac{\delta\, p_i}{N_\text{ref}}\right)^s 10^{e_\text{ref}(1-s)/C_c}\right),$$

with the overburden pressure $p_i = \rho_i g h$ and the parameters `till_storage.N_ref`, `delta`, `e_ref` and `C_c`: $N = \delta\,p_i$ for a saturated till ($s = 1$), and it rises, up to $p_i$, as the till drains.

## Parameters

{% set module_path = 'processes/subglacial_hydrology' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("subglacial_hydrology") }}
