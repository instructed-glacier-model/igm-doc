# Overview

This section covers everything beyond a single forward run: composing configurations, ensemble sweeps, parameter optimization against observations, the pretrained ice-flow emulator, migration between IGM versions, and the IGM internals for developers.

<div class="tutorial-cards">

  <a class="tutorial-card" href="../hydra/introduction/">
    <div class="tutorial-card-tag">Configuration</div>
    <h3>Hydra</h3>
    <p>Manage parameters, compose configurations, run ensemble sweeps, and deploy on clusters using the Hydra framework.</p>
    <div class="tutorial-card-footer">Read the docs →</div>
  </a>

  <a class="tutorial-card" href="../hydra/optuna_cluster/">
    <div class="tutorial-card-tag">Optimization</div>
    <h3>Optuna</h3>
    <p>Run Bayesian or multi-objective parameter optimization with the built-in IGM–Optuna sweeper, with parallel trials on one or several GPUs.</p>
    <div class="tutorial-card-footer">Read the docs →</div>
  </a>

  <a class="tutorial-card" href="../emulators/pretrained_emulator/">
    <div class="tutorial-card-tag">Ice flow</div>
    <h3>Pretrained emulators</h3>
    <p>Replace the ice-flow solve by a network trained beforehand on mountain glaciers: when it is valid, and what you must not change.</p>
    <div class="tutorial-card-footer">Read the docs →</div>
  </a>

  <a class="tutorial-card" href="../about/transition-IGM-2-to-3/">
    <div class="tutorial-card-tag">Migration</div>
    <h3>IGM v2 → v3</h3>
    <p>Transitioning from IGM v2? This guide covers the key changes in configuration syntax, module names, and parameter structure.</p>
    <div class="tutorial-card-footer">Read the guide →</div>
  </a>

  <a class="tutorial-card" href="../about/transition-IGM-3.1-to-3.2/">
    <div class="tutorial-card-tag">Migration</div>
    <h3>IGM v3.1 → v3.2</h3>
    <p>Upgrading from IGM v3.1? This guide covers the breaking changes: the unified ice-flow stack, renamed sliding/viscosity parameters, the new <code>assimilations</code> modules, and the umbrella <code>smb</code>/<code>climate</code> modules.</p>
    <div class="tutorial-card-footer">Read the guide →</div>
  </a>

  <a class="tutorial-card" href="../about/transition-IGM-3.3.0-to-3.3.1/">
    <div class="tutorial-card-tag">Migration</div>
    <h3>IGM v3.3.0 → v3.3.1</h3>
    <p>Upgrading from IGM v3.3.0? This guide covers the flat ice-flow configuration, the removed <code>emulated</code>/<code>solved</code> methods, and the changes to the enthalpy.</p>
    <div class="tutorial-card-footer">Read the guide →</div>
  </a>

  <a class="tutorial-card" href="../developer/">
    <div class="tutorial-card-tag">Developer</div>
    <h3>IGM internals</h3>
    <p>For contributors: how modules declare their inputs and outputs, how the state variable aliases work, and how to add diagnostic variables to a module.</p>
    <div class="tutorial-card-footer">Read the docs →</div>
  </a>

</div>
