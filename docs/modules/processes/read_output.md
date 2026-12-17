# Module `read_output`

!!! info "Brief summary"

    The `read_output` module replays the NetCDF output file of a previous run instead of computing the model. At each iteration, it sets the model time and every field of the file (e.g. `thk`, `usurf`, the velocities) to the next time record, as though they were freshly computed, and it stops the run after the last record. It serves to test output modules, or to write a saved run in another format, without running the model again. It replaces the model processes, `time` included: `[read_output]`.

## Usage

The module reads the file lazily with xarray and needs the `dask` package, not installed with IGM: `pip install dask`.

```yaml
# @package _global_

defaults:
  - override /processes: [read_output]
  - override /outputs: [local]

processes:
  read_output:
    input_file: output.nc      # relative to the folder where igm_run is launched

outputs:
  local:
    file_format_list: [tif]
    vars_to_save: [thk, usurf, velsurf_mag]
```

This writes one GeoTIFF file per field and record, `<name>-<time>.tif`; the status line (⏱ Time) steps through the times of the file.

## Reading the file

All variables of the file except the coordinates `x`, `y`, `z` and `time` are set on the state under their names in the file. The grid also comes from the file, so no input module is needed. `crop: true` keeps only the part of the grid between `xmin` and `xmax` and between `ymin` and `ymax` (m). The output modules save every record.

Output modules are initialized before `read_output` opens the file: those that need the grid at initialization, such as `plot2d`, fail without an input module.

## Parameters

{% set module_path = 'processes/read_output' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("read_output") }}
