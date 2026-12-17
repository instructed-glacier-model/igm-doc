# Module `write_ncdf`

!!! info "Brief summary"

    The `write_ncdf` output module writes the 2D and 3D fields listed in `vars_to_save` to the NetCDF file `output_file` (`output.nc`) in the run folder, at the start, every `processes.time.save` years and at the end of the run, with the `long_name` and `units` of the [IGM variables](../variables/igm.md). It runs after the processes at each time step: `outputs: [write_ncdf]`.

!!! warning "Deprecated"
    Use the [`local`](local.md) output module, which writes the same file with the same parameters (`output_file`, `vars_to_save`, `keep_open`, `complevel`), the time series and, optionally, Zarr and GeoTIFF files, and is maintained; `write_ncdf` still works but gets no new features. Do not combine the two: both write `output.nc` by default.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [write_ncdf]

outputs:
  write_ncdf:
    vars_to_save: [topg, usurf, thk, velsurf_mag]
```

`output.nc` then holds one record per save along its `time` dimension. The fields can be compressed with zlib (`complevel`; level 1 gives most of the gain), and `keep_open: true` keeps the file open between saves.

## Parameters

{% set module_path = 'outputs/write_ncdf' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov, B. Finley, S. Rosier.
