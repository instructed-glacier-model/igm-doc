# Module `rockflow`

!!! info "Brief summary"

    The `rockflow` module extends the velocity field beyond the ice, so that the [`particles`](particles.md) module can track particles (e.g. rock debris) on ice-free terrain as well as in the ice. On ice-free cells (`thk` = 0), it replaces the 3D velocity `U`, `V` (m yr⁻¹) of [`iceflow`](iceflow/index.md) by the constant speed `flow_speed`, directed down the steepest slope of the surface `usurf`; ice-covered cells keep the velocity of the ice. It runs after `iceflow` and before `particles`: `[smb, iceflow, time, thk, rockflow, particles]`.

{{ render_module_io("rockflow") }}

## Usage

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk, rockflow, particles]

processes:
  iceflow:
    vertical_velocity:
      enabled: true            # for the default 3D particle tracking
  rockflow:
    flow_speed: 2.0            # m/yr
```

In the trajectory files of `particles`, the particles on ice-free terrain (relative height `rh` = 1) keep moving down the slope at `flow_speed`.

The module supports the `lagrange` (default), `molho` and `legendre` vertical bases of the ice flow (`iceflow.numerics.basis_vertical`). It changes only `U` and `V`: the depth-averaged velocity, and hence the transport of the ice thickness by [`thk`](thk.md), is not affected.

## Parameters

{% set module_path = 'processes/rockflow' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("rockflow") }}
