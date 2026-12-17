# Module `write_vtp`

!!! info "Brief summary"

    The `write_vtp` output module writes 2D fields on the triangulated ice surface to VTK PolyData (`.vtp`) files, for 3D visualization in ParaView or other VTK-based software. It writes each field listed in `vars_to_save` at the start, every `processes.time.save` years and at the end of the run, and the trajectories of the [`particles`](../processes/particles.md) module when it runs. It needs the [`time`](../processes/time.md) module and runs after the processes at each time step, usually with [`local`](local.md): `outputs: [local, write_vtp]`.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local, write_vtp]

outputs:
  write_vtp:
    vars_to_save: [thk, usurf, velbar_mag, velsurf_mag]
```

The folder `vtp` of the run folder then holds one file per field and save, e.g. `vtp/thk-002000.vtp`, to open in ParaView.

## Files

Each field is written on the ice surface, with `usurf` as elevation, to `vtp/<name>-<year>.vtp`, the year being rounded down to an integer. The bedrock surface is written once, at the start, to `vtp/topg.vtp`. With the `particles` process, the particles and their attributes go to `trajectories/traj-<year>.vtp`. The folders `vtp` and `trajectories` are created, or emptied, at the start of the run.

The module needs the optional `pyvista` package (`pip install pyvista`).

## Parameters

{% set module_path = 'outputs/write_vtp' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov.
