# Module `thk`

!!! info "Brief summary"

    The `thk` module evolves the ice thickness `thk` by mass conservation: in every grid cell, the thickness changes by the ice that flows in, minus the ice that flows out, plus the surface and basal mass balances, $\partial_t h + \nabla\cdot(h\,\bar{\mathbf{u}}) = \mathrm{smb} + \mathrm{bmb}$. It reads the depth-averaged velocity of [`iceflow`](iceflow/index.md), the mass balances of [`smb`](smb.md) and, when it runs, [`bmb`](bmb.md), and the time step of [`time`](time.md), so it comes after them: `[smb, iceflow, time, thk]`. It then updates the ice surfaces `usurf` and `lsurf`, with flotation where there is water, and can track the calving front of marine and lake-terminating glaciers within the grid cells.

{{ render_module_io("thk") }}

<div class="module-cards module-cards--topics">
  <a class="module-card" href="#what-happens-in-a-time-step">
    {% include "assets/schematics/thk/step.svg" %}
    <span class="module-card-name">What happens in a time step</span>
    <p>Ice in, ice out, mass balance</p>
  </a>
  <a class="module-card" href="#transport-and-time-step">
    {% include "assets/schematics/thk/transport.svg" %}
    <span class="module-card-name">Transport and time step</span>
    <p>Upwind fluxes, slope limiter, CFL condition</p>
  </a>
  <a class="module-card" href="#domain-and-boundaries">
    {% include "assets/schematics/thk/boundaries.svg" %}
    <span class="module-card-name">Domain and boundaries</span>
    <p>Open, closed and inflow sides; active cells</p>
  </a>
  <a class="module-card" href="#marine-and-lake-termini">
    {% include "assets/schematics/thk/front.svg" %}
    <span class="module-card-name">Marine and lake termini</span>
    <p>Flotation, calving fronts, icebergs</p>
  </a>
</div>

## Usage

A land-terminating glacier needs no setting:

```yaml
# @package _global_

defaults:
  - override /processes: [smb, iceflow, time, thk]
```

A marine glacier at sea level, with a calving front tracked within the grid cells and calved in proportion to the water depth:

```yaml
# @package _global_

defaults:
  - override /inputs: [local]
  - override /processes: [iceflow, calving_rate, time, thk]

inputs:
  local:
    water_level:
      include: true
      value: 0.0                   # m, sea level

processes:
  iceflow:
    physics:
      energy_components: [viscosity, gravity, sliding, floating]
      sliding:
        use_mask_gr: true          # no basal friction under floating ice
      water_density: 1028.0        # kg/m3, sea water
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level]
  thk:
    ratio_density: 0.8852          # 910 / 1028
    front:
      method: sub_grid             # front tracked within the grid cells
      min_thickness: 50.0          # m, calve thinner floating front cells
    remove_rigid_body_modes: true  # remove icebergs
  calving_rate:
    law: water_depth
    water_depth:
      k: 2.0                       # 1/yr, calving rate = k * water depth
```

The ice flow needs the `floating` energy component, for the water pressure on the calving front, and the water level in its `inputs` (see its [user guide](iceflow/guide.md#marine-and-lake-terminating-glaciers)). `ratio_density` must equal `ice_density / water_density` of `iceflow`, which IGM checks at initialization. The front settings are explained in [Calving fronts](#calving-fronts), the removal of icebergs in [Icebergs](#icebergs), and the calving law in [`calving_rate`](calving_rate.md).

!!! tip "Checking a run"
    - The status line shows the ice volume (❄️ Volume), the sum of `thk` times the cell area. Without a calving front, it changes by the mass balance, except where ablation exceeds the ice present (the thickness is clipped at zero), and by the ice that crosses the sides of the domain or is removed as [icebergs](#icebergs).
    - With a calving front, the status line leaves out the ice of the partly filled front cells (`Href`), which the volume `vol` of `output_ts.nc` includes (see [`local`](../outputs/local.md)). Save `calved_thk` to see where ice was calved.
    - Save `divflux`, the flux divergence (m yr⁻¹): positive where the flow thins the ice, negative where it thickens it.

## What happens in a time step

{% include "assets/schematics/thk/time_step.svg" %}

The grid holds one ice thickness per cell. At every time step, `thk`:

1. computes the ice flux across each face of each cell, the velocity times the thickness, with the depth-averaged velocity (`ubar`, `vbar`) of [`iceflow`](iceflow/index.md);
2. changes the thickness of each cell by the ice that flows in, minus the ice that flows out, plus the mass balance `smb` + `bmb`, over the time step of [`time`](time.md);
3. sets the thickness to zero where ablation would make it negative;
4. updates the lower and upper surfaces `lsurf` and `usurf` (see [Flotation](#flotation)).

This reads

$$
h^{n+1} = \max\Big(h^{n} + \Delta t\,\big(\mathrm{smb} + \mathrm{bmb} - \nabla\cdot\mathbf{q}\big),\ 0\Big), \qquad \mathbf{q} = h\,\bar{\mathbf{u}},
$$

where the flux divergence $\nabla\cdot\mathbf{q}$, the net outflow per unit area, is saved as `divflux` (m yr⁻¹). The velocity is the one that `iceflow` computed at the start of the step: the flow responds to the new thickness at the next step.

??? note "The mass balance"
    `smb` and `bmb` are in m ice eq. yr⁻¹, positive for a gain. Without an `smb` field, the surface mass balance is zero. `bmb` counts only when the [`bmb`](bmb.md) process runs, so that a `bmb` field read from an input file, e.g. an earlier IGM output, is never applied by mistake.

??? note "The complete sequence of a step"
    1. With `domain.constraints`, update the [active cells](#active-cells).
    2. Transport the ice, and move the calving front when `front.method` is set.
    3. With `domain.constraints`, update the active cells again.
    4. With `remove_rigid_body_modes: true`, remove the [icebergs](#icebergs).
    5. Update `lsurf` and `usurf`.

## Transport and time step

### The explicit scheme

The ice is transported by an explicit upwind finite-volume scheme, the default `scheme: explicit` [@Jouvet2021]. The flux across a face is the face velocity, the mean of the two cells, times the thickness of the upwind cell, reconstructed linearly within it. The scheme conserves mass, and every cell is updated in parallel.

- `slope_type` limits the slope of the reconstruction, so that no oscillation appears: `minmod`, `godunov` (no slope: first-order upwind), or the default, the Superbee limiter [@Roe1986].
- `divflux_smooth_sigma` > 0 filters the face fluxes with a Gaussian of this standard deviation (in cells) before the divergence. The filtered flux remains conservative; 0, the default, switches the filter off.

### Time step

The scheme is stable while the ice crosses less than one cell per step: the CFL condition. The [`time`](time.md) module therefore takes the largest step for which the fastest ice crosses at most $C$ cells,

$$
\Delta t = \frac{C\,\Delta x}{u_\mathrm{max}},
$$

with $C$ = `time.cfl` (0.3 by default; keep it below 1) and $u_\mathrm{max}$ the largest velocity component over the grid, up to `time.step_max`. Fast ice and fine grids thus mean short steps. With [`calving_rate`](calving_rate.md), the calving rate counts as a speed too.

## Domain and boundaries

### Sides of the domain

Each side of the grid has its own condition: `boundary.left`, `boundary.right`, `boundary.top` (the first row in y) and `boundary.bottom` (the last row).

| Mode (aliases) | Ice across the side |
|---|---|
| `zero` (`open`), default | Ice leaves freely; none enters, as there is no ice outside. |
| `symmetric` (`closed`, `no_flux`, `reflective`) | None: the velocity normal to the side is zero. |
| `dirichlet` (`inflow`) | Ice outside is held at the initial thickness of the edge cells: it enters where the velocity of the edge cells points inward. |

For instance, a flowline with an ice divide on the left and an open terminus on the right, closed at the top and bottom:

```yaml
processes:
  thk:
    boundary:
      left: symmetric
      right: zero
      top: symmetric
      bottom: symmetric
```

These conditions apply to the transport of the ice thickness; the ice flow has its own [boundary conditions](iceflow/guide.md#boundary-conditions).

### Active cells

`domain.constraints` restricts the evolution to some cells. The others keep their thickness and take no mass balance, and no ice crosses the faces between active and inactive cells. Each entry of the list has a `method`; with several entries, a cell must satisfy all of them.

| `method` | Active cells | Option |
|---|---|---|
| `grounded` | grounded ice and land, from the flotation of the current geometry | |
| `initial_ice` | the cells thicker than `min_thickness` at the start | `min_thickness` (m, default 0) |
| `interior` | the cells of a mask whose four neighbors are in the mask too | `field`: the mask, a field of the state |
| `state_mask` | the cells of a mask | `field`: the mask, a field of the state |

```yaml
processes:
  thk:
    domain:
      constraints:
        - method: initial_ice   # the ice can thicken or thin, but not spread
```

The CFL condition of [`time`](time.md) then considers the active cells only. The calving fronts do not support active cells.

## Marine and lake termini

Ice floats where the water is deep enough, in the sea or in a lake. This section covers the flotation, the calving front and the icebergs; the ice flow needs its own settings for floating ice, listed in its [user guide](iceflow/guide.md#marine-and-lake-terminating-glaciers).

### Flotation

$$
\mathrm{lsurf} = \max\big(\mathrm{topg},\ \mathrm{water\_level} - r\,h\big), \qquad \mathrm{usurf} = \mathrm{lsurf} + h,
$$

with $r$ = `ratio_density` = $\rho_\mathrm{i}/\rho_\mathrm{w}$, the ice density over the water density. The ice floats where its base at flotation, a depth $r\,h$ below the water level, lies above the bed, and is grounded elsewhere.

- The water level `water_level` (sea or lake level) comes from the input module: a uniform value or a field of the input file (see [`local`](../inputs/local.md#water-level)). Without it, the domain has no water, and all ice is grounded.
- `ratio_density` (0.910 by default) must equal the ratio `physics.ice_density / water_density` of [`iceflow`](iceflow/index.md), which IGM checks at initialization: for sea water at 1028 kg m⁻³ and the default ice density of 910 kg m⁻³, set it to 0.8852.

### Calving fronts

Where ice flows onto open water, `front.method` sets how the front moves:

| Method | The front |
|---|---|
| `none` (default) | is left to the transport scheme: ice that flows into an ice-free cell spreads over it, so the front thins out over the water as a thin tongue. |
| `sub_grid` | is tracked within the cells from the ice volume of the partly filled cells, as in PISM [@Albrecht2011]. |
| `level_set` | is the zero contour of a level-set function `psi`, which the ice follows exactly. `psi` moves with the ice and retreats at the calving rate [@Bondzio2016]. |

Both front methods keep the front a sharp cliff (see their [requirements](#requirements)). They are part of IGM's extension to marine and lake-terminating glaciers [@Gregov2026b].

#### Full and partial cells

Both methods sort the cells at the front into two kinds:

- a **full** cell holds ice of thickness `thk`, the only ice that the ice flow sees;
- a **partial** cell is an ice-free water cell next to the ice: it collects the ice flowing into it, as a volume per cell area `Href` (m), until it is full. The ice flow and the surfaces do not see it.

| Field | Meaning |
|---|---|
| `thk` | thickness of the full cells (m) |
| `Href` | ice in the partial cells, as volume per cell area (m) |
| $H_r$ | thickness that a partial cell takes when it becomes full (m) |
| `ice_area_fraction` | 1 in full cells, the covered fraction of partial cells, 0 elsewhere |
| `calved_thk` | ice removed from each cell during the last step (m) |
| `calving_unapplied_thk` | `sub_grid` only: ablation that could not be applied during the last step (m) |
| `psi` | `level_set` only: the level-set function (m) |

The ice volume counts both: the ice of the full cells (`thk`) and the ice stored in the partial cells (`Href`), times the cell area, as the volume `vol` of `output_ts.nc` does.

#### One step of the front

The tabs follow one step of `sub_grid`; `level_set` differs in how it defines the covered fraction (see [`sub_grid` or `level_set`](#sub_grid-or-level_set)).

=== "1. Inflow"

    {% include "assets/schematics/thk/front_inflow.svg" %}

    The full cells change with the transport, as on land. The ice flowing into a partial cell goes into its `Href`, as does the mass balance over its covered fraction. Open water gains no ice from the mass balance.

    - The ice flow gives no velocity on open water: the velocity is first extended from the ice into the two rings of cells next to it, as the mean over their neighbors.
    - `front.first_order: true` (default) uses first-order upwind fluxes out of the cells next to the water, so that the flux into a partial cell is that of the ice next to it, $u\,H$ (Albrecht et al., 2011, Eq. 2). The rest of the ice keeps the limiter of `slope_type`.

=== "2. Advance"

    {% include "assets/schematics/thk/front_advance.svg" %}

    When `Href` reaches the threshold $H_r$, the cell becomes full, with `thk` = $H_r$, and the ice flow sees it from then on. The residual, `Href` − $H_r$:

    - with `sub_grid.residual: redistribute` (default), is shared among the ice-free water neighbors, which may fill in turn, for up to `sub_grid.max_iterations` passes; what is left stays in the cell;
    - with `discard`, is removed and counted in `calved_thk`.

    ??? note "The threshold thickness (`front.threshold`)"
        - `flux` (default): the thickness that continuity gives to the ice entering the cell, the mean over its ice neighbors of $H_n\,|u_n|/|u_p|$, with $|u_p|$ the speed extrapolated linearly to the cell. It is exact for a steady spreading ice shelf, where $u\,H$ is constant, and equals the mean of the neighbors where the speed is uniform.
        - `mean`: the mean thickness of the ice neighbors, as in PISM. On a front that thins downstream, it leaves a wall one cell thick that travels with the front (Albrecht et al., 2011, Sect. 3).

        In both cases, where the bed is above the mean base of the neighbors, the cell is filled up to their mean surface.

=== "3. Retreat"

    {% include "assets/schematics/thk/front_retreat.svg" %}

    Calving and frontal melt, at the rate $c + m_\mathrm{cf}$ (m yr⁻¹) of [`calving_rate`](calving_rate.md), drain the partial cells: each water cell next to the ice loses $\Delta t\,(c + m_\mathrm{cf})\,H_r\,L/\Delta x$ of `Href`, with $L$ the length of the front in the cell, in units of $\Delta x$ (1 for a front along a grid axis). What it cannot supply is taken from the full cells next to it (where the bed is below the water level), which become partial cells.

    - The front retreats by at most one cell per step; the ablation left over is reported in `calving_unapplied_thk`.
    - [`time`](time.md) includes $c + m_\mathrm{cf}$ in its CFL condition, so that the front retreats by at most `time.cfl` cells per step relative to the ice.
    - Without `calving_rate`, the front only moves with the ice.

=== "4. Rules and cleanup"

    Two rules set the position of the front directly:

    - `front.min_thickness` (m, 0: off) calves the floating front cells thinner than this value, until the front is at least this thick. It acts at every edge between ice and water, holes and rifts included (like PISM's `thickness_calving`): the `ocean_connected_only` option of `calving_rate` does not apply to it.
    - `front.fixed: true` keeps the front from advancing past its initial position: the ice that flows beyond it is calved. The front may still retreat.

    Then `Href` turns into thickness where the cell holds ice or is no longer below the water level, and is calved where no ice is left next to it.

#### `sub_grid` or `level_set`

| | `sub_grid` | `level_set` |
|---|---|---|
| Covered fraction of a partial cell | `Href` / $H_r$ | from `psi` |
| The front moves | as the partial cells fill and drain | with `psi`, at the velocity $\mathbf{u} - (c + m_\mathrm{cf})\,\mathbf{n}$ |
| A partial cell becomes full | when `Href` ≥ $H_r$ | when `psi` covers it, or when `Href` ≥ $H_r$ |
| Retreat in one step | at most one cell | as far as `psi` moves |
| Options | `sub_grid.max_iterations`, `sub_grid.residual` | `level_set.reinit_freq`, `level_set.reinit_iter`, `level_set.band` |

??? note "How `level_set` works"
    {% include "assets/schematics/thk/front_level_set.svg" %}

    `psi` is the signed distance to the front (m): negative in the ice, zero on the front, positive in the water. A cell crossed by the front is covered by the fraction $\min\big(\max(1/2 - \psi/w,\ 0),\ 1\big)$, with $w = \Delta x\,(|n_x| + |n_y|)$ its width across the front and $\mathbf{n}$ the normal to the front. At each step:

    1. the ice is transported as with `sub_grid` (step 1);
    2. `psi` moves at $\mathbf{u} - (c + m_\mathrm{cf})\,\mathbf{n}$, with the ice velocity extended `level_set.band` cells into the water (linearly in the first ring, as the ice at the front of a spreading shelf is faster than at the last full cell), in substeps of at most half a cell;
    3. calving removes the ice over the area that the front leaves, and a full cell that the calving front moves into becomes a partial cell;
    4. a partial cell that the front covers, or that is full by volume, becomes full at $H_r$, and its residual goes to the water cells that the front has entered;
    5. the rules of step 4 apply; `psi` is then tied to the ice (inside every full cell, outside every empty cell), and re-distanced every `level_set.reinit_freq` steps (default 1; 0: never) with `level_set.reinit_iter` iterations, without moving any ice.

    `calving_rate.band` must be at least `level_set.band`, and `calving_unapplied_thk` stays zero.

??? note "Mass budget of a front step"
    Each step closes the budget: the ice volume, full and partial cells together, changes by the mass balance (over the full cells and the covered fraction of the partial cells), minus the ice leaving through the sides of the domain, minus the calved ice, `calved_thk` times the cell area. Two exceptions: ablation larger than the ice present is clipped without being counted, and ice entering through a `dirichlet` side into an ice-free water cell at the edge is dropped.

??? note "Restarting a run with a calving front"
    `Href`, and `psi` with `level_set`, are read back from the input file: save them with the other fields (`outputs.local.vars_to_save`) to continue a run (see [Restarting a run](../inputs/local.md#restarting-a-run)). Without a calving front, an `Href` read from the input file is added to `thk`.

### Icebergs

With `remove_rigid_body_modes: true`, floating ice that is not anchored to grounded ice is removed after every step, and once at initialization. Such ice can drift or rotate freely: the force balance does not determine its velocity, and the classical solver of `iceflow` returns arbitrary speeds there, which shrink the time step.

- Floating ice is anchored when it is linked to grounded ice by elements of the ice-flow mesh (the squares between four neighboring ice nodes) that share a side; a contact through a single corner does not count.
- Grounded ice is never removed.
- With a calving front, the removed ice is added to `calved_thk`, and the cells that have just become full next to the anchored ice are kept.

### Requirements

!!! warning "Requirements of the calving fronts"
    `sub_grid` and `level_set` need the default `scheme: explicit`, no `domain.constraints` and `divflux_smooth_sigma: 0`; with `level_set`, `calving_rate.band` must be at least `front.level_set.band`. IGM checks these settings at initialization.

## Parameters

{% set module_path = 'processes/thk' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("thk") }}
