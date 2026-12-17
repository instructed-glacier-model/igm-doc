# Module `live_dashboard`

!!! info "Brief summary"

    The `live_dashboard` output module shows the run in a window that is updated during the simulation: the ice thickness, the surface speed, and the time series of the equilibrium line altitude (ELA) and of the ice volume. It updates every `update_freq` saves (set by `processes.time.save`), in plan view with matplotlib (`mode: "2d"`, default) or in 3D with PyVista (`mode: "3d"`). It needs the [`time`](../processes/time.md) module and runs after the processes at each time step: `outputs: [local, live_dashboard]`.

!!! warning "Remote servers (SSH)"
    The window needs a display, which a server reached by plain SSH (e.g. a GPU cluster) does not have: the module then switches to headless mode, with a warning, and saves each update as a PNG frame, `dashboard_<year>.png` (e.g. `dashboard_002000.png`), in the run folder; the 3D mode falls back to 2D. To get the window, connect with X forwarding (`ssh -X`), which can be slow over a network; otherwise set `headless: true` and look at the frames.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local, live_dashboard]

outputs:
  live_dashboard:
    thk_max: 500.0             # m
    vel_max: 300.0             # m/yr
```

A window opens at the start of the run and is redrawn at each save.

## 2D mode

A plan view with three panels:

- **Ice thickness** (left), over the hillshaded bedrock; the color scale goes up to `thk_max`.
- **Surface velocity** (right; the depth-averaged velocity if the surface velocity is unavailable), on a log scale from 1 to `vel_max`, with the ice margin.
- **Time series** (bottom): the ELA (left axis) and the ice volume (right axis). A line above it shows the time step, the ice volume and area, the maximum speed and the wall time.

With the [`smb`](../processes/smb.md) module and `method: simple`, the ELA is the prescribed one, shown from the start as a dashed line. Otherwise, it is estimated at each update as the mean surface elevation where |SMB| < 0.5 m yr⁻¹ and the ice is thicker than 1 m.

The figure is `figsize[0]` inches wide, and its height follows the aspect ratio of the domain. `save_frames: true` also saves each update as a PNG frame, as in headless mode. The window needs `matplotlib` with the `TkAgg` backend (`tkinter`); without it, the module switches to headless mode.

## 3D mode

The ice surface, colored by the surface speed (up to `vel_max`), over a semi-transparent bedrock, with the time, a few statistics (ice volume and area, maximum speed, time step, wall time) and the ELA and volume time series in an inset. The view can be rotated and zoomed during the run. The window size is `window_size` (in pixels), and the mode needs the optional `pyvista` package (`pip install pyvista`).

## Parameters

{% set module_path = 'outputs/live_dashboard' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov.
