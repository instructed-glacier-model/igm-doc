# Module `avalanche`

!!! info "Brief summary"

    The `avalanche` module moves ice down slopes steeper than the angle of repose `angleOfRepose` (30° by default), as gravitational avalanches do, so that the mass balance does not pile up ice on steep terrain. Every `update_freq` years, it redistributes the ice thickness `thk` (m) to the lower neighboring cells, conserving the ice volume, and sets the ice surface `usurf` to `topg + thk` (grounded ice). It needs the model time and runs after [`thk`](thk.md): `[smb, iceflow, time, thk, avalanche]`.

{{ render_module_io("avalanche") }}

## Usage

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk, avalanche]

processes:
  avalanche:
    update_freq: 5.0           # yr
    angleOfRepose: 30.0        # degrees
```

Maps of the saved `thk` show the ice moved from slopes steeper than `angleOfRepose` to the cells below them.

## Redistribution

Each update repeats the same pass. In every cell with at least 0.1 m of ice, the elevation drop of the surface `topg + thk` towards the lower neighbors (combining the x and y directions) is compared with $\Delta x \tan(\texttt{angleOfRepose})$; a third of the excess is removed from the cell and shared among its lower neighbors in proportion to their elevation drops. When this excess, averaged over all grid cells, falls below `stop_redistribution_thk` (m), the whole remaining excess is moved in a last pass and the update ends; otherwise it ends after 301 passes.

## Parameters

{% set module_path = 'processes/avalanche' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("avalanche") }}
