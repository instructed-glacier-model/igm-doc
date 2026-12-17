# Module `calving_rate`

!!! info "Brief summary"

    The `calving_rate` module computes the calving rate `calving_rate` $c$ and the frontal melt rate `frontal_melt_rate` $m_\mathrm{cf}$ (both m yr⁻¹, ≥ 0) in a band of cells around the fronts of marine and lake-terminating glaciers. The calving front of [`thk`](thk.md) moves, normal to itself, at $\mathbf{u}\cdot\mathbf{n} - c - m_\mathrm{cf}$, and [`time`](time.md) includes $c + m_\mathrm{cf}$ in its CFL condition. It goes after `iceflow` and before `time` and `thk`: `[iceflow, calving_rate, time, thk]`.

!!! note
    The rates act only through the calving front of `thk`: without `thk.front.method: sub_grid` or `level_set` (`none` by default), they calve no ice, but still enter the CFL condition of `time`.

The module is part of IGM's extension to marine and lake-terminating glaciers [@Gregov2026b].

{{ render_module_io("calving_rate") }}

## Usage

An ice shelf calved by the von Mises law on a sub-grid front (the [marine example of `thk`](thk.md#usage) calves a tidewater glacier with the `water_depth` law, and [Marine and lake termini](thk.md#marine-and-lake-termini) describes the front):

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [iceflow, calving_rate, time, thk]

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
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level]
  thk:
    front:
      method: sub_grid
  calving_rate:
    law: von_mises
    von_mises:
      sigma_max_floating: 0.15 # MPa
      sigma_max_grounded: 1.0  # MPa
```

To check the calving, save `calving_rate` and `calved_thk` (from `thk`: the ice removed from each cell during the last step) with an output module: the rate is non-zero only around the fronts facing the open ocean.

## Calving laws

The calving rate $c$ is given by `law` (default `zero`):

| Law | Rate | Reference |
|-----|------|-----------|
| `zero` | $c = 0$ | - |
| `constant` | $c$ = `constant.value` | - |
| `water_depth` | $c = k\,\max(z_\mathrm{wl} - z_\mathrm{b}, 0)$, with $k$ = `water_depth.k` and $z_\mathrm{wl} - z_\mathrm{b}$ the water depth | [@Brown1982] |
| `eigen` | $c = K\,\max(\dot\varepsilon_1, 0)\,\max(\dot\varepsilon_2, 0)$ on floating ice, with $\dot\varepsilon_{1,2}$ the principal strain rates and $K$ = `eigen.K` | [@Levermann2012] |
| `von_mises` | $c = \lvert\mathbf{u}\rvert\,\sigma / \sigma_\max$, with the tensile von Mises stress $\sigma = \sqrt{3}\,B\,\dot\varepsilon_\mathrm{e}^{1/n}$ and $\sigma_\max$ = `von_mises.sigma_max_floating` or `sigma_max_grounded` | [@Morlighem2016] |
| `ice_speed` | $c = \max(f\,\lvert\mathbf{u}\rvert - W, 0)$, with $f$ = `ice_speed.factor` and $W$ = `ice_speed.front_velocity` | CalvingMIP-style |

The `water_depth` law is a tidewater-glacier law, applied wherever the front stands, floating ice included (on a uniform bed, it is the constant law). For `von_mises`, $\dot\varepsilon_\mathrm{e}^2 = \left(\max(\dot\varepsilon_1, 0)^2 + \max(\dot\varepsilon_2, 0)^2\right)/2$, the hardness $B = A^{-1/n}$ uses the ice-flow rate factor `arrhenius` and exponent $n$, and $\lvert\mathbf{u}\rvert$ is the ice speed at the last ice node, as in PISM and ISSM. With `ice_speed` and $f = 1$, the front moves at the velocity $W$ relative to the grid where the ice flows normal to it ($W = 0$: a stationary front, $W > 0$ an advance, $W < 0$ a retreat), e.g. to prescribe a retreat as in CalvingMIP.

Rules that prescribe the front position rather than a rate are options of the front itself: `thk.front.min_thickness` (a minimum front thickness) and `thk.front.fixed` (a fixed front).

??? note "Where the rate is defined"
    The front band covers the front cells on both sides of the front and `band` rings of cells beyond them, where the bed is below the water level. A law is evaluated on the ice nodes that carry velocity, and extended to the other cells of the band by the mean over their neighbors; the principal strain rates use one-sided differences that do not cross the front. The `ice_speed` law is instead evaluated on the whole band, with the ice speed extrapolated to the front. The rate is zero outside the band and, with `ocean_connected_only: true` (the default), at fronts that do not face the open ocean (holes and rifts enclosed in an ice shelf do not calve); it is capped at `max_rate`. With a `level_set` front, `band` must be at least `thk.front.level_set.band`.

## Frontal melt

`frontal_melt.method` adds a frontal (submarine) melt rate $m_\mathrm{cf}$ to the calving rate, in the front band: `none` (default), `constant` (`frontal_melt.value`) or `field` (the state variable named by `frontal_melt.field`, e.g. a variable of the input file).

## Parameters

{% set module_path = 'processes/calving_rate' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("calving_rate") }}
