# Working directory

Run `igm_run` from the folder that contains `experiment/`: IGM reads from it the experiment files, the input data (in `data/`, see `core.folder_data`) and your own modules (in `user/`).

Each run then works in its own output folder, so results are never overwritten; IGM's root configuration (`igm/conf/config.yaml`) sets

```yaml title="igm/conf/config.yaml (excerpt)"
hydra:
  job:
    chdir: True
```

so you do **not** need to add this to your `params.yaml`. By default, the output folder is named after the date and time of the run:

```bash
outputs/
└── 2026-12-15/
    └── 16-28-08/
        ├── .hydra/
        │   ├── config.yaml      # full configuration of the run
        │   ├── hydra.yaml
        │   └── overrides.yaml   # command-line overrides
        ├── version.txt          # IGM version used
        ├── output.nc            # files of the output modules (here: local)
        └── output_ts.nc
```

With `core.logging: True`, the folder also contains the IGM log (`igm.log`) and a copy of the terminal output (`terminal.log`). A multirun (`-m`, see [Parameter sweeps](distributed_computing.md)) writes to `multirun/<date>/<time>/<run number>/` instead.

To choose the output folder, set `hydra.run.dir` (or `hydra.sweep.dir` for a multirun):

```bash
igm_run +experiment=params hydra.run.dir=outputs/test
```

For more options, see the [Hydra documentation](https://hydra.cc/docs/configure_hydra/workdir/).
