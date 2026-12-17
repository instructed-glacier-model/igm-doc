# Module `enthalpy`

!!! info "Brief summary"

    The `enthalpy` module computes the **thermal state** of the ice: its temperature, and its water content where it is temperate. It solves one equation for the **enthalpy**, valid in cold and temperate ice alike [@Aschwanden2012], heated by the deformation and the basal friction given by the `iceflow` module. In turn, the temperature sets the softness of the ice (through `arrhenius`) and the water at the bed (through `subglacial_hydrology`).

The implementation is largely inspired by [PISM](https://www.pism.io/) and verified with published benchmarks [@Kleiner2015; @Wang2020]. The IGM model paper describes it further [@Jouvet2026], and the [tutorial](../../tutorials/enthalpy_dronbreen.md) applies it to the polythermal glacier Drønbreen.

{{ render_module_io("enthalpy") }}

## Usage

The enthalpy works with these processes, in this order:

```yaml
defaults:
  - override /processes:
    - climate                 # any module providing the monthly air temperature air_temp
    - subglacial_hydrology    # basal melt -> till water -> effective pressure
    - iceflow                 # velocity -> strain and frictional heating
    - time
    - thk                     # optional (fixed geometry without it); before enthalpy
    - enthalpy                # enthalpy E, basal melt rate
    - arrhenius               # temperature -> softness of the ice, for the next ice flow

processes:
  subglacial_hydrology:
    mode: till_storage        # the enthalpy needs the till water of this mode
  enthalpy:
    numerics:
      Nz: 20                  # levels of the thermal grid, packed towards the bed

outputs:
  local:
    vars_to_save: [thk, velsurf_mag, T, omega, T_pmp, basal_melt_rate]
```

The monthly air temperature `air_temp` (12 fields, in °C) can come from any climate module, such as [`climate`](climate.md). The sliding law of `iceflow` must be `weertman` (the default) or `mohr_coulomb`; with `mohr_coulomb`, add the effective pressure to the ice-flow inputs and keep `subglacial_hydrology` before `iceflow`:

```yaml
processes:
  iceflow:
    physics:
      sliding:
        law: mohr_coulomb
    inputs: [thk, usurf, arrhenius, tau_ref, dX, effective_pressure]
```

!!! tip "Checking a run"

    - The thermal state takes decades to centuries to adjust: start from a spin-up, or check that `T` no longer drifts.
    - Look at `T`, `omega` and `basal_melt_rate` at a few save times: cold ice should stay below `T_pmp`, and water should appear only where the ice is at the melting point.

## User guide

### What the module computes

Ice is either **cold**, below its pressure-melting point $T_\mathrm{pmp}$ and dry, or **temperate**, at the melting point and holding liquid water (the water content $\omega$). The enthalpy $E$ describes both with one field: below the melting point it measures the temperature, above it the water content. The module evolves $E$ on its own vertical grid, derives from it the temperature `T`, the water content `omega` and the melting point `T_pmp`, and computes the basal melt rate `basal_melt_rate`.

### Coupling with the other modules

The thermal state and the flow are coupled in a loop, hence the order of the processes:

1. [`iceflow`](iceflow/index.md) gives the velocity, hence the strain heating (deformation of the ice) and the frictional heating (sliding at its base).
2. [`enthalpy`](enthalpy.md) advects and diffuses this heat, and updates the enthalpy, the basal melt rate and the drainage of water to the bed.
3. [`arrhenius`](arrhenius.md) turns the temperature and the water content into the Arrhenius factor, which softens warm ice in the next ice-flow solve.
4. [`subglacial_hydrology`](subglacial_hydrology.md) (`mode: till_storage`) stores the basal melt water in the till and derives the effective pressure from it. This water weakens the bed with the `mohr_coulomb` sliding law, and tells the enthalpy whether the bed is wet or dry.

With [`thk`](thk.md), the geometry evolves, and `thk` must come before `enthalpy`; without it, the geometry stays fixed, as in the [Drønbreen tutorial](../../tutorials/enthalpy_dronbreen.md). The enthalpy computes the velocity of the ice across its own levels, so it does not need the [vertical velocity](iceflow/guide.md#vertical-velocity) of `iceflow`.

### Boundary conditions and forcing

- **Surface.** The surface temperature is the time mean of `air_temp`, plus `surface.T_offset`, capped at 0 °C.
- **Base, grounded ice.** The heat reaching the base is the geothermal heat flux `basal_heat_flux` (from the inputs, or `thermal.basal_heat_flux_ref`, 0.065 W m⁻² by default) plus the frictional heat. On a dry bed, it flows into the ice. On a wet bed (water in the till), the base is held at the melting point, and the difference between this heat and the heat conducted into the ice melts ice at the bed (or refreezes water, unless `solver.allow_basal_refreezing: false`).
- **Base, floating ice.** The base is at the freezing temperature of sea water (with the [`ocean`](ocean.md) module) or at the melting point of ice, as in PISM; `basal_melt_rate` is 0 there, and the melt under ice shelves is that of the [`bmb`](bmb.md) module.
- **Drainage.** Temperate ice holding more than 1 % water (`drainage.omega_threshold_1`) drains it to the bed, at a rate that grows with the water content (`drainage.omega_threshold_2`, `_3`), never below `drainage.omega_target`; the drained water adds to the basal melt rate (`drainage.drain_ice_column`).

### Resolution and cost

The thermal grid has its own `numerics.Nz` levels (10 by default), packed towards the bed by `numerics.vert_spacing`, where the cold–temperate transition and the strongest gradients usually sit; use 20 to 30 levels to resolve a temperate layer.

Most of the cost is in the vertical part of the update (heat sources, boundary conditions, vertical solve, drainage), which is stable for any time step. With `solver.vertical_update_freq` set to X > 0 years, the vertical part runs only every X years, over the time elapsed since its last update; in between, the enthalpy is only advected horizontally (at every time step) and the basal melt rate keeps its last value. The default, 0, updates both at every time step; a few years can make the enthalpy several times cheaper, as long as the forcing varies more slowly than that.

### Ice margins

Thin ice near the margins makes the thermal transport unreliable. In the thermal margin (columns that are ice-free, or next to ice thinner than `solver.margin_ice_thickness_limit`, 10 m by default), advection and strain heating are switched off and the ice only conducts heat. The temperature is also kept above `thermal.T_min` (173.15 K), a guard against numerical undershoots; keep it below any surface temperature.

### Outputs

`E` and `basal_melt_rate` are state variables, saved like any other. The derived variables `T`, `omega`, `T_pmp`, `E_pmp`, `T_pa` (pressure-adjusted temperature), `T_pa_b` (its basal value), `T_s` and `E_s` (at the surface) are computed only at save time, when listed in `vars_to_save`, and saved on the thermal grid, with its own vertical dimension. In a script, the same quantities are available from [`igm.processes.enthalpy`](https://github.com/instructed-glacier-model/igm/blob/main/igm/processes/enthalpy/__init__.py):

| Function | Returns |
| -------- | ------- |
| `compute_variables_enthalpy_state` | all the variables above, written into `state` |
| `compute_variables_enthalpy_np` | the same, as a dictionary of NumPy arrays, without modifying `state` |
| `compute_surface` | $E_\mathrm{s}$, $T_\mathrm{s}$: surface enthalpy and temperature |
| `compute_pmp` | $E_\mathrm{pmp}$, $T_\mathrm{pmp}$: pressure-melting point |
| `compute_temperature` | $T$, $\omega$: temperature and water content |
| `compute_pa` | $T_\mathrm{pa}$: pressure-adjusted temperature |

## Reference: model and numerics

### Enthalpy

With $T$ the temperature, $\omega$ the water content and $T_\mathrm{pmp}(p)$ the pressure-melting point given by the Clausius–Clapeyron relation (`thermal.beta`), ice is **cold** where $T < T_\mathrm{pmp}$ and $\omega = 0$, and **temperate** where $T = T_\mathrm{pmp}$ and $0 < \omega \le 1$. The enthalpy replaces the pair $(T, \omega)$:

$$
E =
\left\{
\begin{aligned}
&E_\mathrm{pmp} + c_\mathrm{i}\,(T - T_\mathrm{pmp}), & \quad \text{(cold ice)}\\
&E_\mathrm{pmp} + L\,\omega,& \quad \text{(temperate ice)}
\end{aligned}
\right.
$$

where $c_\mathrm{i}$ (`thermal.c_ice`) and $L$ (`thermal.L_ice`) are the specific heat capacity and the latent heat of ice. Each value of $E$ gives a unique $(T, \omega)$. The enthalpy is zero at the reference temperature $T_\mathrm{ref}$ (`thermal.T_ref`): $E_\mathrm{pmp} = c_\mathrm{i}(T_\mathrm{pmp} - T_\mathrm{ref})$.

### Governing equation

Energy conservation gives

$$
    \rho_\mathrm{i} \left(\dfrac{\partial E}{\partial t} + u\,\dfrac{\partial E}{\partial x} + v\,\dfrac{\partial E}{\partial y} + w\,\dfrac{\partial E}{\partial z}\right) = \dfrac{\partial}{\partial z} \left(K \,\dfrac{\partial E}{\partial z}\right) + \Phi - \rho_\mathrm{w} L D_\mathrm{w} (\omega),
$$

with the ice density $\rho_\mathrm{i}$, the water density $\rho_\mathrm{w}$, the ice velocity $(u, v, w)$, the strain heating $\Phi$ and the drainage function $D_\mathrm{w}$. The diffusivity is

$$
K =
\left\{
\begin{aligned}
&k_\mathrm{i}/c_\mathrm{i}, & \quad \text{(cold ice)}\\
&\epsilon\,k_\mathrm{i}/c_\mathrm{i},& \quad \text{(temperate ice)}
\end{aligned}
\right.
$$

with the thermal conductivity $k_\mathrm{i}$ (`thermal.k_ice`) and the ratio $\epsilon \ll 1$ of the temperate to the cold diffusivity (`thermal.K_ratio`).

At the base of grounded ice, the boundary condition depends on the thermal state of the base (cold or temperate) and on the till water (dry or wet), as in Fig. 5 of Aschwanden et al. (2012):

| Base | Condition |
|---|---|
| dry | heat flux $q_\mathrm{b}$: geothermal flux plus frictional heat |
| cold and wet | $E = E_\mathrm{pmp}$ |
| temperate and wet, cold ice above | $E = E_\mathrm{pmp}$ |
| temperate and wet, temperate ice above | no flux, $\partial E/\partial z = 0$ |

On a wet base, the basal melt rate is $(q_\mathrm{b} - q_\mathrm{i}) / (\rho_\mathrm{i} (1-\omega_\mathrm{b}) L)$, with $q_\mathrm{i}$ the heat conducted into the ice and $\omega_\mathrm{b}$ the basal water content. At the surface, $E = E_\mathrm{s}$, the enthalpy of ice at the surface temperature.

### Numerical scheme

The equation is solved on the terrain-following thermal levels $\zeta = (z-b)/H$ of the enthalpy grid, by operator splitting at each time step:

1. the horizontal advection, explicit (forward Euler) with a first-order upwind scheme, limited by the CFL condition;
2. the vertical advection and diffusion, implicit (backward Euler), solved in every column at once by the Thomas algorithm for tridiagonal systems, followed by the drainage.

The vertical advection uses the velocity of the ice across the thermal levels, $w_\mathrm{thermal} = H\,\mathrm{D}\zeta/\mathrm{D}t$, computed from the divergence of the ice flux between the bed and each level, consistently with the thickness update of `thk` (on a fixed geometry, the levels do not move). With `solver.correct_w_for_melt`, it also includes the basal melting.

## Parameters

{% set module_path = 'processes/enthalpy' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("enthalpy") }}
