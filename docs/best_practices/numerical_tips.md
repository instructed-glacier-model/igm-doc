# Numerical tips

Practical guidance for getting the best out of IGM's numerical solvers.

!!! info "Iceflow-specific guidance"
    For solver mode selection, learning rates, checkerboard artifacts, and vertical basis choice, see the `iceflow` [user guide](../modules/processes/iceflow/guide.md).

---

## Time stepping and the CFL condition

By default, the [`thk`](../modules/processes/thk.md) module evolves the ice thickness with an explicit slope-limited finite-volume scheme, which is subject to the **Courant–Friedrichs–Lewy (CFL) condition**:

$$\frac{\|\bar{u}\|_\infty \, \Delta t}{\Delta x} \leq C$$

where $C$ is the CFL number (set by `processes.time.cfl`, default 0.3). The [`time`](../modules/processes/time.md) module chooses the time step $\Delta t$ adaptively to satisfy this bound, up to `processes.time.step_max`.

**Practical consequences:**

- Fast-flowing glaciers (e.g. outlet glaciers, tidewater) require smaller time steps.
- Finer grids also require smaller time steps for the same velocity.
- If the simulation is very slow, the flow speed may be unrealistically high: investigate the SMB or iceflow parameters, and see the [iceflow troubleshooting](../modules/processes/iceflow/guide.md#troubleshooting).

---

## Grid resolution

All IGM fields live on a **regular rectangular grid** with uniform spacing $\Delta x$, chosen for the features you want to resolve:

| Application | Typical $\Delta x$ |
|---|---|
| Alpine valley glacier | 50–200 m |
| Large icefield / ice cap | 200–500 m |
| Ice sheet domain | 1–10 km |
| Paleo-glaciation (Alps scale) | 500 m – 2 km |

!!! tip
    Halving the grid spacing roughly quadruples the memory requirement and reduces the maximum time step proportionally. Start coarse, then refine.

---

## Data assimilation and inversion

### Calibrating scalar parameters

To calibrate uniform scalar parameters (e.g. a uniform basal friction `tau_ref`, Arrhenius factor, ELA), we recommend **Hydra parameter sweeps** combined with **Optuna** for Bayesian optimization: a robust, easy-to-use approach that needs no change to the model code (see [Parameter sweeps](../hydra/distributed_computing.md) and [Optimization with Optuna](../hydra/optuna_cluster.md)).

### Spatially distributed inversion

Three modules invert spatially distributed fields (e.g. ice thickness or basal friction) from observations:

- [`data_assimilation`](../modules/assimilations/data_assimilation.md), the control method, used in the [Aletsch ice-thickness inversion](../tutorials/aletsch_inversion.md) tutorial;
- [`field_inversion`](../modules/assimilations/field_inversion.md), a newer route set to replace `data_assimilation`;
- [`time_relaxation`](../modules/assimilations/time_relaxation.md), which nudges the fields during a transient forward run.

!!! warning
    We recommend these inversions only to users already familiar with IGM, or experienced with PDE-constrained optimization in ice-sheet modeling. If you are new to IGM, start with the scalar calibration above.

---

## GPU memory

GPU memory is the most common bottleneck on large domains. If you run out of it:

1. Use a coarser grid.
2. Use fewer vertical levels (`processes.iceflow.numerics.Nz`; the MOLHO basis needs only 2).
3. With `mapping: network` and the `adam` or `ss_esoap` optimizer, train on patches: `processes.iceflow.data_preparation.framesizemax` splits the domain into patches whose sides are shorter than this number of cells, trained `patches_per_batch` at a time. This caps the memory of each training step.
