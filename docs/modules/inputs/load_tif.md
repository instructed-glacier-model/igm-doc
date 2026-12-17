# Module `load_tif`

!!! info "Brief summary"

    The `load_tif` input module loads every `.tif` file of the data folder (`core.folder_data`) as the state variable named after the file (`topg.tif` gives `topg`), and completes the missing fields as [`local`](local.md) does (`topg` or `usurf` from `thk`); the domain has no ocean. It runs once, before the processes are initialized: `inputs: [load_tif]`.

!!! warning "Deprecated"
    Use the [`local`](local.md) module with `type: tif`, which reads the same files and is maintained; `load_tif` still works but gets no new features. In `local`, the crop bounds are `crop.xmin`, `crop.xmax`, `crop.ymin` and `crop.ymax` (without a `crop` switch), the ice mask options are `icemask.include`, `icemask.shapefile` and `icemask.invert`, and `coarsening.ratio` averages the cells instead of keeping every n-th one.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [load_tif]
  - override /processes: [smb, iceflow, time, thk]
```

The grid can be coarsened by keeping every `coarsen`-th cell, and cropped to `xmin`, `xmax`, `ymin` and `ymax` with `crop: True`. The ice mask (`icemask_include`, `icemask_shapefile`, `icemask_invert`) works as in [`local`](local.md). The raster profile of the files is kept, so that the [`write_tif`](../outputs/write_tif.md) output module writes its files in the same format; do not combine this with coarsening or cropping, as the files would keep the size and extent of the input files.

## Parameters

{% set module_path = 'inputs/load_tif' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, A. Henz (icemask add-on).
