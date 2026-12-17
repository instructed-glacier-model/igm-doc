# Module `load_ncdf`

!!! info "Brief summary"

    The `load_ncdf` input module loads every variable of the NetCDF file `input_file` of the data folder (`core.folder_data`) as the state variable of the same name, and completes the missing fields as [`local`](local.md) does (`topg` or `usurf` from `thk`, the water level). It runs once, before the processes are initialized: `inputs: [load_ncdf]`.

!!! warning "Deprecated"
    Use the [`local`](local.md) module, which reads the same files and is maintained; `load_ncdf` still works but gets no new features. In `local`, `input_file` is `filename`, the crop bounds are `crop.xmin`, `crop.xmax`, `crop.ymin` and `crop.ymax` (without a `crop` switch), the ice mask options are `icemask.include`, `icemask.shapefile` and `icemask.invert`, and `coarsening.ratio` averages the cells instead of keeping every n-th one.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [load_ncdf]
  - override /processes: [smb, iceflow, time, thk]

inputs:
  load_ncdf:
    input_file: input.nc
```

If the file has a time dimension, e.g. the output of a previous run, only the record at `time` is read: by default `processes.time.start`, or the first record without the `time` module. The grid can be coarsened by `coarsen` (`method_coarsen`: `skipping` keeps every n-th cell, `cubic_spline` interpolates) and cropped to `xmin`, `xmax`, `ymin` and `ymax` with `crop: True`; both fail on a file with a `time` or `z` variable, which [`local`](local.md) reads. The ice mask (`icemask_include`, `icemask_shapefile`, `icemask_invert`) and the water level (`water_level`) work as in [`local`](local.md).

## Parameters

{% set module_path = 'inputs/load_ncdf' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, A. Henz (icemask add-on).
