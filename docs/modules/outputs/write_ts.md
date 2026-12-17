# Module `write_ts`

!!! info "Brief summary"

    The `write_ts` output module writes the ice volume `vol` (km³, with the partial cells `Href` of a calving front) and the glaciated area `area` (km², ice thicker than 1 m) to the NetCDF time series `output_file` (`output_ts.nc`) in the run folder, at the start, every `processes.time.save` years and at the end of the run. It needs the [`time`](../processes/time.md) module and runs after the processes at each time step: `outputs: [write_ts]`.

!!! note
    The [`local`](local.md) output module writes the same time series to the same file by default (`write_ts: true`), and only this time series with `file_format_list: []`. Use `write_ts` only without `local`, or with `outputs.local.write_ts: false`.

## Usage

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [smb, iceflow, time, thk]
  - override /outputs: [write_ts]
```

`output_ts.nc` then holds the volume and area at each save time, e.g. 11 values for the default run from 2000 to 2100 with a save every 10 years.

## Parameters

{% set module_path = 'outputs/write_ts' %}
{% include "includes/parameters.j2" %}

**Contributors:** G. Jouvet, T. Gregov.
