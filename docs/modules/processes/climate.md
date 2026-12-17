# Module `climate`

!!! info "Brief summary"

    The `climate` module provides the monthly air temperature `air_temp` and its daily standard deviation `air_temp_sd` (°C), and the monthly precipitation `precipitation` (kg m⁻² yr⁻¹, i.e. mm water equivalent per year), as fields of shape (12, ny, nx) over the ice surface. They drive the [`smb`](smb.md) methods `oggm` and `accpdd`, and the surface temperature of the [`enthalpy`](enthalpy.md) module. It goes before `smb` in the process list: `[climate, smb, iceflow, time, thk]`.

{{ render_module_io("climate") }}

## Usage

An idealized climate, 2 °C and 1500 mm w.e. yr⁻¹ at 2000 m, with a seasonal cycle, driving a positive-degree-day SMB:

```yaml
# @package _global_

defaults:
  - override /processes: [climate, smb, iceflow, time, thk]

processes:
  climate:
    method: simple
    simple:
      temp: 2.0                 # °C at ref_elevation
      prec: 1500.0              # mm w.e. yr⁻¹ at ref_elevation
      ref_elevation: 2000.0     # m
      cosine_yearly_cycle_temp: true
  smb:
    method: accpdd
```

To check the fields, save `meantemp` and `meanprec`, the annual means of `air_temp` and `precipitation` (set by all methods but `station`), with the [`local`](../outputs/local.md) output (`outputs.local.vars_to_save`): here the temperature drops by 6.5 °C per km of elevation (`temp_lapse_rate`).

A glacier from the OGGM database, with its historical climate, then a warming of 4 °C from 2020 to 2100:

```yaml
# @package _global_

defaults:
  - override /inputs: [oggm_shop, local]
  - override /processes: [climate, smb, iceflow, time, thk]
  - override /outputs: [local]

inputs:
  oggm_shop:
    RGI_ID: "RGI2000-v7.0-G-11-02596"

processes:
  climate:
    method: oggm
    oggm:
      clim_trend_array:
        - ["time", "delta_temp", "prec_scal"]
        - [2020, 0.0, 1.0]
        - [2100, 4.0, 1.0]
  smb:
    method: oggm
```

Saved as above, `meantemp` follows the data year by year, then years drawn at random, rising by the interpolated `delta_temp`.

## Choosing a method

`method` selects how the fields are built; the parameters of each method are under `<method>`.

- **`simple`** (default): a constant temperature and precipitation at a reference elevation, distributed with lapse rates. For idealized experiments, without data.
- **`oggm`**: the monthly historical climate of the glacier, with the OGGM calibration. It needs the [`oggm_shop`](../inputs/oggm_shop.md) input module, with an RGI 7 glacier ID.
- **`glacialindex`**: an interpolation between two climate states (NetCDF files) by a glacial-index signal, for paleoglacier modeling [@Jouvet2023].
- **`station`**: a synthetic climate from a zero-degree isotherm, a temperature lapse rate and a precipitation station, with optional offsets over time. For mountain glaciers.

Every method recomputes the fields every `<method>.update_freq` years (1 by default, 100 for `glacialindex`), from the current ice surface `usurf`. The temperature lapse rates differ in sign and unit: `simple.temp_lapse_rate` is signed (−0.0065 °C m⁻¹ by default), while `station.adiabatic_lapse_rate` (°C m⁻¹) and `glacialindex.vertical_lapse_rate_0`, `vertical_lapse_rate_1` (°C km⁻¹) are positive rates of cooling with elevation.

## The `simple` method

The temperature `temp` and the precipitation `prec` are given at `ref_elevation`; with the elevation, the temperature changes by `temp_lapse_rate`, and the precipitation by the fraction `prec_lapse_rate` per meter (never below zero). The same values hold for the 12 months, unless `cosine_yearly_cycle_temp` adds a seasonal cycle of amplitude `cosine_yearly_cycle_amplitude` to the temperature, warmest in July (in January with `southern_hemisphere_climate: true`). The standard deviation `air_temp_sd` is the uniform `temp_std`.

## The `oggm` method

The monthly historical climate (GSWP3-W5E5) of the glacier is read from `climate_historical.nc`, downloaded by [`oggm_shop`](../inputs/oggm_shop.md); the RGI 6 directories lack its temperature standard deviation, hence the RGI 7 glacier ID. The precipitation is multiplied by the OGGM correction factor `prcp_fac` and the temperature shifted by `temp_bias`, both from the OGGM calibration `mb_calib.json`. The temperature is extrapolated over the ice surface from the reference height of the data with the constant lapse rate of OGGM; the precipitation is uniform.

The data cover 1901–2019 in the current OGGM directories (attributes `yr_0` and `yr_1` of the file). Within that period, the module uses the climate of each year unchanged. Outside it, it draws each year at random within `oggm.ref_period` and applies the temperature offset `delta_temp` and the precipitation factor `prec_scal` of `oggm.clim_trend_array`, interpolated in time (see [Usage](#usage)). For a projection, choose `ref_period` among the last years of the data, since the default, [1960, 1990], repeats the climate of those years. If `clim_trend_array` is an empty list, the table is read from the text file `oggm.file` (same columns, one header line); give its absolute path, as IGM runs in its output folder.

## The `glacialindex` method

A function GI($t$) maps time to a scalar between 0 and 1: GI = 0 for nearly ice-free conditions ($\mathrm{CL}_0$), GI = 1 for maximum glaciation ($\mathrm{CL}_1$). Each climate state bundles the mean temperature, the temperature variability, the mean precipitation and the lapse rate, $\mathrm{CL}=(T^{\rm mean},T^{\rm std},P^{\rm mean},\mathrm{LR})$, and the climate at time $t$ is the linear combination

$$\mathrm{CL}(t) = \mathrm{GI}(t)\times \mathrm{CL}_1 + (1 - \mathrm{GI}(t))\times \mathrm{CL}_0.$$

GI is a climate proxy signal, e.g. the EPICA Antarctic temperature anomaly (last 800,000 years), rescaled to be close to 1 at the ice maximum and 0 at the ice minimum, and read from `glacialindex.signal_file` (two columns: time, GI; no header). As the two states have different reference surfaces, the temperature is corrected for the elevation difference between the modeled ice surface and each reference surface, with the lapse rates `vertical_lapse_rate_0` and `vertical_lapse_rate_1`.

The two NetCDF files `climate_0_file` and `climate_1_file` (paths relative to the folder where IGM is launched) hold the monthly `air_temp` (K) and `precipitation` (a mass flux, kg m⁻² s⁻¹), the reference surface `usurf`, and optionally `air_temp_sd` (otherwise `temp_std` is used); they are interpolated to the model grid if their size differs. With `temporal_resampling` above 12, the monthly fields are interpolated to that many steps per year, and the fields of the module have that many instead of 12.

## The `station` method

At the start of the run, the module computes reference fields on the initial surface:

- the mean annual temperature, from the elevation of the zero-degree isotherm `zero_degree_isotherm` and the lapse rate `adiabatic_lapse_rate`, with a cosine seasonal cycle unless `cosine_yearly_cycle_temp: false`;
- the precipitation, from the value `reference_precipitation` (mm w.e. yr⁻¹) at the elevation `reference_precipitation_elevation`, changed by `precipitation_lapse_rate` percent per 100 m, and at least `min_precipitation_allowed`;
- the uniform standard deviation `air_temperature_stdev`.

With `export_climate_ref: true` (default), these fields are written to `climate_ref.nc` in the run folder. At each update, the module starts again from them, applies the temperature offset (°C) and the precipitation factor (percent, 100 for no change) of `climate_change_array`, interpolated in time, if `time_dependent_climate: true` (default), and corrects both fields for the change of the ice surface since the start, with the same lapse rates.

??? note "Calibrations made before IGM 3.3.0"
    The precipitation stays in water equivalent, as given by `reference_precipitation` (mm w.e. yr⁻¹). Earlier versions multiplied it by 1.0989 (conversion to ice equivalent) before passing it to `smb`, which expects water equivalent: accumulation was ~10 % too high. To reproduce an older calibration, multiply `reference_precipitation` by 1.0989.

## Parameters

{% set module_path = 'processes/climate' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("climate") }}
