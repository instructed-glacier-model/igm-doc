# Module `plot2d`

!!! info "Brief summary"

    The `plot2d` output module plots the 2D field `var` (by default the depth-averaged speed `velbar_mag`, in m yr⁻¹) in plan view over the bedrock, where there is ice, with matplotlib. It draws the plot at the start, every `processes.time.save` years and at the end of the run, and saves it as a PNG file in the run folder or shows it live. It runs after the processes at each time step: `outputs: [local, plot2d]`.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local, plot2d]

outputs:
  plot2d:
    var: thk
    var_max: 500.0             # m
```

The run folder then holds one plot per save, named after the field and the time, from `thk-2000.0.png` to `thk-2100.0.png`.

## Display

The color scale goes from 0 to `var_max`; for `velbar_mag`, it is logarithmic from 1 to `var_max`. With `live: true`, the plot is shown during the run instead of being saved: in an interactive matplotlib window with `editor: vs` (default, e.g. from VS Code), or as an inline image through IPython with `editor: sp` (e.g. in Spyder). When the [`particles`](../processes/particles.md) module runs, the particles are drawn on the plot (`particles: true`).

## Parameters

{% set module_path = 'outputs/plot2d' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov.
