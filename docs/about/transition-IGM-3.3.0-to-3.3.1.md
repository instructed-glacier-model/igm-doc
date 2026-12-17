# Migrating from IGM 3.3.0 to 3.3.1

IGM 3.3.1 changes the configuration of the ice flow. The `emulated`, `solved` and
`diagnostic` methods, deprecated since IGM 3.2, are removed: the former `unified` method is
now the ice flow itself, and its parameters move up one level. The enthalpy also changes
its defaults and its transport scheme, so its results differ from those of 3.3.0, as do those
of the classical solver, whose former default damping kept it from converging. Most
configurations need a few edits, listed on this page.

??? abstract "Migration at a glance: the checklist"
    - [ ] Move `processes.iceflow.unified.*` up to `processes.iceflow.*` and remove `method` (§1)
    - [ ] Remove the `emulator`, `solver` and `diagnostic` blocks, and `slidingco`; check the training defaults (§2)
    - [ ] Select a legacy `pinnbp` emulator by name in `network.pretrained_path` (§3)
    - [ ] In `data_assimilation`, use `optimization.lbfgs_nbitmax`, and `tau_ref` instead of `slidingco` in `control_list` and `output.vars_to_save` (§4)
    - [ ] If you use `enthalpy` with `thk`: put `thk` before `enthalpy` in the process list (§5)
    - [ ] If you set `iceflow.vertical_velocity.enabled: true` only for `enthalpy`, remove it (§5)
    - [ ] If you set `cg_newton.damping: 1e-6`, remove it (§6)
    - [ ] In user modules, replace `state.x.assign(v)` by `state.x = v` for input fields, and update imports from inside `igm.processes.iceflow` (§7)
    - [ ] With `oggm_shop` and an RGI 6.0 ID, set `thk_source: consensus_ice_thickness` to keep the former thickness (§8)

---

## 1. The ice-flow parameters move up one level

**Do:** remove `method: unified` and move the content of the `unified` block up to
`processes.iceflow`.

=== "IGM 3.3.0"

    ```yaml
    processes:
      iceflow:
        method: unified
        unified:
          mapping: network
          nbit: 5
          network:
            architecture: dahunet
    ```

=== "IGM 3.3.1"

    ```yaml
    processes:
      iceflow:
        mapping: network
        nbit: 5
        network:
          architecture: dahunet
    ```

On the command line, `processes.iceflow.unified.nbit=10` becomes `processes.iceflow.nbit=10`.

The defaults now sit in two files, `iceflow.yaml` for the main parameters and `iceflow_advanced.yaml`
for the technical ones (see the [parameters](../modules/processes/iceflow/parameters.md)); both are set
under `processes.iceflow`, as above. The default configuration files of all modules no longer carry
comments: the description and units of each parameter are in the parameter tables of its module page.

??? note "Old configurations still run, for now"
    IGM moves an old `unified` block (in a yaml file or on the command line) up by itself, drops
    `method: unified`, and prints the moved parameters in a deprecation panel. This will stop
    working in a future release, so update your files when you see the panel.

## 2. Removed ice-flow methods and parameters

**Do:** remove these parameters from your configuration. IGM stops at startup, with the list
of the parameters to remove, if it finds any of them.

<div class="equal-cols" markdown>

| Removed | Replacement |
|---|---|
| `processes.iceflow.emulator` | `processes.iceflow` with `mapping: network` (`network.*`, `nbit`, `retrain_freq`, ...) |
| `processes.iceflow.solver` | `processes.iceflow` with `mapping: identity` (`optimizer`, `nbit`, ...) |
| `processes.iceflow.diagnostic` | none (it compared the emulator with the solver) |
| `processes.iceflow.physics.sliding.slidingco` | `physics.sliding.tau_ref` $= \text{slidingco} \cdot u_\mathrm{ref}^{1/m}$ |

</div>

A network now trains with the defaults of the former `unified` method: `nbit_init` 300, `nbit` 5
and `retrain_freq` 5, instead of 1, 1 and 10 in the former `emulator` block. Set them to keep the
former behavior.

The [iceflow](../modules/processes/iceflow/index.md) page gives ready-to-use setups for the
three ways of computing the velocity: a network trained online, a pretrained emulator, and
the classical solver.

## 3. Legacy `pinnbp` emulators

**Do:** select a legacy emulator by its name, as a pretrained network.

=== "IGM 3.3.0"

    ```yaml
    processes:
      iceflow:
        method: emulated
        emulator:
          pretrained: true
          name: pinnbp_10_4_cnn_16_32_2_1_a
    ```

=== "IGM 3.3.1"

    ```yaml
    processes:
      iceflow:
        mapping: network
        network:
          pretrained: true
          pretrained_path: pinnbp_10_4_cnn_16_32_2_1_a
    ```

These emulators use the former friction convention: set `physics.sliding.u_ref: 1.0` and
`physics.sliding.tau_ref` to your former `slidingco`, and match `numerics.Nz` and
`numerics.vert_spacing` to the emulator (see the
[appendix on legacy emulators](../emulators/pretrained_emulator.md#appendix-legacy-pinnbp-emulators)).

## 4. Data assimilation

**Do:** set the iteration cap of the L-BFGS optimizer of `data_assimilation` with
`assimilations.data_assimilation.optimization.lbfgs_nbitmax` (default 100), instead of the
former `processes.iceflow.solver.nbitmax`. The automatic inference of the convexity weight and
the friction, `cook.infer_params`, was calibrated for the removed `emulated` method and now
raises an error.

**Do:** replace `slidingco` by `tau_ref` in `assimilations.data_assimilation.control_list`
($\tau_\mathrm{ref} = \mathrm{slidingco}\cdot u_\mathrm{ref}^{1/m}$), where IGM stops at startup
otherwise, and in `output.vars_to_save`, whose default now saves `tau_ref`.

## 5. Enthalpy

**Do:** if the geometry evolves, put `thk` before `enthalpy` in the list of processes; IGM
stops at startup otherwise. Without `thk`, the enthalpy runs on a fixed geometry, as before.

**Do:** remove `iceflow.vertical_velocity.enabled: true` if you set it only for the enthalpy.
The enthalpy now computes the velocity of the ice across its own levels from the divergence of
the ice flux, consistently with the thickness update, and no longer reads the vertical velocity
of the `iceflow` module.

The enthalpy results differ from those of 3.3.0, also because of:

- **`thermal.T_min`**, now 173.15 K instead of 243.15 K. It only guards against numerical
  undershoots, and no longer warms surfaces colder than −30 °C.
- **The thermal margin.** In ice-free columns, and in the columns one of whose eight neighbors is
  thinner than `solver.margin_ice_thickness_limit` (10 m by default), thermal advection and strain
  heating are switched off.
- **The horizontal advection**, which now uses the boundary conditions and the active cell faces
  of the thickness transport.
- **The frictional heating with the Weertman law**, which now includes the factor
  $u_\mathrm{ref}^{-1/m}$ of the friction law: 3.3.0 omitted it, and overestimated the heating
  for `u_ref` above 1 m yr⁻¹ (by a factor of about 4.6 at the default 100 m yr⁻¹).
- **The vertical diffusion**, now discretized correctly on stretched vertical grids
  (`vert_spacing` above 1, as with the default 4).

See the [enthalpy](../modules/processes/enthalpy.md) page.

## 6. Classical solver (Newton–CG)

**Do:** remove `cg_newton.damping` from your configuration if you copied the former default,
1e-6. The ice-flow energy is a mean over the cells, so its Hessian is small, and this damping
dominated it: the solver crawled and stopped on a failed line search that it reported as
converged. The default is now 1e-16, and classical solves (`mapping: identity`,
`optimizer: cg_newton`) converge, so their results differ from those of 3.3.0 (see
[Newton–CG](../modules/processes/iceflow/numerics.md#classical-solver-newtoncg)).

## 7. User modules

**Do:** the fields read from the input files are now constants, not variables: in a user module,
replace `state.x.assign(v)` by `state.x = v` for such a field.

**Do:** update the imports of code that reaches inside `igm.processes.iceflow`: its folders
`emulate`, `solve`, `unified`, `horizontal`, `vertical` and `diagnostic` are replaced by
`networks`, `mappings`, `optimizers`, `discretization`, `hessian` and others. The Thomas solver of
the enthalpy is now `igm.utils.math.tridiagonal.solve_tridiagonal_thomas`.

## 8. Ice thickness of `oggm_shop`

The default `inputs.oggm_shop.thk_source` is now `millan_ice_thickness` instead of
`consensus_ice_thickness`. The glacier directories of RGI 7.0, including the default glacier,
hold only the thickness `millan_ice_thickness`: with the former default, `oggm_shop` set the
ice thickness to zero, without a warning. Those of RGI 6.0 hold both.

**Do:** nothing with an RGI 7.0 ID. With an RGI 6.0 ID, set `thk_source: consensus_ice_thickness`
to keep the thickness of 3.3.0.

## 9. New features

These need no change to existing configurations:

- **Schedules.** `iceflow.nbit`, `iceflow.retrain_freq`, `iceflow.adam.lr`, `time.step_max` and
  `time.cfl` accept a piecewise-constant schedule over model time, `[[t_0, v_0], [t_1, v_1], ...]`
  (see the [iceflow user guide](../modules/processes/iceflow/guide.md#training-a-network-during-the-run)).
- **Saving a trained network.** With `iceflow.network.save_model: true`, a run saves its network
  after the initial training and at the end; another run can start from it and skip its own
  initial training (see the
  [iceflow user guide](../modules/processes/iceflow/guide.md#training-a-network-during-the-run)).
- **Cheaper enthalpy.** `enthalpy.solver.vertical_update_freq` updates the vertical part of the
  enthalpy every given number of years only (see the [enthalpy](../modules/processes/enthalpy.md) page).
- **Restarts and outputs.** `inputs.local.time` reads one time record of a NetCDF file, such as
  the output of a previous run (see [`local` inputs](../modules/inputs/local.md)), and the
  NetCDF outputs carry the long name and units of each variable (see
  [IGM names](../modules/variables/igm.md)).
