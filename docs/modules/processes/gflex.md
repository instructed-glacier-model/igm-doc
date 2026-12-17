# Module `gflex`

!!! info "Brief summary"

    The `gflex` module computes the isostatic deflection of the lithosphere under the weight of the ice, modeled as an elastic plate, with the [gFlex](https://github.com/awickert/gflex) package [@Wickert2016]. Every `update_freq` years, it sets the bed topography `topg` (m) to its initial value plus the deflection, so that the bed subsides under the ice, and the ice surface `usurf` to `topg + thk` (grounded ice). It needs the `time` module and runs after [`thk`](thk.md): `[smb, iceflow, time, thk, gflex]`.

{{ render_module_io("gflex") }}

## Usage

gFlex is not installed with IGM: `pip install gflex`.

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk, gflex]

processes:
  gflex:
    update_freq: 100.0         # yr
    default_Te: 50000.0        # m
    dx: 1000.0                 # m
```

The saved bed `topg` subsides under the ice every `update_freq` years.

## Elastic thickness and grid

The elastic thickness of the plate is the field `Te` (m) when the input file provides it (e.g. through the [`local`](../inputs/local.md) input module), and `default_Te` everywhere otherwise.

The flexure is computed on a grid of spacing `dx`: on a finer IGM grid, the load is resampled to `dx` and the deflection interpolated back. Set `dx` to the IGM grid spacing or coarser; a finer `dx` is not supported. The plate has zero deflection and zero slope on the four sides of the domain; `pad: true` extends the domain by one flexural wavelength (computed from the mean `Te`), without load, to keep these boundaries away from the ice.

gFlex runs on the CPU (NumPy and SciPy). With infrequent updates and a coarse `dx`, its cost remains small.

??? note "Fixed constants"
    The load is $\rho_\mathrm{i}\, g\, h$ with $\rho_\mathrm{i}$ = 917 kg m⁻³ and $g$ = 9.81 m s⁻². The plate has a Young's modulus of 100 GPa and a Poisson's ratio of 0.25, over a mantle of density 3300 kg m⁻³, and the depression is not filled (infill density 0). gFlex solves the flexure by finite differences with a direct solver. The deflection is the equilibrium response to the current load: the mantle has no relaxation time. The initial bed is `usurf - thk` at initialization.

## Parameters

{% set module_path = 'processes/gflex' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("gflex") }}
