# Module `local`

!!! info "Brief summary"

    The `local` input module loads the input fields of a run from the data folder (`core.folder_data`, default `data`): the variables of a NetCDF file, or a set of GeoTIFF files. Each field becomes the state variable of the same name, e.g. the bed `topg`, the surface `usurf` and the ice thickness `thk` (in m); the module derives the missing one of `topg` and `usurf`, sets `thk` to zero if absent, and sets the water level `water_level` (m). It runs once, before the processes are initialized: `inputs: [local]`, or `[oggm_shop, local]` to load the file prepared by [`oggm_shop`](oggm_shop.md).

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local]

inputs:
  local:
    filename: input.nc         # in the data folder
```

The first record of the output file `output.nc`, saved at the start time, shows the loaded bed `topg` and ice thickness `thk` on the grid of the run.

## Input files

With `type: netcdf` (default), the module reads the NetCDF file `filename` of the data folder, on the grid of its coordinates `x` and `y` (in m, increasing or decreasing). Every numeric variable is loaded; fill values that the file does not declare (above 1e35) become NaN.

With `type: tif`, it reads every GeoTIFF file (`.tif` or `.tiff`) of the data folder as the field named after the file (`topg.tif` gives `topg`). All the files must share one grid and projection.

The inputs must hold `topg` or `usurf`; negative thicknesses are set to zero. The grid must have square cells: the cell size `dx` is taken from `x`. The projection (the `pyproj_srs` attribute of the NetCDF file, or that of the GeoTIFF files) is passed on to the outputs.

Any other field is available to the processes under its name: for example, a field `tau_ref` or `arrhenius` replaces the uniform value of [`iceflow`](../processes/iceflow/guide.md#physics), and the fields ending in `obs` are the observations of [`data_assimilation`](../assimilations/data_assimilation.md).

## Cropping and coarsening

`crop.xmin`, `crop.xmax`, `crop.ymin` and `crop.ymax` (in m, in the coordinates of the file) keep the part of the grid within these bounds; a null bound leaves its side open. `coarsening.ratio` then averages every field over blocks of ratio × ratio cells: 2 turns a 50 m grid into a 100 m one. When the grid size is not a multiple of the ratio, `coarsening.boundary` drops the cells left over (`trim`, default), raises an error (`exact`) or averages them in a smaller last block (`pad`).

## Ice mask

An ice mask `icemask` keeps a glacier from spreading into the neighboring catchments: outside the mask (`icemask` = 0), the [`smb`](../processes/smb.md) module replaces a surface mass balance that is not negative by `processes.smb.smb_outside_icemask` (−10 m yr⁻¹ by default). The mask is a field of the input, or polygons in an ESRI Shapefile: set `icemask.include: true` and put the file `icemask.shapefile` (default `icemask.shp`) in the data folder, in the projection of the grid. The polygons are the areas that must stay ice free (`icemask.invert: false`, default) or, with `icemask.invert: true`, those where glaciers may grow.

## Water level

The water level `water_level` (m) is the sea or lake level against which the ice floats (see [Marine and lake termini](../processes/thk.md#marine-and-lake-termini)). With `water_level.include: true`, it is the uniform `water_level.value`; a `water_level` field in the input takes precedence, e.g. for a lake level that varies in space. Otherwise the domain has no ocean: `water_level` takes a "no ocean" value (−1e6 m), and all ice is grounded.

With a water level, the ice flow needs the `floating` energy component, `water_level` in `processes.iceflow.inputs` and, for no basal friction under floating ice, `sliding.use_mask_gr: true`, as in the marine example of the [`thk` Usage](../processes/thk.md#usage); `iceflow` warns at initialization when the domain has an ocean but `water_level` is not in its inputs.

## Restarting a run

To continue a run, load its `output.nc` (copy it to the data folder, or give its path, absolute or relative to the data folder, as `filename`) and start the new run at one of its saved times:

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [local]

inputs:
  local:
    filename: output.nc

processes:
  time:
    start: 2050.0              # a time saved in output.nc
    end: 2100.0
```

Only the record at `time` is read: by default `processes.time.start`, or the first record without the `time` module. The run stops with an error if the file has no record at this time. The processes take from the file the fields that they would otherwise set to their defaults, such as `tau_ref` and `arrhenius`, the velocities `U` and `V` of `iceflow`, and the enthalpy `E`: list them in `outputs.local.vars_to_save` of the first run to continue from them.

## Parameters

{% set module_path = 'inputs/local' %}
{% include "includes/parameters.j2" %}

**Contributors:** B. Finley, A. Henz (icemask add-on), G. Jouvet (tif format).
