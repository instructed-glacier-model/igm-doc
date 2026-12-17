# Parameter sweeps

With its `--multirun` flag (or `-m`), Hydra launches a series of runs from a single experiment file, over several values of one or more parameters.

## Using multirun

To run the `params.yaml` of [Basics](basics.md) twice, from 1990 and from 1950, give both values separated by a comma:

```bash
igm_run +experiment=params processes.time.start=1990,1950 --multirun
```

!!! warning
    Watch out for spaces: write `1990,1950`, not `1990, 1950`.

The default `basic` launcher runs the two jobs *sequentially*:

```bash hl_lines="1"
[2025-04-08 11:34:59,755][HYDRA] Launching 2 jobs locally
[2025-04-08 11:34:59,755][HYDRA] 	#0 : +experiment=params processes.time.start=1990
...
```

Each job writes its results to its own folder, `multirun/<date>/<time>/<job number>/`.

The jobs are independent, so the `joblib` launcher can run them at the same time:

!!! note
    The `joblib` launcher is a Hydra plugin that is **not** an IGM dependency: install it beforehand with `pip install hydra-joblib-launcher --upgrade`.

```bash
igm_run +experiment=params processes.time.start=1990,1950 hydra/launcher=joblib --multirun
```

which launches both jobs in parallel:

```bash
[2025-04-08 11:43:51,156][HYDRA] Joblib.Parallel(n_jobs=-1,backend=loky,prefer=processes,require=None,verbose=0,timeout=None,pre_dispatch=2*n_jobs,batch_size=auto,temp_folder=None,max_nbytes=None,mmap_mode=r) is launching 2 jobs
[2025-04-08 11:43:51,156][HYDRA] Launching jobs, sweep output dir : multirun/2025-04-08/11-43-50
[2025-04-08 11:43:51,156][HYDRA] 	#0 : +experiment=params processes.time.start=1990
[2025-04-08 11:43:51,156][HYDRA] 	#1 : +experiment=params processes.time.start=1950
```

The launcher's settings, such as the number of parallel jobs, are listed on Hydra's [joblib launcher page](https://hydra.cc/docs/plugins/joblib_launcher/). Parallel jobs on a single GPU share its memory; see [below](#running-on-several-gpus) to spread them over several GPUs.

## Grid searches

With several swept parameters, Hydra runs all combinations. For instance, 2 start dates and 2 end dates give 4 runs:

```bash
igm_run +experiment=params processes.time.start=1990,1950 processes.time.end=2000,2050 hydra/launcher=joblib --multirun
```

Hydra lists the four jobs:

```bash
[2025-04-08 12:04:41,425][HYDRA] Joblib.Parallel(n_jobs=-1,backend=loky,prefer=processes,require=None,verbose=0,timeout=None,pre_dispatch=2*n_jobs,batch_size=auto,temp_folder=None,max_nbytes=None,mmap_mode=r) is launching 4 jobs
[2025-04-08 12:04:41,425][HYDRA] Launching jobs, sweep output dir : multirun/2025-04-08/12-04-40
[2025-04-08 12:04:41,425][HYDRA] 	#0 : +experiment=params processes.time.start=1990 processes.time.end=2000
[2025-04-08 12:04:41,425][HYDRA] 	#1 : +experiment=params processes.time.start=1990 processes.time.end=2050
[2025-04-08 12:04:41,425][HYDRA] 	#2 : +experiment=params processes.time.start=1950 processes.time.end=2000
[2025-04-08 12:04:41,425][HYDRA] 	#3 : +experiment=params processes.time.start=1950 processes.time.end=2050
```

To search the parameters that best fit observations, rather than a fixed grid, use the built-in [Optuna sweeper](optuna_cluster.md).

## Running on several GPUs

IGM runs on a single GPU, set by `core.hardware.visible_gpus` (default `[0]`, the first GPU). To run two experiments at the same time on two GPUs, select a different GPU in each experiment file

```yaml title="experiment/experiment_1.yaml"
core:
  hardware:
    visible_gpus: [0]
...
```

```yaml title="experiment/experiment_2.yaml"
core:
  hardware:
    visible_gpus: [1]
...
```

and launch both with the `joblib` launcher:

```bash
igm_run +experiment=experiment_1,experiment_2 hydra/launcher=joblib --multirun
```

Hydra also has launchers for [SLURM](https://hydra.cc/docs/plugins/submitit_launcher/) clusters and for [Ray](https://hydra.cc/docs/plugins/ray_launcher/).
