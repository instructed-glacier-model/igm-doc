# Module `bmb`

!!! info "Brief summary"

    The `bmb` module computes the basal mass balance `bmb` (m ice eq. yr⁻¹, positive for a gain, like `smb`), which [`thk`](thk.md) adds to the surface mass balance when `bmb` runs: $\partial_t h + \nabla\cdot(h\,\bar{\mathbf{u}}) = \mathrm{smb} + \mathrm{bmb}$. Under floating ice exposed to the ocean, `bmb` is minus the sub-shelf melt rate of a melt law, most of which read the ocean properties of the [`ocean`](ocean.md) module; under grounded ice, it is minus the basal melt rate of [`enthalpy`](enthalpy.md), if it runs. It goes after `ocean` and `iceflow` and before `thk`, e.g. `[ocean, iceflow, calving_rate, bmb, time, thk]` for a marine glacier.

The module is part of IGM's extension to marine and lake-terminating glaciers [@Gregov2026b].

{{ render_module_io("bmb") }}

## Usage

A marine glacier with the ISMIP6-like quadratic melt, from the default ocean profile of `ocean` (for the flotation and the calving front, see [Marine and lake termini](thk.md#marine-and-lake-termini)):

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [ocean, iceflow, bmb, time, thk]

inputs:
  local:
    water_level:
      include: true
      value: 0.0               # m

processes:
  iceflow:
    physics:
      energy_components: [viscosity, gravity, sliding, floating]
      sliding:
        use_mask_gr: true      # no basal friction under floating ice
      water_density: 1028.0    # kg/m3, sea water
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level]
  thk:
    ratio_density: 0.8852      # 910 / 1028
  bmb:
    method: quadratic
    quadratic:
      averaging: shelf
      gamma0: 1.4477e+4        # m/yr
    grounding_line:
      treatment: pmp
```

The melt laws that read the ocean take the ice and water densities of `iceflow`, and warn if `water_density` is below 1020 kg m⁻³ (sea water is about 1028 kg m⁻³); `thk.ratio_density` must be the same density ratio (checked at initialization). To check the melt, save `shelf_melt_rate` (the melt rate of the law under the ice shelves, positive for melt) and `grounded_fraction` with an output module.

## Melt laws

`method` selects the sub-shelf melt rate $m$ (m ice eq. yr⁻¹, positive for melt):

- **`zero`**: no ocean melt.
- **`prescribed`** (default): `prescribed.form` selects a uniform rate (`constant`, `prescribed.value`, 0 by default: no melt), a 2-D state variable from the inputs (`field`, named by `prescribed.field`), or the MISMIP+ Ice1 melt (`mismip_plus`) [@AsayDavis2016]: $m = \Omega \tanh(H_c/H_0)\,\max(z_0 - z_d, 0)$, with $H_c$ the water-column thickness and $z_d$ the ice draft.
- **`quadratic`**: the quadratic thermal-forcing law $m = \gamma_0 \left(\frac{\rho_w c_o}{\rho_i L}\right)^2 (\mathrm{TF} + \delta T)\,|\langle \mathrm{TF}\rangle + \delta T|$, with the thermal forcing TF at the ice base, the offset $\delta T$ (`quadratic.delta_T`) and $\langle \mathrm{TF}\rangle$ given by `quadratic.averaging`: `local` (TF itself), `shelf` (mean over each ice shelf) or `basin` (mean over the shelves of each basin of the `basins` input field), the last being the ISMIP6 non-local form [@Jourdain2020]. With `water_equivalent: true` (the default), $\gamma_0$ gives a melt in m w.e., as in ISMIP6, converted to ice.
- **`pico`**: the box model PICO [@Reese2018] (see the note below).
- **`picop`**: the box properties of PICO combined with a plume melt, as in PICOP [@Lazeroms2018; @Pelle2019].
- **`plume`**: the buoyant-plume melt, with the ocean temperature and salinity averaged over the base of each shelf [@Lazeroms2019].

`quadratic`, `pico`, `picop` and `plume` need the `ocean` and `iceflow` processes. `picop` and `plume` also carry the depth of the grounding line feeding each shelf node along the ice flow (published as `grounding_line_depth`, iterated as set by `grounding_line_depth.*`).

The law is evaluated every `update_freq` years (0: every step); the geometry, the grounding-line weights and `bmb` are updated every step. The rate is multiplied by `melt_enhancer`, and negative rates (refreezing) are set to zero unless `allow_refreezing: true`. With `ocean_connected_only: true` (the default), only floating ice connected through water to the open ocean melts (to a domain side with a `zero` thickness boundary, or else to the ice-free water), not ice over subglacial lakes.

??? note "PICO"
    Each ice shelf is divided into up to `pico.n_boxes` boxes, by the distances to the grounding line and to the calving front. The ocean water of the continental shelf (the ice-free ocean whose bed is above `continental_shelf_depth`, averaged over each basin of the `basins` input field if there is one) enters the first box, at the grounding line, and flows through the boxes with the overturning strength $C$ (`overturning`) and the heat-exchange velocity $\gamma_T$ (`gamma_T`); the freezing point is the PICO form $T_f = aS + b - cp$, with $p$ the pressure at the ice base (`pico.freezing_point`). A shelf that reaches `reference_distance` from the grounding line has `n_boxes` boxes, a smaller one fewer; with 0 (the largest distance in the domain), the largest shelf always has `n_boxes` boxes, so set it on regional domains. Grounded areas smaller than `maximum_ice_rise_area` (km², 0 by default) are ice rises rather than grounding line, as in PISM. The box numbers are published as `pico_box`.

## Grounding line

Across the grounding line, the grounded and ocean melts are weighted by the floating fraction $f$ of each node's cell, estimated by sampling the bilinear flotation function `grounding_line.sub_samples` times per direction in each quarter of the cell (the grounded fraction $1 - f$ is published as `grounded_fraction`):

$$
\mathrm{bmb} = -\left(g\, m_\mathrm{grounded} + w\, m_\mathrm{ocean}\right) \quad \text{where there is ice, 0 elsewhere,}
$$

with the weights $w$ and $g$ set by `grounding_line.treatment` [@Seroussi2018; @Leguy2021]: **`nmp`** (default) no ocean melt in the cells crossed by the grounding line ($w = 1$ only where $f = 1$, $g = 1 - f$), **`fmp`** full ocean melt in every cell containing floating ice ($w = 1$ where $f > 0$, $g = 1 - w$), **`pmp`** each melt in proportion to its area ($w = f$, $g = 1 - f$).

## Grounded ice

Under grounded ice, `bmb` is minus `basal_melt_rate` of [`enthalpy`](enthalpy.md) when `include_grounded_melt: true` (the default), and 0 without `enthalpy`. As `enthalpy` runs after `thk`, `bmb` uses its melt rate of the previous step. With `method: zero`, the module passes only this melt to `thk` (`bmb = -basal_melt_rate`), e.g. on a land-terminating glacier.

## Parameters

{% set module_path = 'processes/bmb' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("bmb") }}
