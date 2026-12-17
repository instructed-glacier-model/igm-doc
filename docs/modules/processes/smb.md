# Module `smb`

!!! info "Brief summary"

    The `smb` module computes the surface mass balance `smb` (m ice eq. yr⁻¹), the source term of the thickness equation solved by the [`thk`](thk.md) module. It goes before `iceflow` in the process list: `[smb, iceflow, time, thk]`. The method `simple` (default) makes it a function of the surface elevation, from an equilibrium line altitude (ELA); `oggm` and `accpdd` compute it from the monthly air temperature and precipitation of the [`climate`](climate.md) module, which then comes first: `[climate, smb, iceflow, time, thk]`.

{{ render_module_io("smb") }}

## Usage

An ELA rising from 2800 m in 1900 to 3300 m in 2100:

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk]

processes:
  smb:
    method: simple
    simple:
      array:
        - ["time", "gradabl", "gradacc", "ela", "accmax"]
        - [ 1900,      0.009,     0.005,  2800,      2.0]
        - [ 2100,      0.009,     0.005,  3300,      2.0]
```

With the [`local`](../outputs/local.md) output (`- override /outputs: [local]`), `smb` is saved by default: positive above the ELA, up to `accmax`, and negative below.

A glacier from the OGGM database, with the climate and the calibrated SMB model of OGGM:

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
  smb:
    method: oggm
```

The first run downloads the glacier data to `data/<RGI_ID>/` (see [`oggm_shop`](../inputs/oggm_shop.md)), including the calibration `mb_calib.json` and the climate `climate_historical.nc` read by the two `oggm` methods: keep them there (`inputs.oggm_shop.remove_RGI_folder: false`, the default).

## Choosing a method

`method` selects the model; its parameters are under `<method>`, and every method recomputes the SMB every `<method>.update_freq` years (1 by default).

- **`simple`** (default): a function of the surface elevation `usurf`, set by a time series of the ELA, the mass-balance gradients and the maximum accumulation. It needs no climate.
- **`oggm`**: the monthly temperature-index model of OGGM, with the calibration of the glacier. It needs `air_temp` and `precipitation` (from `climate`, usually with `method: oggm`) and the [`oggm_shop`](../inputs/oggm_shop.md) input module.
- **`accpdd`**: accumulation and positive-degree-day melt, with a snow layer. It needs `air_temp`, `precipitation` and, optionally, `air_temp_sd` (from `climate`, any method).

The climate-driven methods take the monthly `precipitation` in kg m⁻² yr⁻¹ (mm w.e. yr⁻¹) and `air_temp` in °C, as given by `climate`; they compute the balance in water equivalent and convert it to ice equivalent at the end.

If the inputs hold an `icemask` field, all methods set the SMB outside the mask to `smb_outside_icemask` (−10 m yr⁻¹ by default) wherever it is not negative, so that ice does not build up in neighboring catchments.

## The `simple` method

The SMB depends on the surface elevation $z$ through the ELA $z_{\rm ELA}$, the ablation and accumulation gradients $\beta_{\rm abl}$ and $\beta_{\rm acc}$, and the maximum accumulation $m_{\rm acc}$:

$$\mathrm{SMB}(z) = \begin{cases} \min(\beta_{\rm acc}\,(z - z_{\rm ELA}),\, m_{\rm acc}) & z > z_{\rm ELA} \\ \max(\beta_{\rm abl}\,(z - z_{\rm ELA}),\, -100) & \text{otherwise} \end{cases}$$

The four parameters are given at a few times in `simple.array` (columns `time` in years, `gradabl` and `gradacc` in m ice eq. yr⁻¹ per m of elevation, `ela` in m, `accmax` in m ice eq. yr⁻¹; the first row is the header, as in [Usage](#usage)) and interpolated linearly in time, constant before the first and after the last time. If `array` is empty (`[]`, the default), the same columns are read from the text file `simple.file` (one header line) in the `experiment` folder.

### Correction for insolation

The ELA can also depend on the slope and aspect of the surface, through the solar radiation it receives ([Henz et al., 2025](https://doi.org/10.5194/tc-19-5913-2025)): in each cell, it is shifted by the difference between the solar incidence angles on the local surface and on a flat surface. Sun-facing slopes get a higher ELA, hence more melt, shaded slopes a lower one; a flat surface keeps its ELA. The correction follows the evolving ice surface at every SMB update, and is off by default:

```yaml
processes:
  smb:
    method: simple
    simple:
      correction_for_insolation:
        enabled: true
        solar_elevation: 60.0           # degrees above the horizon (around noon in summer in the European Alps)
        solar_azimuth: 180.0            # degrees clockwise from north (180° = sun from the south)
        ela_per_degree_incidence: 5.0   # m of ELA shift per degree of incidence angle
```

!!! tip "Check the orientation"
    The correction depends on the orientation of the input grid. With a new domain, set `plot_insolation_check: true` once: at the first SMB update, `check_insolation_correction.png` is written to the run folder, with the surface topography next to the ELA shift (north up). In the Northern Hemisphere, south-facing slopes should show a positive shift.

??? note "Formulation of the correction"
    The corrected ELA is

    $$z_{\rm ELA}^{*}(x,y) = z_{\rm ELA} + c \cdot \bigl( (90^\circ - \alpha) - \varphi(x,y) \bigr),$$

    where $\alpha$ is the solar elevation angle (`solar_elevation`), $90^\circ - \alpha$ is the incidence angle on a flat surface, $c$ is the ELA shift per degree of incidence angle (`ela_per_degree_incidence`, in m per degree), and $\varphi(x,y)$ is the incidence angle between the surface normal vector $\mathbf{n}$ and the sun vector $\mathbf{s}$:

    $$\cos(\varphi) = \frac{\mathbf{n} \cdot \mathbf{s}}{\|\mathbf{n}\|\, \|\mathbf{s}\|}.$$

    The surface normal comes from the gradients of the ice surface elevation $z$:

    $$\mathbf{n} = \left( -\frac{\partial z}{\partial x},\ -\frac{\partial z}{\partial y},\ 1 \right).$$

    The sun vector is given by $\alpha$ and the solar azimuth angle $\beta$ (`solar_azimuth`, clockwise from north), with $x$ pointing east and $y$ north:

    $$\mathbf{s} = \bigl( \cos\alpha \sin\beta,\ \cos\alpha \cos\beta,\ \sin\alpha \bigr).$$

    The defaults, $\beta = 180^\circ$ (sun in the south) and $\alpha = 60^\circ$, are typical of Central Europe in June. The corrected ELA $z_{\rm ELA}^{*}$ replaces $z_{\rm ELA}$ in the SMB formula above.

## The `oggm` method

The monthly temperature-index model of OGGM, calibrated on geodetic mass balances [@Maussion2019]. The yearly SMB is

$$\mathrm{SMB} = \frac{\rho_w}{\rho_i} \sum_{i=1}^{12} \Bigl(P_i^{\rm sol} - d_f \max\{T_i - T_{\rm melt},\,0\}\Bigr),$$

where $P_i^{\rm sol}$ is the monthly solid precipitation, $T_i$ the monthly temperature, $d_f$ the melt factor `melt_f` (multiplied by `oggm.melt_enhancer`) and $T_{\rm melt}$ the melt threshold `temp_melt`. The precipitation is solid below the temperature `temp_all_solid` and liquid above `temp_all_liq`, with a linear transition in between. `melt_f`, `temp_melt`, `temp_all_solid` and `temp_all_liq` are read from the glacier's `mb_calib.json` (see [Usage](#usage)).

## The `accpdd` method

A combined accumulation and temperature-index model [@Hock2003]. Accumulation is the precipitation below `accpdd.thr_temp_snow`, decreasing linearly to zero at `accpdd.thr_temp_rain`. Melt is proportional to the positive degree days, with the factor `melt_factor_snow` while snow covers the surface and `melt_factor_ice` once it is gone; the snow layer is tracked through the year, and a fraction `refreeze_factor` of the melt refreezes. With `air_temp_sd`, the positive degree days account for the variability of the daily temperature, through an expectation integral [@Calov2005]. The snow layer and the refreezing follow PyPDD and PISM [@Seguinot2019]. The SMB is capped at `accpdd.smb_maximum_accumulation`.

## Parameters

{% set module_path = 'processes/smb' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("smb") }}
