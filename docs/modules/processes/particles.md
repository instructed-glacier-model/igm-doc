# Module `particles`

!!! info "Brief summary"

    The `particles` module seeds virtual particles in the ice and moves them with the velocity of the [`iceflow`](iceflow/index.md) module, to trace flow paths and the time spent in the ice. It goes after `thk`, e.g. `[smb, iceflow, time, thk, particles]`, and writes the particles at every save time to the folder `trajectories/`. With the default 3D tracking, the ice flow must also compute the vertical velocity. To track particles over ice-free terrain too (e.g. rock debris), add the [`rockflow`](rockflow.md) module before `particles`.

{{ render_module_io("particles") }}

## Usage

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk, particles]

processes:
  iceflow:
    vertical_velocity:
      enabled: true          # needed by tracking.method: 3d
  particles:
    seeding:
      frequency: 10.0        # yr
      density: 0.2           # one seed every 5 cells in x and y
```

The status line printed during the run shows the number of particles (# Particles); the trajectories are written as described in [Output](#output).

## Tracking methods

Both methods move the particles horizontally with the ice-flow velocity at their position, interpolated bilinearly in the plane and at their relative height in the ice column. `tracking.method` sets the vertical motion:

- **`3d`** (default): the particles move with the vertical velocity `W`, computed by `iceflow` when `processes.iceflow.vertical_velocity.enabled: true` (IGM stops otherwise).
- **`simple`**: the relative height of the particles in the ice column (0 at the bed, 1 at the surface) changes with the surface mass balance only: the particles sink where it is positive and rise where it is negative.

## Seeding and removal

With `seeding.method: accumulation` (default), particles are seeded at the surface of the accumulation area (ice thicker than 1 m and positive SMB) every `seeding.frequency` years, on a regular subset of the grid set by `seeding.density` (0.2: one cell in 5, in x and in y). With `seeding.method: all`, the whole ice volume is seeded at the first time step, in layers `seeding.height` apart; later seedings add particles at the surface where the accumulation `dt × smb`, summed over the seeding steps only, exceeds `seeding.height`, so use `seeding.frequency: 0` (every step) with this method. To seed from your own map, see [Overriding a module](../user_modules.md#overriding-a-module).

With `removal.method: ablation`, the particles that have returned to the ice surface (relative height 1) are removed; by default, no particle is removed.

## Output

At every save time (`processes.time.save`), the particles are written to the folder `trajectories/` of the run (emptied at the start), one file `traj-<time>.csv` each, with the columns

```
Id, x, y, z, rh, t
```

i.e. the particle number, its position (m, in the grid coordinates), its relative height `rh` and the time `t`. With `output.add_topography: true` (default), the bed is written once to `topg.csv`, and the ice surface at each save time to `usurf-<time>.csv`.

`output.add_fields` lists further fields carried by each particle: `weight`, `englt` (the time spent below the ice surface, in years) and `velmag` (the 3D speed, m yr⁻¹). They are not in the CSV files: the [`write_vtp`](../outputs/write_vtp.md) output writes them, with all the other fields of the particles, to `trajectories/traj-<year>.vtp`. With `weight`, the weights of the particles at the ice surface are also summed in each grid cell, in `weight_particles`, which the [`local`](../outputs/local.md) output can save.

??? note "Faster interpolation and writing on NVIDIA GPUs"
    By default, the velocity is interpolated at the particle positions in TensorFlow (`tracking.library: tensorflow`), on CPU or GPU, with no extra dependency. Two optional kernels serve very large numbers of particles on NVIDIA GPUs: `cuda`, the compiled TensorFlow custom op `interpolate_2d.so` with its CUDA sources in `igm/processes/particles/interpolate_2d/` (in the igm repository, not in the pip package), and `cupy`, a Numba CUDA kernel that needs `cupy` and `numba`. The files are written with NumPy by default (`output.library: numpy`, CSV only); `output.library: cudf` uses RAPIDS GPU dataframes, with `cudf` and `cupy` installed, and writes `csv`, `feather` or `parquet` files (`output.format`).

## Parameters

{% set module_path = 'processes/particles' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("particles") }}
