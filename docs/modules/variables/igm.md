# IGM canonical variable names

These are the names used internally by IGM, in all module `needs`/`updates` declarations and output configs. They follow the naming conventions of [PISM](https://www.pism.io/) where applicable.

## Saving variables

The output modules (`local`, `write_ncdf`, `write_tif`, `write_vtp`) save the variables listed in `vars_to_save`:

- Any 2D `(ny, nx)` or 3D `(nz, ny, nx)` field of the state can be saved (2D only for GeoTIFF and VTP), provided the module that produces it is active. Names that do not exist in the state at the first save are silently skipped.
- `velbar_mag`, `velsurf_mag`, `velbase_mag` and `velsurfobs_mag` are computed on the fly by the `local`, `write_ncdf` and `write_vtp` output modules (not by `write_tif`).
- Diagnostics of the `enthalpy` (`T`, `omega`, `T_pmp`, …) and `bedrock_temperature` modules are computed only at save time, and only if they are requested in `vars_to_save`.
- 3D fields of the `iceflow` module live on its vertical grid (dimension `z` in the NetCDF file); 3D fields with another number of levels than `processes.iceflow.numerics.Nz`, such as those of the `enthalpy` module on their own vertical grid, get their own vertical dimension, named after their number of levels (e.g. `z10`); with the same number of levels, or without `iceflow`, they share `z`.
- Monthly climate fields (`air_temp`, `precipitation`, shape `(12, ny, nx)`) are better saved through their annual means `meantemp` and `meanprec`.
- Input modules also load every variable of the input file (e.g. `thkobs`, `uvelsurfobs`, `vvelsurfobs`, `icemaskobs` from `oggm_shop`), which can be saved as well.
- `W`, `wvelsurf` and `wvelbase` exist only with `processes.iceflow.vertical_velocity.enabled: true`; `Href` only with a calving front (`processes.thk.front.method: sub_grid` or `level_set`), and `psi` only with `level_set`.
- `lsurf` differs from `topg` only where ice floats; without an ocean, `water_level` holds the "no ocean" level (-1e6 m).
- `slidingco` is the friction input of the legacy `pinnbp` emulators, mapped to `tau_ref`: `tau_ref` = `slidingco` × `u_ref`^(1/m), with m the sliding exponent `processes.iceflow.physics.sliding.exponent`.

The tables below list the variables of the core modules and of the most common community modules, grouped by the module that creates them. They are generated from `igm/common/variables/variables.yaml`, which also gives each saved variable its `long_name` (the description) and `units` (UDUNITS form, e.g. `m yr-1`) in the NetCDF outputs. User modules may define more variables, saved without these attributes.

{{ render_variable_tables() }}
