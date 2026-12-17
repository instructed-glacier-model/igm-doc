# Module `time`

!!! info "Brief summary"

    The `time` module advances the model time $t$ and sets the time step. Every transient run needs it, after `iceflow` and before `thk`: `[smb, iceflow, time, thk]`. The run goes from `start` to `end` (in years), and the results are saved every `save` years.

{{ render_module_io("time") }}

## Usage

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk]

processes:
  time:
    start: 1900.0
    end: 2000.0
    save: 10.0
```

The status line printed during the run shows the model time (⏱ Time) and the time step (⏳ Step): a step much smaller than `step_max` means that the CFL condition limits it.

## Time step

The time step is the largest that

- satisfies the CFL condition of the thickness transport [@Jouvet2021]: the ice crosses at most `cfl` grid cells per step (0.3 by default; keep it below 1 with the default explicit scheme of `thk`, and set it to 0 to switch the condition off);
- does not exceed `step_max` (1 year by default);
- lands exactly on the save times.

With the [`calving_rate`](calving_rate.md) module, the calving and frontal-melt rates enter the CFL condition too, so that the calving front moves by at most `cfl` cells per step relative to the ice.

`step_max` and `cfl` are either numbers or piecewise-constant schedules over model time, `[[t_0, v_0], [t_1, v_1], ...]`: `v_k` applies from `t_k` (in years) on. For example, `step_max: [[0.0, 0.01], [50.0, 0.1]]` keeps the time step small during the first 50 years, while an emulator is still being trained (see the [iceflow](iceflow/guide.md#training-a-network-during-the-run) module), then relaxes it.

??? note "Velocity outliers"
    The CFL condition uses the largest speed of the domain, so a few unconverged cells can make the time step very small. With `cfl_percentile` below 100, it uses that percentile of the speed instead; the CFL condition then no longer holds in the fastest cells. The percentile is taken over the active cells of `thk` when `thk.domain.constraints` is set, and over all grid cells otherwise.

## Parameters

{% set module_path = 'processes/time' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("time") }}
