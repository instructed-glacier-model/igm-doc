# Any glacier with OGGM

The `quick-demo` example of [igm-examples](https://github.com/instructed-glacier-model/igm-examples/tree/main/quick-demo) runs any glacier of the Randolph Glacier Inventory (RGI) from its ID, with the data and the climate of [OGGM](https://oggm.org) and the pretrained ice-flow emulator: there are no data to prepare. It assumes you have run the first step of the [Aletsch tutorial](aletsch.md) or read [how to configure IGM](../hydra/basics.md).

```bash
cd igm-examples/quick-demo
igm_run +experiment=params
```

The first run downloads the data of the glacier (internet access needed); later runs reuse the folder `data/`. The results are in `outputs/<date>/<time>/output.nc`, saved every 5 years, and the volume and area in `output_ts.nc`; [igm_viz](igm_viz.md) shows them.

## The experiment file

`experiment/params.yaml` runs the Great Aletsch Glacier from 2000 to 2100:

```yaml
# @package _global_

defaults:
  - common: iceflow_offline # load params of the pretrained emulator
  - override /inputs:       # download the glacier data from OGGM, then load them
    - oggm_shop
    - local
  - override /processes:
    - climate
    - smb
    - iceflow
    - time
    - thk
  - override /outputs:
    - local
    - live_dashboard

inputs:
  oggm_shop:
    RGI_ID: "RGI2000-v7.0-G-11-02596" # Great Aletsch Glacier

processes:
  climate:
    method: oggm
    oggm:
      ref_period: [1990, 2019]  # years drawn at random after the data (end 2019)
      clim_trend_array:
        - ["time", "delta_temp", "prec_scal"]
        - [ 2020,           0.0,         1.0]
        - [ 2100,           4.0,         1.0]
  smb:
    method: oggm
  time:
    start: 2000.0
    end: 2100.0
    save: 5.0

outputs:
  local:
    vars_to_save: [topg, usurf, thk, smb, velsurf_mag, velsurfobs_mag]
```

- [`oggm_shop`](../modules/inputs/oggm_shop.md) downloads the OGGM glacier directory into `data/` and writes `data/input.nc`: the surface, the estimated ice thickness, the glacier mask and the observed surface velocities. [`local`](../modules/inputs/local.md) then loads this file.
- [`climate`](../modules/processes/climate.md) and [`smb`](../modules/processes/smb.md) with `method: oggm` compute the surface mass balance from the monthly climate of the glacier and the OGGM calibration. The climate data end in 2019; after that, each year is drawn at random in `ref_period`, warmed here by up to 4 °C in 2100.
- `common: iceflow_offline` loads the settings of the [pretrained emulator](../emulators/pretrained_emulator.md) `dahunet_mini` (`experiment/common/iceflow_offline.yaml`), used without training. It was trained on land-terminating mountain glaciers: check that yours is in its [validity envelope](../emulators/pretrained_emulator.md#validity-envelope), and use the [online network](../modules/processes/iceflow/guide.md) otherwise.

## Choose your glacier

Find the RGI 7.0 ID of the glacier (the OGGM climate needs one) on the [GLIMS Viewer](https://www.glims.org/maps/glims). Then delete `data/input.nc`, which is written only if it does not exist, and run with the new ID:

```bash
rm data/input.nc
igm_run +experiment=params inputs.oggm_shop.RGI_ID="RGI2000-v7.0-G-11-01450"
```

## Check the ice flow

The first record of `output.nc` (2000) holds the modeled surface speed `velsurf_mag` and the observed one, `velsurfobs_mag`, on the same geometry. The friction `processes.iceflow.physics.sliding.tau_ref` (MPa, the basal shear stress at a sliding speed of 100 m yr⁻¹) and the ice softness `processes.iceflow.physics.viscosity.arrhenius` (MPa⁻³ yr⁻¹) keep their defaults, 0.215 and 78, which give about three times the observed speeds on the Great Aletsch Glacier. If the glacier flows too fast, raise `tau_ref` or lower `arrhenius`, and the other way round, within the ranges of the emulator (0.04–0.3 MPa and 5–140 MPa⁻³ yr⁻¹); the estimated thickness is uncertain too. The [calibration tutorial](aletsch_da.md) adjusts these values against observations, and [`data_assimilation`](../modules/assimilations/data_assimilation.md) infers spatially varying fields.

The OGGM surface mass balance is calibrated on the observed mass loss of each glacier; `processes.smb.oggm.melt_enhancer` scales the melt if needed.

## Going further

For the temperature of the ice, see the [Drønbreen tutorial](enthalpy_dronbreen.md); for a class of students, each on their own glacier, see [Teaching with IGM](../edu/index.md).
