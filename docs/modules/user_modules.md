# User modules

You can write your own module, e.g. a climate or surface mass balance model tailored to your application, in a separate Python file and use it like the built-in ones, which follow the same structure and make good starting points. A user module has two parts: its code (this page) and its parameters, configured with Hydra ([Custom configurations](../hydra/custom_configurations.md)).

# Coding structure

`igm_run` runs the modules as follows (simplified from `igm/igm_run.py`):

```python
# build the four module lists from the Hydra cfg
inputs, processes, assimilations, outputs = setup_igm_modules(cfg, state)

# input modules: load data once
for m in inputs:
    m.run(cfg, state)

# init output modules: e.g. open files
for m in outputs:
    m.initialize(cfg, state)

# init assimilation and process modules
for m in assimilations + processes:
    m.initialize(cfg, state)

# time loop
while state.continue_run:
    for m in assimilations + processes:
        m.update(cfg, state)   # update state
    for m in outputs:
        m.run(cfg, state)      # write results

# finalize, e.g. write score
for m in assimilations + processes:
    m.finalize(cfg, state)
```

Within each group, the modules run in the order of the experiment file (e.g. under `override /processes`); assimilation modules share the lifecycle of process modules and always run ahead of them. Output modules are initialized *before* process modules, so that a process module can rely on them, e.g. on an output file being open. Without the `time` module, the loop runs once.

The functions a module must define depend on its kind:

- `inputs` modules: `run`;
- `assimilations` and `processes` modules: `initialize`, `update` and `finalize`, all three, even if some do nothing (`pass`);
- `outputs` modules: `initialize` and `run`. `run` is called at every time step; write only when `state.saveresult` is true (at the save times set by `processes.time.save`).

Each function takes the arguments `(cfg, state)`:

- `cfg` holds the parameters as a hierarchy (e.g. `cfg.processes.enthalpy.thermal.T_ref` is a parameter of the `enthalpy` process module);
- `state` holds the variables of the glacier state at time `t` as TensorFlow tensors (see [TensorFlow](#tensorflow)), read or modified as `state.[NAME_OF_VARIABLE]` (e.g. `state.thk`, the 2D ice thickness); see [State variables](state_variables.md) for their names.

IGM finds a user module `my_module` in the folder `user`, which lies alongside `experiment` and `data` (in the folder from which you run `igm_run`):

```
└── user
  ├── code
  │   └── inputs
  │   │   └── my_module.py
  │   └── processes
  │   │   └── my_module.py
  │   └── assimilations
  │   │   └── my_module.py
  │   └── outputs
  │       └── my_module.py
  └── conf
    └── inputs
    │   └── my_module.yaml
    └── processes
    │   └── my_module.yaml
    └── assimilations
    │   └── my_module.yaml
    └── outputs
      └── my_module.yaml
```

The code may also be a folder, e.g. `user/code/processes/my_module/my_module.py`. For each module listed in the experiment file, IGM first looks for a user module of that name, then for a built-in one, so a user module with the name of a built-in module replaces it (see [Overriding a module](#overriding-a-module)).

# Example

For a surface mass balance with an oscillating ELA, create a module `mysmb` in `user/code/processes/mysmb.py`:

```python
import math

import tensorflow as tf


def initialize(cfg, state):
    pass


def update(cfg, state):
    ELA = cfg.processes.mysmb.meanela + 750 * math.sin((state.t / 100) * math.pi)
    state.smb = state.usurf - ELA
    state.smb *= tf.where(state.smb < 0, 0.005, 0.009)
    state.smb = tf.clip_by_value(state.smb, -100, 2)


def finalize(cfg, state):
    pass
```

and a parameter file `user/conf/processes/mysmb.yaml` containing the default value:

```yaml
mysmb:
  meanela: 3200
```

The parameters are nested under the module name (`mysmb:`), as for the **built-in modules**, so the `defaults` entry targets the parent group with `@processes` (see [Custom configurations](../hydra/custom_configurations.md#the-user-conf-template) for the rationale and the syntax for importing several modules at once).

Then, in the experiment file `params.yaml`:

1. include the parameter file, to add its parameters to the existing ones;
2. list the module among the processes, to run its code.

```yaml
# @package _global_

defaults:
  - /user/conf/processes@processes: mysmb

  - override /inputs: [local]
  - override /processes:
     - mysmb
     - iceflow
     - time
     - thk
  - override /outputs: [local]
```

??? note "Declaring the variables a module reads and writes"
    A metadata file next to the code, `user/code/processes/mysmb.yaml` (not the parameter file), can list the variables the module reads (`needs`) and writes (`updates`), as the built-in modules do. IGM uses it for the optional check `core.check_module_needs` and for the save-time diagnostics; see [Module system](../developer/module_system.md).

# Example: removing thin ice

Ice that thins on land without a mass balance to remove it decays slowly and never reaches zero; its velocity is not determined, and it can shrink the time step (see the [`iceflow` troubleshooting](processes/iceflow/guide.md#troubleshooting)). A module `thin_ice`, listed right after `thk`, sets the ice thinner than a threshold to zero after each thickness update and recomputes the surfaces as `thk` does. In `user/code/processes/thin_ice.py`:

```python
import tensorflow as tf

from igm.processes.thk.surfaces import update_surfaces


def initialize(cfg, state):
    update(cfg, state)


def update(cfg, state):
    thin = (state.thk > 0.0) & (state.thk < cfg.processes.thin_ice.min_thickness)
    state.thk = tf.where(thin, tf.zeros_like(state.thk), state.thk)
    update_surfaces(cfg, state)


def finalize(cfg, state):
    pass
```

with `user/conf/processes/thin_ice.yaml`:

```yaml
thin_ice:
  min_thickness: 0.01   # m
```

and, in the experiment file, `- /user/conf/processes@processes: thin_ice` in the defaults and `thin_ice` after `thk` in the process list.

# Overriding a module

To modify a built-in module, write a user module with the same name: it replaces the built-in one, and can reuse its functions, so that you change only what you need.

For example, the [aletsch example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) seeds particles from a map with its own `particles` module, `user/code/processes/particles/particles.py`, used with `processes.particles.seeding.method: user`:

```python
import igm

# Take over the official functions
update = igm.processes.particles.particles.update
finalize = igm.processes.particles.particles.finalize


# Define a new initialize function using the official one
def initialize(cfg, state):
    igm.processes.particles.particles.initialize(cfg, state)
    [...]  # Load the custom seeding map


# Custom seeding_particles function
def seeding_particles(cfg, state):
    [...]  # Implement the custom seeding logic


# The official update calls it when seeding.method is "user"
igm.processes.particles.update_particles.seeding_particles_user = seeding_particles
```

!!! warning
    When overriding a function, set it in the module where the function is *called* (here `update_particles`), not where it is *defined*: these differ when the caller imports the function from another module.

# TensorFlow

IGM relies on [TensorFlow](https://www.tensorflow.org/) for computational efficiency, particularly on GPUs. The state fields are TensorFlow tensors, modified with **vectorized** TensorFlow operations that apply to a whole 2D field at once: avoid loops over the indices of 2D arrays. Many TensorFlow functions resemble NumPy ones (`tf.zeros()` instead of `np.zeros()`, ...):

```python
state.smb   = tf.where(state.usurf > 4000, 0, state.smb)                   # Imposes zero mass balance above 4000 m asl.
state.usurf = state.topg + state.thk                                       # Update surface topography with new ice thickness
state.smb   = tf.clip_by_value( (state.usurf - ela)*grad , -100, 2.0 )     # Define linear smb wrt z, with capping value
u = tf.concat( [u[:, 0:1], 0.5 * (u[:, :-1] + u[:, 1:]), u[:, -1:]], 1 )   # work on staggered grid
```

A tensor cannot be modified in place (`tensor[1, 2] = 5` fails): compute a new tensor and assign it to the state, as above. Only a `tf.Variable`, such as the time `state.t`, can be changed in place, with its `assign` method (`state.t.assign(...)`).

Keep all variables and operations within TensorFlow and avoid NumPy, to prevent unnecessary data transfers between GPU and CPU memory. The best way to learn TensorFlow in IGM is to read the code of the existing modules.

# Sharing your module

If your module could benefit the community and be included in the IGM package, contact the IGM development team.
