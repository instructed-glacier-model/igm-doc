# Configuring IGM

Each IGM run is described by an experiment file, `experiment/<name>.yaml`, which selects the modules and changes the parameters you need. Hydra merges it with IGM's default parameters and the command-line overrides into a single configuration.

## Configuring IGM through the experiment file

Here is a simplified version of the first step of the Aletsch [example](https://github.com/instructed-glacier-model/igm-examples/tree/main/aletsch) (`experiment/params_A_step1.yaml`), saved as `experiment/params.yaml`. It leaves out the `common: iceflow_offline` line and the friction value, so the ice flow uses its defaults: an emulator trained during the run.

```yaml
# @package _global_

defaults:
  - override /inputs:
    - local
  - override /processes:
    - smb
    - iceflow
    - time
    - thk
  - override /outputs:
    - local
    - live_dashboard

inputs:
  local:
    filename: input.nc

processes:
  smb:
    method: simple
    simple:
      array:
        - ["time", "gradabl", "gradacc", "ela", "accmax"]
        - [1900, 0.009, 0.005, 2800, 2.0]
        - [2000, 0.009, 0.005, 2900, 2.0]
        - [2100, 0.009, 0.005, 3300, 2.0]
  time:
    start: 1900.0
    end: 2000.0
    save: 10.0
```

Run it from the folder that contains `experiment/`:

```bash
igm_run +experiment=params
```

The file has two parts:

- The `defaults` list selects the modules, in four groups: `inputs`, `processes`, `assimilations` and `outputs`; a group you do not list is empty (e.g. no `outputs` means nothing is saved). Each selected module comes with its default parameters, listed on its page in the [Modules](../modules/introduction.md) section. The processes run in the order of the list.
- The rest of the file changes parameters, under the same structure as the final configuration: `core`, `inputs`, `processes`, `assimilations` and `outputs`, then the module name. Here, the run covers 1900 to 2000 (`processes.time.start` and `processes.time.end`) and saves results every 10 years; all other parameters keep their defaults.

!!! warning "Align with the global level"
    Start every experiment file with `# @package _global_`. Without it, Hydra places the file's content under an `experiment` key instead of the top level, and stops with an error such as `Could not override 'inputs@experiment.inputs'`.

A misspelled parameter name in the experiment file stops the run, with a suggestion of the closest existing names (this check is controlled by `core.check_compat_params`).

??? note "Sharing settings between experiments"
    The examples keep settings shared by several experiments, such as the ice-flow settings, in `experiment/common/`. A file there (starting with `# @package _global_`) is pulled into an experiment by the first entry of its `defaults` list, e.g. `- common: iceflow_offline` for `experiment/common/iceflow_offline.yaml`. The experiment's own parameters still override it.

### Checking the final configuration

To print the configuration of a run without running it:

```bash
igm_run +experiment=params --cfg job
```

`--package` prints a single part of it, e.g. `--package processes.time`; `--resolve` resolves *interpolated* values (like `cwd: ${get_cwd:0}`):

```bash
igm_run +experiment=params --cfg job --resolve
```

`igm_run +experiment=params --help` prints the same configuration, after the list of available modules (see [Help](help.md)).

## Configuring IGM through the command line

Parameters given on the command line override those of the experiment file, which stays unchanged. For instance, to start the run in 1990:

```bash
igm_run +experiment=params processes.time.start=1990
```

or to change the start and the end date at once:

```bash
igm_run +experiment=params processes.time.start=1990 processes.time.end=2050
```

A misspelled parameter name on the command line also stops the run, with the message `Could not override 'processes.time.ennd'`. A list element can be changed with its index, starting from 0: `processes.smb.simple.array.1.3=2500` sets the ELA of 1900 in the file above.
