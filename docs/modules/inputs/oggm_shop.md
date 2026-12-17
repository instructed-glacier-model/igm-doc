# Module `oggm_shop`

!!! info "Brief summary"

    The `oggm_shop` input module downloads the data of a glacier, given its RGI ID, from the glacier directories of OGGM [@Maussion2019], and writes them with IGM's variable names to the NetCDF file `input.nc` of the data folder: the surface `usurf` and the ice thickness `thk` (m), the glacier mask `icemask`, the observed surface velocities (m yr⁻¹) and other observations. It only prepares this file: the [`local`](local.md) input module, listed after it, loads it (`inputs: [oggm_shop, local]`). The [`climate`](../processes/climate.md) and [`smb`](../processes/smb.md) modules with `method: oggm` read the climate and the calibrated mass-balance parameters from the downloaded glacier directory.

!!! warning "Changing the glacier"
    `input.nc` is written only if it does not exist yet. After changing `RGI_ID`, delete `data/input.nc`: otherwise the run uses the previous glacier.

## Usage

A glacier given by its RGI ID, with the OGGM climate and mass balance:

```yaml
# @package _global_

defaults:
  - override /inputs: [oggm_shop, local]
  - override /processes: [climate, smb, iceflow, time, thk]
  - override /outputs: [local]

inputs:
  oggm_shop:
    RGI_ID: "RGI2000-v7.0-G-11-02596"     # Great Aletsch Glacier

processes:
  climate:
    method: oggm
  smb:
    method: oggm
```

The first run downloads the glacier directory to `data/RGI2000-v7.0-G-11-02596/` and writes `data/input.nc`; later runs reuse both, without network access.

## Choosing the glacier

Find the RGI ID of a glacier with the [GLIMS Viewer](https://www.glims.org/maps/glims). RGI 6.0 IDs (e.g. `RGI60-11.01450`) and [RGI 7.0](https://nsidc.org/data/nsidc-0770/versions/7) IDs both work: the version and, for RGI 7.0, the product (`G` for an individual glacier, `C` for a glacier complex) are read from the ID. The `oggm` method of `climate` needs an RGI 7.0 ID.

With `sub_entity_mask: true` (RGI 7.0 only), `icemask` numbers the glaciers of an RGI 7.0 complex (1, 2, ...; 0 outside), and the field `tidewatermask` marks those with a tidewater terminus.

## Data and downloads

By default (`preprocess: true`), the module downloads the glacier directory preprocessed by OGGM (`OGGM_server_v7`, or `OGGM_server_v6` for RGI 6.0), at the resolution chosen by OGGM, which grows with the size of the glacier (up to 200 m); `highres: true` takes a higher-resolution one (RGI 7.0). The cell size is the spacing of `x` in `input.nc`; the [`local`](local.md#cropping-and-coarsening) module can coarsen the grid (`coarsening.ratio`). The directory is kept in `data/<RGI_ID>`, and nothing is downloaded while it exists. `remove_RGI_folder: true` deletes it once `input.nc` is written; keep the default `false` with the `oggm` methods of `climate` and `smb`, which read it.

The module uses the `oggm` package, installed with IGM, which works on Linux and macOS but not on Windows (use [WSL](../../installation/other/wsl_windows.md)).

??? note "Choosing the resolution"
    `dx` (cell size, m) and `border` (in grid cells) apply only with `preprocess: false`: OGGM then builds the glacier directory from scratch, on a UTM grid with the DEM3 elevation model, which needs most of OGGM's dependencies. Unless you are familiar with the OGGM workflow, keep `preprocess: true`.

## Fields of `input.nc`

| Field | Content | Source |
|-------|---------|--------|
| `usurf`, `usurfobs` | surface elevation (m) | Copernicus DEM GLO-90 |
| `thk`, `thkinit` | ice thickness (m), zero outside the glacier mask | `thk_source`: `millan_ice_thickness` (default), or `consensus_ice_thickness`, held by the RGI 6.0 directories only (with RGI 7.0, `thk` would be zero) |
| `icemask`, `icemaskobs` | glacier mask | Randolph Glacier Inventory |
| `uvelsurfobs`, `vvelsurfobs` | surface velocity (m yr⁻¹), zero outside the glacier mask, NaN if unavailable | `vel_source`: `millan_ice_velocity` or `its_live` ([ITS_LIVE](https://its-live.jpl.nasa.gov)) |
| `dhdt` | surface elevation change (m yr⁻¹), when available | OGGM glacier directory |
| `thkobs` | measured ice thickness (m), NaN without a measurement | GlaThiDa, with `incl_glathida: true` |

The fields do not share one date: the outlines of RGI 7.0 are of around 2000, the Copernicus DEM surface is from 2011–2015 acquisitions, and the thickness was computed for the RGI outlines, so a run from this geometry starts around 2000. This is enough for forward runs; the fields ending in `obs`, and `thkinit`, are the observations and the initial thickness of [`data_assimilation`](../assimilations/data_assimilation.md). The observed velocities are smoothed by a 3 × 3 median filter (`smooth_obs_vel`).

## Parameters

{% set module_path = 'inputs/oggm_shop' %}
{% include "includes/parameters.j2" %}

**Contributors:** F. Maussion, G. Jouvet, E. Welty (GlaThiDa-related code), S. Cook (RGI 7.0 modifications).
