# Overview

IGM runs from the command line. A simulation is fully described by a YAML parameter file; no source-code editing is needed.

!!! tip
    Install IGM first (see [Installation](installation/quick_start.md)), and activate its environment before running.

---

## Your first run

The [igm-examples](https://github.com/instructed-glacier-model/igm-examples) repository contains ready-to-run examples with their input data. Run the first step of the Aletsch example:

```bash
git clone https://github.com/instructed-glacier-model/igm-examples.git
cd igm-examples/aletsch
igm_run +experiment=params_A_step1
```

This simulates the Great Aletsch Glacier from 1900 to 2000 and shows the ice thickness and speed in a live dashboard (saved as PNG frames in the run folder on a machine without display). The results, among them the model output `output.nc`, go to a new folder `outputs/<date>/<time>/`. The [Aletsch tutorial](tutorials/aletsch.md) explains this run and the next steps. The `main` branch of igm-examples follows the latest IGM release; for an older IGM, check out the tag of its version (e.g. `git checkout v3.2`). To run another glacier, see [Any glacier with OGGM](tutorials/own_glacier.md).

---

## The basic command

```bash
igm_run +experiment=params
```

Hydra loads `experiment/params.yaml` from the current folder, combines it with IGM's default parameters, and starts the simulation. Run it from the folder that contains `experiment/`:

```
my_experiment/
├── experiment/
│   └── params.yaml    # parameter file
├── data/              # input data, e.g. input.nc
└── user/              # optional: your own modules
    ├── code/          # Python source files
    └── conf/          # their default parameters
```

Each run writes to its own folder, `outputs/<date>/<time>/`, so that runs never overwrite each other (see [Working directory](hydra/working_directory.md)). [Hydra: basics](hydra/basics.md) explains how to write a parameter file, and [User modules](modules/user_modules.md) how to add your own modules.

---

## Changing parameters

Any parameter can be changed directly on the command line:

```bash
igm_run +experiment=params processes.time.end=2100
```

To run several values in one go (Hydra multirun):

```bash
igm_run -m +experiment=params \
  processes.iceflow.physics.sliding.tau_ref=0.05,0.10,0.20
```

The runs are made one after the other, with their results in `multirun/<date>/<time>/<run number>/`; see [Parameter sweeps](hydra/distributed_computing.md) to run them in parallel.

---

## Where to go next

<div class="tutorial-cards">

  <a class="tutorial-card" href="../tutorials/">
    <div class="tutorial-card-tag">Tutorials</div>
    <h3>Step-by-step examples</h3>
    <p>Follow a complete simulation of the Aletsch Glacier from data loading to output, then add particle tracking, Optuna calibration, and ice-thickness inversion.</p>
    <div class="tutorial-card-footer">Browse tutorials →</div>
  </a>

  <a class="tutorial-card" href="../best_practices/checklist/">
    <div class="tutorial-card-tag">Best practices</div>
    <h3>Checklist &amp; tips</h3>
    <p>What to verify before trusting results: numerical stability, domain boundaries, mass conservation, and common pitfalls.</p>
    <div class="tutorial-card-footer">Read the checklist →</div>
  </a>

  <a class="tutorial-card" href="../best_practices/faq/">
    <div class="tutorial-card-tag">Q&amp;A</div>
    <h3>FAQ</h3>
    <p>Answers to common questions about installation, configuration, outputs, and troubleshooting.</p>
    <div class="tutorial-card-footer">Browse the FAQ →</div>
  </a>

</div>
