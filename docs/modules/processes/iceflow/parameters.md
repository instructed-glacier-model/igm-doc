# Module `iceflow`: parameters

The parameters of `iceflow` are set under `processes.iceflow`, in a configuration file or on the command line (e.g. `processes.iceflow.nbit_init=500`). A run sets only a few of them; the [user guide](guide.md) explains how to choose them.

## Typical configurations

One for each way to compute the velocity; every other parameter keeps its default value.

=== "Network trained online"

    A network trained during the run, with the training settings of the [Aletsch example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) (`experiment/common/iceflow_online.yaml`, sliding of `params_A_step5.yaml`) and the numerics [recommended](guide.md#any-setup) for most glaciers (the comments list the options):

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            tau_ref: 0.325    # basal shear stress (MPa) required to...
            u_ref: 100.0      # ...reach this basal sliding speed (m/yr)
        numerics:
          basis_vertical: molho   # molho, lagrange (default), legendre or ssa
          Nz: 2                   # 2 with molho, 1 with ssa, 4 to 10 with lagrange or legendre
          basis_horizontal: central  # central (default, the cheapest), q1, p1 or mac
        mapping: network
        inputs: [thk, usurf, arrhenius, tau_ref, dX]
        optimizer: adam
        nbit_init: 300        # training iterations at the start
        nbit: 5               # training iterations at each retraining
        retrain_freq: 5       # retrain every 5 time steps
        network:
          pretrained: false
          architecture: dahunet
    ```

=== "Pretrained emulator"

    A pretrained emulator, used without training, from the [Aletsch example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) (`experiment/common/iceflow_offline.yaml`, sliding of `params_A_step1.yaml`):

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            tau_ref: 0.325    # basal shear stress (MPa) required to...
            u_ref: 100.0      # ...reach this basal sliding speed (m/yr)
        numerics:                 # the settings the emulator was trained with
          basis_vertical: molho
          Nz: 2
          basis_horizontal: q1
        mapping: network
        inputs: [thk, usurf, arrhenius, tau_ref, dX]
        nbit_init: 0
        retrain_freq: 0
        network:
          pretrained: true
          pretrained_path: dahunet_mini.keras
    ```

=== "Classical solver"

    No network: the velocity itself is optimized at every time step with the Newton–CG method, as in the [overview](index.md#choosing-a-setup):

    ```yaml
    processes:
      iceflow:
        physics:
          sliding:
            regularization: 1.0   # m/yr, keeps the Newton system well conditioned
        numerics:
          basis_vertical: molho
          Nz: 2
          basis_horizontal: q1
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

{% set module_path = 'processes/iceflow' %}
{% set advanced = true %}
{% set param_heading = '##' %}
{% include "includes/parameters.j2" %}
