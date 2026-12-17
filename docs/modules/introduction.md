# Overview

IGM is **modular**: every physical process and every I/O operation is a self-contained module with its own parameters, source code, and documentation. Modules are combined, reordered, or replaced from the configuration file, without editing the source code.

## Architecture

<figure class="flowchart">
{% include "fig/igm_flowchart.svg" %}
</figure>

A simulation is assembled from four categories of modules:

- **Input modules** load data (bedrock, observations, climate) into the shared model state before the time loop begins.
- **Assimilation modules** constrain model parameters or state from observations (thickness inversion, parameter tuning, transient nudging). They share the process lifecycle and run ahead of the process modules at every stage.
- **Process modules** update state variables at every time step: ice flow, mass balance, thermodynamics, and more.
- **Output modules** write or visualize results at regular intervals during the time loop.

```
inputs → [initialize] → time loop { assimilations → processes → outputs } → [finalize]
```

The shared **state object** (`state`) carries all glacier fields as TensorFlow tensors. Any module can read or write any field, and the modules that follow see the change. See [State variables](state_variables.md) for the fields and their dependencies, and [User modules](user_modules.md) to write your own module.

## Core modules

Maintained by the IGM development team, well-tested, and stable across releases.

### Input

<div class="module-cards">
  <a class="module-card" href="../inputs/local/">
    <span class="module-card-name">local</span>
    <p>Load the input fields (bedrock, ice thickness, observations, ...) from a NetCDF file or GeoTIFF files, or restart from a previous output</p>
  </a>
  <a class="module-card" href="../inputs/oggm_shop/">
    <span class="module-card-name">oggm_shop</span>
    <p>Automatically download and prepare glacier data (DEM, ice thickness, RGI outline) from the OGGM database</p>
  </a>
</div>

### Assimilation

{{ render_assimilation_cards(kind="core") }}

### Process

{{ render_process_cards(kind="core") }}

### Output

<div class="module-cards">
  <a class="module-card" href="../outputs/local/">
    <span class="module-card-name">local</span>
    <p>Write selected state fields to NetCDF (optionally Zarr or GeoTIFF) and the ice volume and area to a time series</p>
  </a>
  <a class="module-card" href="../outputs/write_vtp/">
    <span class="module-card-name">write_vtp</span>
    <p>Write fields to VTK PolyData format for 3D visualization in ParaView</p>
  </a>
  <a class="module-card" href="../outputs/plot2d/">
    <span class="module-card-name">plot2d</span>
    <p>Plot a 2D field at each save time, as PNG images or live</p>
  </a>
  <a class="module-card" href="../outputs/live_dashboard/">
    <span class="module-card-name">live_dashboard</span>
    <p>Display an interactive real-time dashboard of key fields during the simulation</p>
  </a>
  <a class="module-card" href="../outputs/write_ts/">
    <span class="module-card-name">write_ts</span>
    <p>Write the ice volume and area time series to a NetCDF file (also done by local)</p>
  </a>
</div>

## Community modules

Contributed by the broader research community, these modules extend IGM with specialized or experimental physics, and may evolve faster than core modules.

### Process

{{ render_process_cards(kind="community") }}

## Deprecated modules

### Input

<div class="module-cards">
  <a class="module-card" href="../inputs/load_ncdf/">
    <span class="module-card-name">load_ncdf</span>
    <p>Load the fields of a NetCDF file: use the input module local</p>
  </a>
  <a class="module-card" href="../inputs/load_tif/">
    <span class="module-card-name">load_tif</span>
    <p>Load fields from GeoTIFF files: use the input module local</p>
  </a>
</div>

### Output

<div class="module-cards">
  <a class="module-card" href="../outputs/write_ncdf/">
    <span class="module-card-name">write_ncdf</span>
    <p>Write fields to a NetCDF file: use the output module local</p>
  </a>
  <a class="module-card" href="../outputs/write_tif/">
    <span class="module-card-name">write_tif</span>
    <p>Write 2D fields to GeoTIFF files: use the output module local</p>
  </a>
</div>
