# Module `glerosion`

!!! info "Brief summary"

    The `glerosion` module lowers the bed topography `topg` (m) by glacial erosion, at the rate $\dot{e} = K\,|\mathbf{u}_\mathrm{b}|^{\,l}$ (m yr⁻¹), a power of the basal sliding speed $|\mathbf{u}_\mathrm{b}|$ (m yr⁻¹) given by [`iceflow`](iceflow/index.md), with $K$ = `cst` and $l$ = `exp` [@Herman2015]. Every `update_freq` years, it lowers `topg` by $\dot{e}$ times the time elapsed since the last update, and sets the ice surface `usurf` to `topg + thk` (grounded ice). It needs the `time` module and runs after [`thk`](thk.md): `[smb, iceflow, time, thk, glerosion]`.

{{ render_module_io("glerosion") }}

## Usage

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk, glerosion]

processes:
  glerosion:
    update_freq: 10.0          # yr
    cst: 2.7e-7                # m^(1-exp) yr^(exp-1)
    exp: 2.0
```

The saved bed `topg` is lowered where the ice slides, most where it slides fastest.

## Erosion law

The defaults of `cst` and `exp` are those of Herman et al. (2015). The erosion rate is computed from the sliding speed at the time of the update and applied to the whole interval since the previous one: keep `update_freq` short compared with the time over which the sliding speed changes.

## Parameters

{% set module_path = 'processes/glerosion' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("glerosion") }}
