# Tutorials

Self-contained, step-by-step guides for running IGM on real glaciers.

!!! tip "Before you start"
    New to glacier processes? Explore this [website](https://www.antarcticglaciers.org/). New to glacier evolution modeling? Watch this [introductory video](https://youtu.be/eJNIr_0zOyk) first.

**Prerequisites:** a working IGM installation ([Quick start](../installation/quick_start.md)) and basic familiarity with the command line. All tutorial files (data, params, custom modules) are in the [igm-examples repository](https://github.com/instructed-glacier-model/igm-examples).

---

<div class="tutorial-cards">

  <a class="tutorial-card" href="aletsch/">
    <div class="tutorial-card-tag">First steps</div>
    <h3>Aletsch: forward modeling</h3>
    <p>Five steps, from a simple ELA-based SMB to a temperature-index model with custom modules, climate forcing and particle tracking.</p>
    <div class="tutorial-card-concepts">
      <span>smb</span><span>custom modules</span><span>climate forcing</span><span>particles</span><span>iceflow</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="own_glacier/">
    <div class="tutorial-card-tag">First steps</div>
    <h3>Any glacier with OGGM</h3>
    <p>Run any Randolph Glacier Inventory glacier from its ID (the <code>quick-demo</code> example) with OGGM data and climate and the pretrained emulator, then check its ice flow against observed velocities.</p>
    <div class="tutorial-card-concepts">
      <span>oggm_shop</span><span>climate</span><span>smb</span><span>pretrained emulator</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="aletsch_da/">
    <div class="tutorial-card-tag">Deep dive</div>
    <h3>Aletsch: parameter calibration with Optuna</h3>
    <p>Calibrate SMB weights and basal friction against 7 historical DEMs and observed velocities with single- and multi-objective Optuna sweeps.</p>
    <div class="tutorial-card-concepts">
      <span>Optuna</span><span>TPE</span><span>NSGA-II</span><span>Pareto front</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="aletsch_inversion/">
    <div class="tutorial-card-tag">Deep dive</div>
    <h3>Aletsch: ice-thickness inversion</h3>
    <p>Recover the ice-thickness field from surface velocities with the data_assimilation module, including L-curve regularization and a basal-friction sweep.</p>
    <div class="tutorial-card-concepts">
      <span>data_assimilation</span><span>inversion</span><span>L-curve</span><span>regularization</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="enthalpy_dronbreen/">
    <div class="tutorial-card-tag">Deep dive</div>
    <h3>Drønbreen: polythermal glacier and the enthalpy module</h3>
    <p>Model cold and temperate ice on a Svalbard glacier with the enthalpy module, then calibrate the thermal forcing against the radar-mapped cold–temperate transition surface.</p>
    <div class="tutorial-card-concepts">
      <span>enthalpy</span><span>polythermal</span><span>CTS</span><span>Optuna</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="igm_viz/">
    <div class="tutorial-card-tag">Tool</div>
    <h3>Visualizing output with igm_viz</h3>
    <p>Explore a run's output as an interactive 3-D animation: pick variables, adjust the view, animate frames and track volume and area.</p>
    <div class="tutorial-card-concepts">
      <span>igm_viz</span><span>Plotly</span><span>Dash</span>
    </div>
    <div class="tutorial-card-footer">View tutorial →</div>
  </a>

  <a class="tutorial-card" href="../edu/">
    <div class="tutorial-card-tag">Teaching</div>
    <h3>Teaching with IGM</h3>
    <p>The open Glacier Modelling course of the University of Lausanne, built on IGM, and a light emulator that runs on a laptop CPU.</p>
    <div class="tutorial-card-concepts">
      <span>course</span><span>notebooks</span><span>dahunet_edu</span>
    </div>
    <div class="tutorial-card-footer">Read more →</div>
  </a>

</div>

---

More tutorials are in preparation. To contribute a tutorial, open a pull request on the [igm-examples repository](https://github.com/instructed-glacier-model/igm-examples).
