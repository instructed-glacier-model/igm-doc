# Best practices checklist

Go through this checklist to avoid common pitfalls before finalizing your study.

---

## Numerical stability

- [ ] **Verify CFL stability and time step size.** Lower `processes.time.cfl` (default 0.3) if you see oscillations, waves, or sudden thickness spikes, and watch the time step printed during the run: very small steps can indicate near-instability (see [Numerical tips: time stepping](numerical_tips.md#time-stepping-and-the-cfl-condition)).
- [ ] **Vary solver settings.** Results should not change significantly when you double `nbit` (iceflow iterations). With a network trained during the run, also test `retrain_freq` and the learning rate `adam.lr`: these three interact.
- [ ] **Validate the emulator.** With `mapping: network`, compare a short run, or a few saved states, with the classical solver (`mapping: identity`) to confirm that the emulator adds no significant error for your domain (see [checking an emulator](../modules/processes/iceflow/guide.md#checking-an-emulator)).
- [ ] **Stay within the validity envelope of a pretrained emulator.** With `network.pretrained: true` and no retraining, check that the glacier, the grid spacing, the Arrhenius factor and `tau_ref` lie within its [validity envelope](../emulators/pretrained_emulator.md#validity-envelope), and that it is not used on floating ice.

---

## Physical plausibility

- [ ] **Volume and area time series.** Plot the ice volume and area over time (`vol` and `area` in `output_ts.nc`, written by the `local` output module): abrupt jumps or monotonic growth to unrealistic values are red flags.
- [ ] **Mass balance.** Check that the SMB method suits your application: the [FAQ](faq.md) compares the `smb` methods (`simple`, `oggm`, `accpdd`).
- [ ] **Ice velocity.** Compare modeled surface velocities with observations where available; values above a few km yr⁻¹ are unusual for alpine glaciers.

---

## Data assimilation *(if applicable)*

- [ ] **Cost function convergence.** Residuals should decrease monotonically (at least on average); a stalling or erratic cost function often points to a learning rate or regularization issue.
- [ ] **Regularization.** Regularize (e.g. `regularization.tau_ref`, `regularization.arrhenius` of the [`data_assimilation`](../modules/assimilations/data_assimilation.md) module) to avoid over-fitting noisy observations, and check that inferred fields are physically smooth.
- [ ] **Inversion step count.** A modest number of inversion steps is usually sufficient for a good initialization; the forward simulation is more sensitive to the initial geometry than to the exact inversion accuracy.

See [Numerical tips](numerical_tips.md#data-assimilation-and-inversion) for deeper guidance, including scalar parameter calibration with Hydra + Optuna.

---

## Parameter sensitivity

- [ ] **Sensitivity to physical parameters.** Test key parameters, such as the Arrhenius factor, the basal friction `tau_ref` or the SMB parameters, with Hydra multirun (see [Parameter sweeps](../hydra/distributed_computing.md)):

    ```bash
    igm_run +experiment=params \
      processes.iceflow.physics.sliding.tau_ref=0.1,0.2,0.3 \
      --multirun
    ```

- [ ] **Sensitivity to initial conditions.** When initializing from observations by data assimilation, check how sensitive projections are to the initial ice thickness.
- [ ] **Run multiple times.** A network trained during the run starts from random weights (unless `processes.iceflow.network.seed` is set), so results can vary between runs: repeat the simulation a few times and check that key outputs (volume, velocities) agree.

---

## Reproducibility

- [ ] **Record the configuration.** Every run saves its full resolved configuration in `.hydra/config.yaml`: keep this file with your results.
- [ ] **Record the IGM version.** Every run writes it to `version.txt` in its output folder: the installed version (`pip show igm-model`), or the git commit when IGM is installed from a clone.
- [ ] **Use version-controlled params.** Keep your experiment files (`experiment/*.yaml`) in a git repository with the analysis scripts.

---

## Before finalizing your study

- [ ] Document which IGM version and which modules were used.
- [ ] Cite the relevant IGM references (see [Citing IGM](../about/cite.md)).
