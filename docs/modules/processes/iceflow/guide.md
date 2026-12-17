# Module `iceflow`: user guide

How to set up the ice flow of a simulation. The [overview](index.md) gives ready-to-use setups, the equations are in [model and numerics](numerics.md), and every parameter is listed in [parameters](parameters.md).

<div class="module-cards module-cards--topics">
  <a class="module-card" href="#how-the-velocity-is-computed">
    {% include "assets/schematics/iceflow/velocity.svg" %}
    <span class="module-card-name">How the velocity is computed</span>
    <p>Energy minimization, by a neural network or a classical solver</p>
  </a>
  <a class="module-card" href="#training-a-network-during-the-run">
    {% include "assets/schematics/iceflow/training.svg" %}
    <span class="module-card-name">Training a network</span>
    <p>Iterations, learning rates, schedules, reusing a network</p>
  </a>
  <a class="module-card" href="#physics">
    {% include "assets/schematics/iceflow/physics.svg" %}
    <span class="module-card-name">Physics</span>
    <p>Viscosity and sliding laws</p>
  </a>
  <a class="module-card" href="#marine-and-lake-terminating-glaciers">
    {% include "assets/schematics/iceflow/marine.svg" %}
    <span class="module-card-name">Marine and lake termini</span>
    <p>Floating ice, water level, calving fronts</p>
  </a>
  <a class="module-card" href="#resolution-and-discretization">
    {% include "assets/schematics/iceflow/resolution.svg" %}
    <span class="module-card-name">Resolution</span>
    <p>Vertical basis, horizontal integration, precision</p>
  </a>
  <a class="module-card" href="#boundary-conditions">
    {% include "assets/schematics/iceflow/boundary.svg" %}
    <span class="module-card-name">Boundary conditions</span>
    <p>Frozen bed, periodic domain, prescribed inflow</p>
  </a>
  <a class="module-card" href="#recommendations">
    {% include "assets/schematics/iceflow/recommendations.svg" %}
    <span class="module-card-name">Recommendations</span>
    <p>What worked, and what to avoid, in published tests</p>
  </a>
  <a class="module-card" href="#troubleshooting">
    {% include "assets/schematics/iceflow/troubleshooting.svg" %}
    <span class="module-card-name">Troubleshooting</span>
    <p>Symptoms, causes and fixes</p>
  </a>
</div>

## How the velocity is computed

IGM writes the higher-order (Blatter–Pattyn) equations as the minimization of an energy: the viscous dissipation of the ice and the friction at its base, minus the work of gravity (and, at a calving front, of the water pressure). The velocity is the one that makes this energy smallest, and `mapping` sets what is optimized:

=== "`mapping: network` (default)"

    The weights of a neural network that maps the state of the glacier (ice thickness, surface elevation, Arrhenius factor, basal friction, grid spacing, ...) to the velocity. Training the network means minimizing the same energy over the glacier [@Jouvet2023b]: it needs no velocity data, and once trained, a new velocity costs a single evaluation.

    <figure class="diagram diagram--narrow">
    {% include "fig/network_mapping.svg" %}
    <figcaption>The neural network, of weights θ, maps the glacier state (c<sub>H</sub>, A<sub>H</sub>, h<sub>H</sub>, s<sub>H</sub>) to the velocity (u<sub>H</sub>, v<sub>H</sub>).</figcaption>
    </figure>

=== "`mapping: identity`"

    The velocity values themselves: a classical solver, which solves the ice flow at every time step (`retrain_freq: 1`), e.g. with the Newton–CG method (`optimizer: cg_newton`). It is the reference for the network; the [overview](index.md#choosing-a-setup) compares the three setups.

## Training a network during the run

The network is trained at the start of the run, then retrained every few time steps; between two trainings, it starts from its previous weights, so a few iterations suffice.

| Parameter | Default | Role |
|---|---|---|
| `nbit_init` | `300` | iterations of the initial training |
| `nbit` | `5` | iterations of each retraining |
| `retrain_freq` | `5` | time steps between two retrainings |
| `adam.lr_init` | `2e-3` | learning rate of the initial training |
| `adam.lr` | `5e-4` | learning rate of the retraining |
| `inputs` | `[thk, usurf, arrhenius, tau_ref, dX]` | fields read by the network |
| `network.architecture` | `dahunet` | architecture of the network |

=== "Schedules"

    `nbit`, `retrain_freq` and `adam.lr` can follow a schedule over model time, `[[t_0, v_0], [t_1, v_1], ...]`, where `v_k` applies from `t_k` (in years) on, e.g. to train more while the network is still learning the glacier:

    ```yaml
    processes:
      iceflow:
        nbit: [[0.0, 25], [50.0, 5]]
        retrain_freq: [[0.0, 1], [50.0, 5]]
      time:
        step_max: [[0.0, 0.01], [50.0, 0.1]]
    ```

    For the first 50 years, the network is retrained at every time step with 25 iterations, and time steps are at most 0.01 years; then every 5 time steps with 5 iterations, and at most 0.1 years. The [time](../time.md) module also accepts a schedule for `cfl`.

=== "Reusing a trained network"

    With `network.save_model: true`, the network is saved in the output folder of the run: `emulator_init.keras` after the initial training, and `emulator_final.keras` at the end. Another run with the same settings can start from either file and skip its own initial training, e.g. each run of a forcing or parameter sweep that starts from the same state [@Gregov2026b]:

    ```yaml
    processes:
      iceflow:
        nbit_init: 0
        network:
          pretrained: true
          pretrained_path: outputs/2026-12-15/10-00-00/emulator_init.keras
    ```

    A relative `pretrained_path` is taken from the folder `igm_run` is launched from. The settings the network depends on (vertical basis, inputs, sliding law, ...) must be the same in both runs; IGM checks them when it loads the file, as for a [pretrained emulator](../../../emulators/pretrained_emulator.md#what-you-must-not-change-and-why). Only the weights are saved, not the state of the optimizer.

=== "Architectures"

    The default, `dahunet`, also derives cheap velocity estimates from low-order ice-flow balances (`network.params.features`), which make the training faster and more robust [@Gregov2026]. The others (`network.architecture`, all listed in the [parameters](parameters.md)) include `cnn`, `fno` (a Fourier neural operator) and `hybrid_dahunet_fno`. On marine glaciers, the Fourier layers of `fno` and `hybrid_dahunet_fno` capture the long-distance coupling of the velocity of an ice shelf, which a convolutional network of limited reach cannot.

## Physics

### Viscosity

Ice follows Glen's flow law, with the Arrhenius factor `viscosity.arrhenius` (78 MPa⁻³ yr⁻¹ by default, in MPa⁻ⁿ yr⁻¹ for an exponent `viscosity.exponent` other than 3) and the `viscosity.enhancement_factor`. The value of `arrhenius` is used unless the field is given in the inputs or computed from the ice temperature by the [arrhenius](../arrhenius.md) module; the enhancement factor multiplies the value of `arrhenius` and the field of the arrhenius module, not a field given in the inputs. The ice flow uses one Arrhenius factor per column ([model and numerics](numerics.md#energy-functional)).

### Sliding

The basal shear stress $\tau_b$ follows `sliding.law`, with $u_b$ the basal velocity: `tau_ref` is the basal shear stress at the sliding speed `u_ref`, and `exponent` is $m$. The field `tau_ref` is taken from the inputs if they hold it, and set to the value of `sliding.tau_ref` otherwise.

=== "`weertman` (default)"

    $$\tau_b = \tau_\mathrm{ref}\,\left(\frac{|u_b|}{u_\mathrm{ref}}\right)^{1/m}$$

    The power law, with `tau_ref`, `u_ref` and `exponent` only. The former friction coefficient `slidingco` (IGM 3.1) is $\tau_\mathrm{ref}\,u_\mathrm{ref}^{-1/m}$.

=== "`budd`"

    $$\tau_b = \tau_\mathrm{ref}\,\left(\frac{N}{N_\mathrm{ref}}\right)^q\,\left(\frac{|u_b|}{u_\mathrm{ref}}\right)^{1/m}$$

    The power law scaled by the effective pressure $N$ [@Budd1979], with `N_ref` and `q_exponent`.

=== "`mohr_coulomb`"

    $$\tau_b = N \tan\varphi\,\left(\frac{|u_b|}{u_\mathrm{ref}}\right)^{1/m}$$

    The pseudo-plastic law of PISM, with the friction angle `phi` (or `phi_min` and `phi_max`, interpolated between the bed elevations `bed_min` and `bed_max`), the bounds `tauc_min` and `tauc_max` of the yield stress, and its value `tauc_ice_free` in ice-free cells.

=== "`regu_coulomb`"

    $$\tau_b = \mu N\,\left(\frac{|u_b|^{p}}{|u_b|^{p} + u_c^{p}}\right)^{1/(m+1)}, \quad p = 1+\frac{1}{m}, \quad u_c = u_\mathrm{ref}\,\left(\frac{\mu N}{\tau_\mathrm{ref}}\right)^m$$

    The law of `weertman` at low speed and the Coulomb limit $\mu N$ at high speed [@Shapero2021], with `mu`.

!!! note "Laws with the effective pressure"
    With `budd`, `mohr_coulomb` and `regu_coulomb`, $N$ comes from the [subglacial_hydrology](../subglacial_hydrology.md) module: add `effective_pressure` to `inputs` and list `subglacial_hydrology` before `iceflow` in the processes. With the [enthalpy](../enthalpy.md) module, the law must be `weertman` or `mohr_coulomb`.

## Marine and lake-terminating glaciers

By default, the ice flow treats floating ice as grounded. A marine or lake-terminating glacier needs:

1. the `floating` energy component, so that the water pressure acts on the calving front;
2. a water level, given by the [`local`](../../inputs/local.md) input module and listed in `inputs` (see [`thk`](../thk.md) for the flotation);
3. no basal friction under floating ice, `sliding.use_mask_gr: true` (by default, it keeps its `tau_ref`); `sliding.use_subgrid_gl: true` then weights the friction by the grounded fraction of the area around each node, so that it follows the grounding line within a cell [@Leguy2021] (with `mohr_coulomb`, set `tauc_min: 0`);
4. for sea water, its density and the matching `thk.ratio_density`;
5. the sides of the domain open to the water, `physics.cf_eswn`, among `E`, `S`, `W` and `N`.

```yaml
inputs:
  local:
    water_level:
      include: true
      value: 0.0               # m
processes:
  iceflow:
    physics:
      energy_components: [viscosity, gravity, sliding, floating]
      water_density: 1028.0    # kg/m3, sea water
      cf_eswn: [E]             # east side open to the water
      sliding:
        use_mask_gr: true
        use_subgrid_gl: true
    inputs: [thk, usurf, arrhenius, tau_ref, dX, water_level]
  thk:
    ratio_density: 0.8852      # 910 / 1028
```

The calving front then moves with the laws of [`calving_rate`](../calving_rate.md), and floating ice melts with [`bmb`](../bmb.md), forced by [`ocean`](../ocean.md). The [recommendations](#marine-and-lake-termini) list the settings that worked in the study of these glaciers [@Gregov2026b].

## Resolution and discretization

The velocity in each ice column is a combination of `Nz` vertical functions, chosen with `numerics.basis_vertical`:

| `basis_vertical` | `Nz` | Velocity in each column | Use it for |
|---|---|---|---|
| `lagrange` (default) | ≥ 2 | piecewise polynomials on `Nz` levels, packed towards the bed by `vert_spacing` | a detailed vertical profile |
| `molho` | 2 | a sliding part and a shear part, with the shallow-ice profile | most glaciers, at a lower cost |
| `ssa` | 1 | depth-averaged | ice shelves and fast-sliding ice |
| `legendre` | ≥ 1 | polynomials of increasing degree | |

`numerics.basis_horizontal` sets how the energy is integrated in each cell. The default, `central`, uses one point per cell and is the cheapest; with the classical solver, it can let neighboring cells move in opposite directions without changing the energy (a checkerboard pattern), which `q1`, `p1` and `mac` rule out. The network mapping is not affected. `numerics.precision` is `single` (the default) or `double`.

## Boundary conditions

The conditions listed in `bcs` apply to the velocity:

| Condition | Effect |
|---|---|
| `frozen_bed` | no sliding: $\mathbf{u} = \mathbf{0}$ at the bed |
| `periodic_ns`, `periodic_we` | periodic domain in the north–south or west–east direction |
| `no_inflow` | no inflow of ice across the borders of the domain |
| `dirichlet` | velocity prescribed on the borders by `bc.dirichlet.{left,right,top,bottom}`: a scalar sets both components, a pair `[u, v]` each one, `null` leaves the border free |

For instance, ice entering at 300 m yr⁻¹ through the left border, uniform over the depth (the value is given to every vertical degree of freedom, which are velocities at the levels, or at the bed and the surface with MOLHO):

```yaml
processes:
  iceflow:
    bcs: [dirichlet]
    bc:
      dirichlet:
        left: [300, 0]
        right: null
        top: null
        bottom: null
```

## Vertical velocity

The module can also compute the vertical velocity $w$, with `vertical_velocity.enabled: true`, to track particles in 3D (`particles.tracking.method: "3d"`) or to save `W`, `wvelsurf` and `wvelbase`. The [enthalpy](../enthalpy.md) module does not need it: it computes the velocity across its own thermal levels. The method is described in [model and numerics](numerics.md#vertical-velocity).

## Recommendations

These recommendations come from tests of IGM's ice flow on real glaciers: mountain glaciers with a network trained online [@Gregov2026] or pretrained [@Rosier2026], marine and lake-terminating glaciers [@Gregov2026b], and, in the model paper, a calibration of Aletsch Glacier and the onset of a glaciation of the Alps at grid spacings from 6 km to 200 m, on one RTX 4090 GPU with 24 GB [@Jouvet2026]. Their figures hold for the glaciers and setups of these studies; elsewhere, they are a starting point, to [check](#checking-an-emulator).

### Any setup

<div class="grid" markdown>

!!! success "Do"
    - Use the **MOLHO** vertical basis (`basis_vertical: molho`, `Nz: 2`) unless you need a detailed vertical profile: it represents both the plug flow of fast or floating ice and the vertical shear of grounded ice. The [enthalpy](../enthalpy.md) has its own vertical grid, so this does not limit the thermal resolution.
    - Expect a **detailed vertical profile** to cost memory more than time: on the Alps, with a network trained online, `basis_vertical: lagrange` with `Nz: 10` took only about 10 % more run time than MOLHO, but no longer fit on the GPU below 400 m, against 300 m with MOLHO.
    - Keep **single precision**: on Pine Island Glacier, the classical solver ran up to 3.7 times faster than in double precision, with half the memory, for a difference in velocity below 0.03 %.
    - Use `basis_horizontal: q1` with the **classical solver**: the default `central` leaves it free to add checkerboard patterns.
    - **Run on a GPU**: a 500-year run of the Alps at 400 m took about 6 minutes, about 120 times less than on a 32-core CPU.
    - **Share the GPU between small runs**, which leave it under-occupied: in an [Optuna calibration](../../../hydra/optuna_cluster.md) of Aletsch Glacier at 100 m (132 × 225 cells) with the pretrained emulator, ten runs shared the GPU, for about 600 runs of 140 years in 100 minutes.
    - Budget **about 8 times the run time per halving of the grid spacing** on fine grids (from 1200 m down on the Alps): four times the cells, and twice the time steps through the CFL condition. At 300 m (6 × 10⁶ cells), a time step of the ice flow took about 0.2 s.

!!! failure "Avoid"
    - **A coarse grid to save time**: while the GPU is under-occupied (below about 10⁵ cells), halving the grid spacing of the Alps cost only 1.4 to 2 times more.
    - **Splitting one run across GPUs**: a simulation runs on a single GPU; [give the others](../../../hydra/distributed_computing.md#running-on-several-gpus) to other runs.

</div>

### Network trained online

<div class="grid" markdown>

!!! success "Do"
    - Keep the default **`dahunet`** with its physics-based input features: on mountain glaciers, it is much more robust to the choice of settings than a network fed with the raw fields, and two to four times more accurate for the same run time.
    - Give the network **more iterations when the geometry changes fast** (onset of a forcing, front collapse), and fewer close to equilibrium, with a [schedule](#training-a-network-during-the-run).
    - Try a **small network retrained at every time step**: on the Alps at 300 m, a network of 3.2 × 10⁴ weights with one `adam` iteration per time step (`nbit: 1`, `retrain_freq: 1`) had an L2 error of 5.2 m yr⁻¹ in depth-averaged speed against the classical solver, and an ice volume within 1 % after 200 years.
    - **Check the GPU memory** before refining the grid: on the Alps (MOLHO), the training needed about 3.3 GiB per million cells, and filled the GPU at 6 × 10⁶ cells (300 m). This memory also grows with the depth of the network.

!!! failure "Avoid"
    - **Enlarging the network** to make it more accurate: what matters is the smallest network that the few iterations of each retraining can bring to the solution. To gain accuracy, retrain it more often or longer (`retrain_freq`, `nbit`).
    - A **plain `fno`** on mountain glaciers: on Aletsch Glacier, it solved one state well from scratch, but lost most of its accuracy from one time step to the next.

</div>

### Pretrained emulator

<div class="grid" markdown>

!!! success "Do"
    - Use **`dahunet_mini.keras`**, the emulator selected in its paper: the larger `dahunet.keras` is hardly more accurate, and the smaller `dahunet_micro.keras` is clearly less accurate in the tail of its errors.
    - Stay within its [**validity envelope**](../../../emulators/pretrained_emulator.md#validity-envelope): land-terminating mountain glaciers and ice caps, a grid spacing from 50 to 250 m, and an Arrhenius factor and `tau_ref` in its training ranges. Inside it, its errors do not build up: the ice volume stayed within 6 % of the classical solver over 500-year advance–retreat cycles.
    - Give it **fields that vary in space** when you have them, such as `tau_ref` from an inversion or `arrhenius` from the [enthalpy](../enthalpy.md), with their values in the training ranges. Each training glacier had uniform fields, but the network computes the velocity of a cell from the inputs around it, and the two factors were sampled independently.
    - Use it for **the largest grids**: evaluated only, it needed about 1.1 GiB of GPU memory per million cells, a third of a network trained online, and ran 500 years of the Alps at 200 m (1.4 × 10⁷ cells) in less than one hour.

!!! failure "Avoid"
    - **Marine or lake-terminating glaciers, floating ice and ice sheets**: it was trained on land-terminating glaciers only.
    - **Grids much coarser than 250 m**: on the Alps, its error in depth-averaged speed grew from 2.3 m yr⁻¹ at 300 m to 99 m yr⁻¹ at 1200 m. A network trained online, retrained at each resolution, keeps a moderate error there.

</div>

### Marine and lake termini

<div class="grid" markdown>

!!! success "Do"
    - Use `network.architecture: hybrid_dahunet_fno`, with `water_level` in `inputs`: its **Fourier layers** capture the long-range coupling of ice shelves and fast ice streams.
    - Train it with **`optimizer: ss_esoap`**, more efficient than `adam` on these glaciers; the study used `ss_esoap.lr: 3.0e-4` (the default) and `ss_esoap.lr_init: 3.0e-4` (default 1e-3).
    - Let **`init_stop.enabled: true`** end the initial training, with `nbit_init` as its cap (4000 in the study); the automatic stop costs one classical solve of the initial state.
    - **Save the network** after its initial training (`network.save_model: true`) and [reuse it](#training-a-network-during-the-run) in the other runs of a sweep.
    - Start from **25 to 50 iterations every second time step** while the forcing sets in, then 10 to 20 (`nbit` and `retrain_freq` as schedules): the surface speed stayed within 3–4 % of the classical solver on Sermeq Kujalleq and Pine Island Glacier, for runs 7 to 12 times faster. Beyond about 20 iterations, the error no longer decreased.

!!! failure "Avoid"
    - The network on **small or short runs**: its initial training takes a few minutes, so on Mendenhall Glacier (a few hundred time steps), the classical solver was nearly as fast, and exact. On mountain glaciers, the network is the fastest option in all cases.
    - **Relying on the run to correct itself**: unlike on land, the error of a marine run is not damped by the geometry, because the network reacts too weakly to its own drift. Check it as below.

</div>

### Checking an emulator

!!! example "Two checks"
    - **The most complete:** run one member of an ensemble with the classical solver (`mapping: identity`, `optimizer: cg_newton`), affordable when it takes a few hours at most.
    - **A cheaper one:** save the state at a few times of interest (e.g. before and after a grounding-line jump), solve these states with the classical solver, and compare with the network on the same states. This measures the error of the network itself, without the drift of the trajectory, which is what the retraining controls.

## Troubleshooting

??? bug "Velocities blow up, or turn to NaN"
    **Possible cause:** a learning rate that is too large. **Fix:** lower `adam.lr` and `adam.lr_init`.

??? bug "The energy oscillates and does not level off"
    **Possible causes:** too few iterations, or a learning rate that is too large. **Fix:** raise `nbit` and `nbit_init`, lower the learning rate, and compare with the classical solver.

??? bug "A checkerboard pattern in the velocity (classical solver)"
    **Possible cause:** the zero-energy modes of `basis_horizontal: central`. **Fix:** use `basis_horizontal: q1` (or `p1`, `mac`).

??? bug "Huge speeds on floating or very thin ice, and tiny time steps"
    **Possible cause:** the velocity of floating ice without anchor to grounded ice, or of ice a few centimeters thick, is undetermined. **Fix:** set `thk.remove_rigid_body_modes: true`, and set ice thinner than about 1 cm to zero with a small [user module](../../user_modules.md#example-removing-thin-ice), rather than letting it decay.

??? bug "The classical solver stops early, with velocities a few percent off"
    **Possible cause:** a `cg_newton.damping` that dominates the Hessian of the energy, such as 1e-6, the default before IGM 3.3.1: the Newton steps shrink until the line search fails, and the solve stops as if converged. **Fix:** remove `cg_newton.damping` (default 1e-16).

??? bug "The Newton solver stalls or needs many CG iterations"
    **Possible causes:** regularizations too small for the Newton system, or floating ice without anchor to grounded ice, whose rigid-body motion leaves the Hessian singular. **Fix:** set `physics.sliding.regularization: 1.0` (see [Newton–CG](numerics.md#classical-solver-newtoncg)), and `thk.remove_rigid_body_modes: true` to remove such ice.

??? bug "A pretrained emulator refuses to load"
    **Possible cause:** settings different from those it was trained with. **Fix:** see [what you must not change](../../../emulators/pretrained_emulator.md#what-you-must-not-change-and-why).
