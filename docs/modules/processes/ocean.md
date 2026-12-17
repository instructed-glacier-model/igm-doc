# Module `ocean`

!!! info "Brief summary"

    The `ocean` module provides the ocean in contact with the ice: the potential temperature `ocean_temp` (°C), the salinity `ocean_salinity` (g kg⁻¹) and the thermal forcing `ocean_thermal_forcing` (K), at the ice base under ice and at the sea floor in open water. They come from a depth profile (`method: profile`, the default) or 2-D input fields (`method: fields`), plus a temperature anomaly in time. The melt laws `quadratic`, `pico`, `picop` and `plume` of [`bmb`](bmb.md) read them, so `ocean` goes before `bmb`, e.g. `[ocean, iceflow, calving_rate, bmb, time, thk]`.

The module is part of IGM's extension to marine and lake-terminating glaciers [@Gregov2026b].

{{ render_module_io("ocean") }}

## Usage

The ISOMIP+ WARM profile (the default), warmed by 1 K between 2000 and 2050, feeding the quadratic melt of `bmb` (see [`bmb`](bmb.md#usage) for the densities, and [Marine and lake termini](thk.md#marine-and-lake-termini) for the flotation and the calving front):

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [ocean, iceflow, bmb, time, thk]

inputs:
  local:
    water_level:
      include: true
      value: 0.0               # m

processes:
  iceflow:
    physics:
      energy_components: [viscosity, gravity, sliding, floating]
      sliding:
        use_mask_gr: true      # no basal friction under floating ice
      water_density: 1028.0    # kg/m3, sea water
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level]
  thk:
    ratio_density: 0.8852      # 910 / 1028
  time:
    start: 2000.0
    end: 2100.0
  ocean:
    method: profile
    profile:
      array:
        - ["z", "temp", "salinity"]
        - [0.0, -1.9, 33.8]    # m, °C, g/kg
        - [-720.0, 1.0, 34.7]
    anomaly_array:
      - ["time", "delta_temp"]
      - [2000.0, 0.0]          # yr, °C
      - [2050.0, 1.0]
  bmb:
    method: quadratic
```

To check the forcing, save `ocean_thermal_forcing` with an output module: under the ice, it is the thermal forcing at the ice base, rising by 1 K over the first 50 years.

## Forcing

The module evaluates its method at the depth $z$ relative to the water level (negative below it): $z = \min(\mathrm{lsurf} - \mathrm{water\_level},\, 0)$ under ice and $z = \min(\mathrm{topg} - \mathrm{water\_level},\, 0)$ in open water. It adds the uniform anomaly $\delta T(t)$ of `anomaly_array` (rows `[time, delta_temp]`) to the temperature and computes the thermal forcing $\mathrm{TF} = T_o - T_f(S_o, z)$. Profiles and anomaly are interpolated linearly and held constant beyond their first and last rows. The anomaly is the only change in time: profiles or fields that vary in time, or a sea level that changes (the water level `water_level` is set once, by the input module), need a [user module](../user_modules.md) that updates these state variables, e.g. `water_level` before `iceflow`.

- **`profile`**: horizontally uniform $T(z)$ and $S(z)$, from the rows `[z, temp, salinity]` of `profile.array`. The default is the ISOMIP+ WARM profile [@AsayDavis2016]; the COLD profile is given in the description of `profile.array` in the [parameters](#parameters).
- **`fields`**: 2-D state variables from an input module, e.g. variables of the input file of [`local`](../inputs/local.md): the temperature named by `fields.temp` and the salinity named by `fields.salinity` (empty: the uniform `fields.salinity_ref`). Set exactly one of `fields.temp` and `fields.thermal_forcing` (a thermal forcing, e.g. from ISMIP6): from a thermal forcing, the temperature is rebuilt as $\mathrm{TF} + T_f(S, z)$, so that the thermal forcing of the module is the input plus the anomaly.

For example, the ISMIP6 thermal forcing, read from the variable `thermal_forcing` of the input file, with a uniform salinity:

```yaml
processes:
  ocean:
    method: fields
    fields:
      temp: ""
      thermal_forcing: thermal_forcing
      salinity: ""
      salinity_ref: 34.5       # g/kg
```

## Freezing point

The freezing point of sea water is linear in salinity and depth, $T_f = \lambda_1 S + \lambda_2 + \lambda_3 z$ (`freezing_point.lambda1`, `lambda2`, `lambda3`; the defaults are the ISOMIP+ values). The melt laws `picop` and `plume` of `bmb` use it too, and so does [`enthalpy`](enthalpy.md) for the temperature at the base of floating ice. `pico` has its own freezing point (`bmb.pico.freezing_point`).

## Parameters

{% set module_path = 'processes/ocean' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("ocean") }}
