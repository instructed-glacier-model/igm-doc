# Application help

`igm_run --help` lists the modules available in IGM, then prints the configuration; with an experiment (`igm_run +experiment=params --help`), the final configuration of that experiment (see [Basics](basics.md)). It starts with:

```bash
igm_run is powered by Hydra.

== Configuration groups ==
Compose your configuration from those groups (group=option)

assimilations: data_assimilation, field_inversion, pretraining, time_relaxation
inputs: load_ncdf, load_tif, local, oggm_shop
outputs: live_dashboard, local, plot2d, write_ncdf, write_tif, write_ts, write_vtp
processes: arrhenius, avalanche, bedrock_temperature, bmb, calving_rate, clim_glacialindex, clim_oggm, clim_station, climate, enthalpy, flow_accumulation, gflex, glerosion, iceflow, iceflow_advanced, ocean, particles, read_output, rockflow, smb, smb_accpdd, smb_oggm, smb_simple, subglacial_hydrology, texture, thk, time


== Config ==
Override anything in the config (foo.bar=value)

...
```

These are the configuration files of the built-in modules; custom modules (in `user/conf/`) are not listed. `iceflow_advanced` holds the technical parameters of `iceflow` and is loaded with it: do not list it among the processes. `clim_glacialindex`, `clim_oggm`, `clim_station`, `smb_accpdd`, `smb_oggm` and `smb_simple` are the old names of the [`climate`](../modules/processes/climate.md) and [`smb`](../modules/processes/smb.md) methods: selecting one stops the run with an error that points to its replacement.

Hydra's own help, `igm_run --hydra-help`, lists its command-line flags and the installed launchers and sweepers:

```bash
== Flags ==
--help,-h : Application's help
--hydra-help : Hydra's help
--version : Show Hydra's version and exit
--cfg,-c : Show config instead of running [job|hydra|all]
--resolve : Used in conjunction with --cfg, resolve config interpolations before printing.
--package,-p : Config package to show
--run,-r : Run a job
--multirun,-m : Run multiple jobs with the configured launcher and sweeper
...
--info,-i : Print Hydra information [all|config|defaults|defaults-tree|plugins|searchpath]
Overrides : Any key=value arguments to override config values (use dots for.nested=overrides)

== Configuration groups ==
Compose your configuration from those groups (For example, append hydra/job_logging=disabled to command line)

hydra: config
...
hydra/launcher: basic, joblib
hydra/output: default
hydra/sweeper: basic, igm_optuna
```

`joblib` appears once the [joblib launcher](distributed_computing.md) is installed; `igm_optuna` is IGM's [Optuna sweeper](optuna_cluster.md). For more, see the [Hydra documentation](https://hydra.cc/docs/intro/).
