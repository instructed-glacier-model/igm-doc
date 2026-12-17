# Module `write_tif`

!!! info "Brief summary"

    The `write_tif` output module writes each 2D field listed in `vars_to_save` to its own GeoTIFF file in the run folder, at the start, every `processes.time.save` years and at the end of the run. The files are named after the field and the year, e.g. `thk-002000.tif`. It needs the [`time`](../processes/time.md) module and runs after the processes at each time step: `outputs: [local, write_tif]`.

!!! warning "Deprecated"
    Use the [`local`](local.md) output module with `file_format_list: [netcdf, tif]` (or `[tif]`), which writes the same GeoTIFF files, named with the time (e.g. `thk-2000.0.tif`), and is maintained; `write_tif` still works but gets no new features.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local, write_tif]

outputs:
  write_tif:
    vars_to_save: [usurf, thk]
```

The run folder then holds one file per field and save, from `thk-002000.tif` to `thk-002100.tif`. If the inputs were loaded by [`load_tif`](../inputs/load_tif.md), the files keep their raster profile; otherwise they get the projection of the input (`pyproj_srs`). The year is rounded down to an integer, so saves less than a year apart overwrite each other.

## Parameters

{% set module_path = 'outputs/write_tif' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov.
