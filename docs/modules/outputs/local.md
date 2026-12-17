# Module `local`

!!! info "Brief summary"

    The `local` output module saves the state in the run folder (see [Working directory](../../hydra/working_directory.md)) at the start, every `processes.time.save` years and at the end of the run, or once without the [`time`](../processes/time.md) module. The 2D and 3D fields listed in `vars_to_save` go to the NetCDF file `output.nc` (optionally also to a Zarr store or to GeoTIFF files), and the ice volume `vol` (km³) and glaciated area `area` (km²) to the time series `output_ts.nc`. Output modules run after the processes at each time step: `outputs: [local]`, possibly with others, e.g. `[local, write_vtp]`.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local]

processes:
  time:
    start: 2000.0
    end: 2100.0
    save: 10.0                 # yr

outputs:
  local:
    vars_to_save: [topg, usurf, thk, smb, velsurf_mag]
```

`output.nc` then holds 11 records along its `time` dimension (2000, 2010, ..., 2100), and `output_ts.nc` the volume and area at the same times.

## Choosing the fields

`vars_to_save` replaces the default list (see [Parameters](#parameters)): list every 2D or 3D state variable you want. The [IGM variables](../variables/igm.md#saving-variables) page lists them, with what to know when saving them. Names absent from the state at the first save, misspelled ones included, are skipped without a warning. The speeds `velbar_mag`, `velsurf_mag`, `velbase_mag` and `velsurfobs_mag` are computed from their components at each save, and the diagnostics of some processes (e.g. the temperature `T` of `enthalpy`) are computed only when they are listed. Each variable gets its `long_name` and `units` in the file.

## File formats

`file_format_list` lists the formats, among:

- `netcdf` (default): the file `output_file` (`output.nc`);
- `zarr`: a Zarr store next to it (`output.zarr`), which needs the optional `zarr` package (`pip install zarr`);
- `tif`: one GeoTIFF file per 2D field and save, `<name>-<time>.tif` (e.g. `thk-2010.0.tif`).

The files keep the projection of the input (`pyproj_srs`). With `write_ts: true` (default), the ice volume (with the partial cells `Href` of a calving front) and the area of ice thicker than 1 m go to `output_ts_file` (`output_ts.nc`); `file_format_list: []` writes this time series only. To start a new run from `output.nc`, see [Restarting a run](../inputs/local.md#restarting-a-run).

## File size and speed

Each save is appended to the files in place, so that its cost does not grow with the length of the run. `complevel: 1` compresses the NetCDF fields without loss, with the codec `compression` (`zlib` by default, readable by any NetCDF tool); together with it, `significant_digits` (e.g. 3) drops the digits beyond this precision, for much smaller files.

??? note "Reading the files during the run"
    With `keep_open: false` (default), the NetCDF files are closed between saves, so that other programs can read them; a save that finds a file open in another program is appended to a copy that replaces it. `keep_open: true` makes the saves faster, but other programs can then open the files only with the environment variable `HDF5_USE_FILE_LOCKING=FALSE`.

## Parameters

{% set module_path = 'outputs/local' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov, B. Finley.
