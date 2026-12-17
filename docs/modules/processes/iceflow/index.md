# Module `iceflow`

!!! info "Brief summary"

    The `iceflow` module computes the **velocity** of the ice from the **higher-order** ice-flow equations, written as an **energy to minimize**. The velocity is either solved for directly, or given by a **neural network** trained on that same energy, during the run or beforehand. This page gets you started; the [user guide](guide.md), [model and numerics](numerics.md) and [parameters](parameters.md) go further.

The IGM model paper describes the `iceflow` module further [@Jouvet2026]. The neural-network approach builds on earlier work [@Jouvet2021; @Jouvet2023b], and dedicated papers describe the network trained during a run [@Gregov2026], the pretrained DahuNet emulators [@Rosier2026], and the extension to marine and lake-terminating glaciers [@Gregov2026b].

{{ render_module_io("iceflow") }}

## Usage

The three setups below solve the same physical problem and differ in how the velocity is obtained. Each lists only the parameters that set it apart; the others keep their [default values](parameters.md).

=== "Network trained online (default)"

    A network is trained on the glacier at the start of the run, then retrained every few time steps as the geometry changes. This is IGM's default: set the physics, and the numerics [recommended](guide.md#any-setup) for most glaciers (the comments list the options):

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            tau_ref: 0.2154       # basal shear stress (MPa) at the sliding speed u_ref
            u_ref: 100.0          # m/yr
          viscosity:
            arrhenius: 78.0       # Arrhenius factor (MPa^-3 yr^-1)
        numerics:
          basis_vertical: molho   # molho, lagrange (default), legendre or ssa
          Nz: 2                   # 2 with molho, 1 with ssa, 4 to 10 with lagrange or legendre
          basis_horizontal: central  # central (default, the cheapest), q1, p1 or mac
        mapping: network
        nbit_init: 300            # training iterations at the start
        nbit: 5                   # training iterations at each retraining
        retrain_freq: 5           # retrain every 5 time steps
    ```

=== "Pretrained emulator (fastest)"

    DahuNet, a network trained beforehand on many glaciers, is used as it is: one evaluation per time step, no training. It is only valid in its training regime: at load time, IGM checks that the settings it was trained with (vertical basis, inputs, sliding law, ...) are unchanged, but not that your glacier lies within its training range (grid spacing, Arrhenius factor, friction, ...); see [the pretrained emulator](../../../emulators/pretrained_emulator.md).

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            u_ref: 100.0
        numerics:                 # the settings the emulator was trained with
          basis_vertical: molho
          Nz: 2
          basis_horizontal: q1
        mapping: network
        inputs: [thk, usurf, arrhenius, tau_ref, dX]
        nbit_init: 0              # no training at all
        nbit: 0
        retrain_freq: 0
        network:
          pretrained: true
          pretrained_path: dahunet_mini.keras
    ```

=== "Classical solver (reference)"

    No network: the velocity field itself is optimized at every time step with a Newton method, slower but the reference to check an emulator against. The settings below are those of the fast Newton–CG solver (see [the numerics](numerics.md)).

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            regularization: 1.0   # m/yr, keeps the Newton system well conditioned
        numerics:
          basis_vertical: molho   # the vertical basis the fast preconditioner is made for
          Nz: 2
          basis_horizontal: q1    # no checkerboard modes
        mapping: identity
        optimizer: cg_newton
        nbit: 20                  # at most 20 Newton iterations per solve
        retrain_freq: 1           # solve at every time step
        cg_newton:
          cg_tol: 1.0e-2
          hvp_mode: banded
          probe_batch: 9
          preconditioner: barotropic_multigrid
        halt:
          success:                # stop once the RMS velocity change stays below 1 m/yr for 3 iterations
            - criterion: abs_change
              metric: u
              abs_change: {tol: 1.0, reduction: rmse, consecutive: 3}
    ```

!!! tip "Checking a run"

    - With `display.print_cost: true`, the energy is printed during each solve or training: within one solve or training, it should decrease, then level off. From one time step to the next, it follows the glacier and may increase.
    - Double `nbit` (and `nbit_init` for the first solve): if the velocities change by more than a few percent, the solve or training is not converged.
    - Compare a few time steps of an emulator with the classical solver (see [checking an emulator](guide.md#checking-an-emulator)).

## Choosing a setup

| | Network trained online | Pretrained emulator | Classical solver |
|---|---|---|---|
| Settings | `mapping: network` | `mapping: network`, `network.pretrained: true` | `mapping: identity` |
| Work during the run | training every `retrain_freq` steps | none | a solve every step |
| Cost | low | lowest | high, grows with the domain |
| Accuracy | close to the solver, if trained enough | good inside its validity regime | reference |
| Use it for | any glacier or ice sheet (the generic choice) | mountain glaciers in its validity regime (the fastest start), large ensembles | verification and calibration, small or short runs |

The [recommendations](guide.md#recommendations) of the user guide list what to do and avoid with each, and the [pretrained emulator](../../../emulators/pretrained_emulator.md#three-ways-to-get-a-velocity-field) page compares the three in more detail.

## Going further

<div class="tutorial-cards">

  <a class="tutorial-card" href="guide/">
    <div class="tutorial-card-tag">Guide</div>
    <h3>User guide</h3>
    <p>How the velocity is computed, training a network during the run, viscosity and sliding laws, marine glaciers, resolution, boundary conditions, vertical velocity, recommendations from published tests, and troubleshooting.</p>
    <div class="tutorial-card-footer">Read the guide →</div>
  </a>

  <a class="tutorial-card" href="numerics/">
    <div class="tutorial-card-tag">Documentation</div>
    <h3>Model and numerics</h3>
    <p>The energy functional, the vertical and horizontal discretizations, the mappings, the optimizers and the Newton–CG solver, the halt criteria, and the vertical velocity.</p>
    <div class="tutorial-card-footer">Read the documentation →</div>
  </a>

  <a class="tutorial-card" href="parameters/">
    <div class="tutorial-card-tag">Documentation</div>
    <h3>Parameters</h3>
    <p>Typical configurations from the examples, and all the parameters with their default values.</p>
    <div class="tutorial-card-footer">See the parameters →</div>
  </a>

</div>

{{ render_contributors("iceflow") }}
