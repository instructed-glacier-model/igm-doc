# Configuring custom modules

Your own modules (see [User modules](../modules/user_modules.md)) add their parameters to the configuration through the `defaults` list. For instance, Step 3 of the Aletsch [example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) (`experiment/params_A_step3.yaml`) uses three custom process modules (shortened):

```yaml hl_lines="4-7"
# @package _global_

defaults:
  - /user/conf/processes@processes:
      - smb_accmelt
      - clim_aletsch
      - track_usurf_obs

  - override /inputs:
    - local
  - override /processes:
    - track_usurf_obs
    - clim_aletsch
    - smb_accmelt
    - iceflow
    - time
    - thk
  - override /outputs:
    - local
    - live_dashboard

inputs:
  ...
processes:
  ...
outputs:
  ...
```

The highlighted entry imports the configuration files of the custom modules (not their code), so that their parameters become part of the final configuration; listing the modules in `override /processes` makes them run, in the order of that list, like the built-in ones. The entry reads

```yaml
- [FILE LOCATION]@[POSITION IN STRUCTURE]:
    - [NAME OF FILE]
    - ...
```

`[POSITION IN STRUCTURE]` is the parent group `processes`, **not** `processes.smb_accmelt`: the module-name level is supplied by the configuration *file itself*, as for the built-in modules (see [the template](#the-user-conf-template) below).

The files are looked up in the `user/` folder next to `experiment/`:

```bash
.
└── user
  ├── code
  │   └── inputs
  │   │   └── my_module.py
  │   └── processes
  │   │   └── my_module.py
  │   └── outputs
  │       └── my_module.py
  └── conf
    └── inputs
    │   └── my_module.yaml
    └── processes
    │   └── my_module.yaml
    └── outputs
      └── my_module.yaml
```

Here, the configuration of `smb_accmelt` is `user/conf/processes/smb_accmelt.yaml`. Asking for a file that does not exist, e.g.

```yaml
- /user/conf/processes@processes: smb_accmelt_other_name
```

stops the run with

```bash
In 'experiment/params_A_step3': Could not find 'user/conf/processes/smb_accmelt_other_name'
Available options in 'user/conf/processes':
	clim_aletsch
	eval_objective
	fit_dashboard
	mysmb
	smb_accmelt
	track_usurf_obs
	track_velsurf_obs
```

## The user conf template

We recommend that a user configuration file **follow the same template as the built-in modules**: all parameters nested under a single top-level key named after the module.

```yaml title="igm/conf/processes/avalanche.yaml (built-in)"
avalanche:
  update_freq: 1.0
  angleOfRepose: 30.0
  stop_redistribution_thk: 0.02
```

```yaml title="user/conf/processes/smb_accmelt.yaml (user)"
smb_accmelt:
  update_freq: 1
  weight_ablation: 1.25
  weight_accumulation: 1.0
  thr_temp_snow: 0.5
  thr_temp_rain: 2.5
  shift_hydro_year: 0.75
  ice_density: 910.0
  wat_density: 1000.0
  weight_Aletschfirn: 1.0
  weight_Jungfraufirn: 1.0
  weight_Ewigschneefeld: 1.0
```

Because the module-name level lives **inside** the file, the `defaults` entry targets the *parent* group:

```yaml title="params.yaml"
- /user/conf/processes@processes: smb_accmelt
```

This resolves to `processes.smb_accmelt.update_freq`, etc., where the module code reads it (`cfg.processes.smb_accmelt.update_freq`).

A flat file, with the parameters at the top level, also works if you import it with the module-level package, e.g. `- /user/conf/processes@processes.clim_carra_ela: clim_carra_ela`, as in the [enthalpy tutorial](../tutorials/enthalpy_dronbreen.md).

!!! tip "Why this template?"
    A module can then move between tiers (your project → shared/community → official) by **moving the file**, with no YAML rewrite, and the `@`-package directive is always `@processes`, `@inputs`, `@outputs` or `@assimilations`, never a per-module package.

### Importing several modules from the same group

A `defaults` list cannot contain the same `group@package` key twice: repeating `- /user/conf/processes@processes: ...` on separate lines raises *"Multiple values for user/conf/processes@processes"*. Pass the modules as a **list** under a single entry instead:

```yaml title="params.yaml"
- /user/conf/processes@processes:
    - smb_accmelt
    - clim_aletsch
    - track_usurf_obs
```

For a single module, either the list or the one-line form works. Modules in *different* groups each get their own entry, e.g. one `@inputs` entry and one `@processes` entry.

### Param-less modules

A module without parameters still gets its name and an empty mapping, so the key exists in the final configuration:

```yaml title="user/conf/processes/track_usurf_obs.yaml"
track_usurf_obs: {}
```
