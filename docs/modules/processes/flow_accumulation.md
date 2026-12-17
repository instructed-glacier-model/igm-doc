# Module `flow_accumulation`

!!! info "Brief summary"

    The `flow_accumulation` module routes the subglacial water [@Cohen2023]. From the bed topography `topg` and the water pressure, it computes the hydraulic head `phi` (m) and the flow accumulation `flow_accumulation`, the number of grid cells that drain through each cell. The water pressure comes from the till water `h_water_till` of the [`subglacial_hydrology`](subglacial_hydrology.md) module (`mode: till_storage`, which needs [`enthalpy`](enthalpy.md)). It updates both fields every `update_freq` years and goes at the end of the process list: `[climate, smb, subglacial_hydrology, iceflow, time, thk, enthalpy, arrhenius, flow_accumulation]`.

{{ render_module_io("flow_accumulation") }}

## Usage

The module needs the [pysheds](https://github.com/mdbartos/pysheds) package, not installed with IGM: `pip install pysheds`. It reads the till water by its PISM name `tillwat`, which needs the PISM aliases (`core.aliases.builtin: [pism]`).

```yaml
# @package _global_

defaults:
  - override /processes:
    - climate
    - smb
    - subglacial_hydrology
    - iceflow
    - time
    - thk
    - enthalpy
    - arrhenius
    - flow_accumulation
  - override /outputs: [local]

core:
  aliases:
    builtin: [pism]            # flow_accumulation reads h_water_till as tillwat

processes:
  subglacial_hydrology:
    mode: till_storage
  flow_accumulation:
    update_freq: 10.0          # yr

outputs:
  local:
    vars_to_save: [thk, topg, phi, flow_accumulation]
```

The saved `flow_accumulation` outlines the subglacial drainage network: its highest values mark the main drainage paths.

## Hydraulic head and routing

The hydraulic head is

$$\phi = b + \frac{p_\mathrm{w}}{\rho_\mathrm{w}\, g}, \qquad p_\mathrm{w} = \rho_\mathrm{i}\, g\, h - N,$$

with the bed elevation $b$ (`topg`), the ice thickness $h$ (`thk`), $\rho_\mathrm{i}$ = 910 kg m⁻³, $\rho_\mathrm{w}$ = 1000 kg m⁻³, and the effective pressure $N$ of the till [@Bueler2015], computed from `h_water_till` with constants fixed in the code and capped at the overburden $\rho_\mathrm{i}\, g\, h$. The water is then routed on $\phi$ with pysheds: the pits and depressions of $\phi$ are filled and its flats resolved, each cell drains to the steepest-descent cell among its eight neighbors (D8), and the drainage is accumulated downstream.

## Parameters

{% set module_path = 'processes/flow_accumulation' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("flow_accumulation") }}
