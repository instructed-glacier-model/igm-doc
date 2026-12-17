# Frequently asked questions

??? question "TensorFlow prints a lot of messages at startup. How do I suppress them?"
    Prefix any `igm_run` command with `TF_CPP_MIN_LOG_LEVEL=3`:

    ```bash
    TF_CPP_MIN_LOG_LEVEL=3 igm_run +experiment=my_params
    ```

    or, for the whole terminal session:

    ```bash
    export TF_CPP_MIN_LOG_LEVEL=3
    ```

??? question "Ice is stuck on the border of the domain. What can I do?"
    By default, ice can leave the domain: the four sides of the thickness transport are open (`processes.thk.boundary.{left,right,top,bottom}: zero`). If ice still piles up along a border, check these sides in your configuration (`symmetric` closes a side) and the ice-flow boundary conditions (`processes.iceflow.bcs`); see the [`thk`](../modules/processes/thk.md#domain-and-boundaries) and [`iceflow`](../modules/processes/iceflow/guide.md#boundary-conditions) modules. The simplest fix is often a larger domain, so that the glacier does not reach its edge.

??? question "I see numerical artifacts (waves, oscillations) in the ice thickness. What can I do?"
    Lower the CFL number of the `time` module, `processes.time.cfl` (default 0.3):

    ```yaml
    processes:
      time:
        cfl: 0.15
    ```

    [Numerical tips](numerical_tips.md) explains the CFL condition.

??? question "How do I model another glacier?"
    For any glacier of the Randolph Glacier Inventory, set its RGI ID in the [`oggm_shop`](../modules/inputs/oggm_shop.md) input module, which downloads the topography, the ice thickness, the observed velocities and the climate of OGGM; the tutorial [Any glacier with OGGM](../tutorials/own_glacier.md) runs it from the `quick-demo` example. For your own data, write them to a NetCDF file and load it with the [`local`](../modules/inputs/local.md) input module.

??? question "Which ice-flow setup should I use?"
    The [`iceflow`](../modules/processes/iceflow/index.md#choosing-a-setup) page compares the three: a network trained during the run (the default, for any glacier or ice sheet), a pretrained emulator (the fastest, for mountain glaciers within its validity envelope) and the classical solver (the reference, for checks and small or short runs).

??? question "How do I continue a run from its output?"
    Load its `output.nc` with the [`local`](../modules/inputs/local.md#restarting-a-run) input module and set `processes.time.start` to one of its saved times. To continue from the same ice-flow and thermal state, save the fields the processes need (e.g. `U`, `V`, `tau_ref`, `arrhenius`, `E`) in the first run.

??? question "How do I choose the `smb` method (`simple`, `oggm`, or `accpdd`)?"

    Set `processes.smb.method`:

    | Method | Best for |
    |---|---|
    | `simple` | Quick tests, conceptual experiments, idealized setups |
    | `oggm` | Real glaciers where OGGM data is available; calibrated against geodetic mass balance |
    | `accpdd` | Studies where explicit snowpack or melt-factor sensitivity matters |

    For real glaciers, start with `method: oggm`: it is calibrated and needs no data beyond what the `oggm_shop` input module downloads, with the `climate` module (`method: oggm`) providing the climate. See the [`smb`](../modules/processes/smb.md) and [`climate`](../modules/processes/climate.md) modules.

??? question "How do I create or modify NetCDF input files?"
    With the command-line tools of [NCO](http://nco.sourceforge.net/):

    ```bash
    ncks -x -v thk file.nc file.nc              # remove variable 'thk'
    ncks -v usurf file.nc extracted.nc           # extract variable 'usurf'
    ncap2 -h -O -s 'thk=0*thk' file.nc file.nc  # set 'thk' to zero
    ncrename -v old_name,new_name file.nc        # rename a variable
    ```

    Python alternatives: [xarray](https://docs.xarray.dev/), [netCDF4-python](https://unidata.github.io/netcdf4-python/).

??? question "`oggm_shop` produces an error on Windows"
    OGGM is [not officially supported on Windows](https://github.com/OGGM/oggm/issues/870): use [WSL2](../installation/other/wsl_windows.md). Alternatively, changing `name == member_name` to `name.replace(os.sep, '/') == member_name` at line 2677 of `tarfile.py` has been reported to fix the issue (credit: Alexi Morin).

??? question "Should I use a GPU or a CPU?"
    IGM works well on CPUs for small to medium domains (a single alpine glacier at 100–200 m resolution). For large domains (regional to global, or very fine resolution), a GPU is strongly recommended and can be 10–100× faster ([example video](https://youtu.be/Sna673xb-PE)). IGM uses a GPU automatically when one is available, with no configuration change; to check it, see the end of the [installation](../installation/quick_start.md) page.

??? question "How do I select a specific GPU on a multi-GPU machine?"
    Set `core.hardware.visible_gpus` in your parameter file to a list with the index of the GPU:

    ```yaml
    core:
      hardware:
        visible_gpus: [1]   # use the second GPU (0-indexed)
    ```

    The default is `[0]` (first GPU); IGM supports only one visible GPU at a time.

??? question "How do I know if the iceflow emulator has converged?"
    With `processes.iceflow.display.print_cost: true`, the ice-flow energy is printed during each training: within a training, it should decrease and level off (between trainings, it follows the glacier and may increase). If it keeps oscillating or does not decrease, see the [troubleshooting](../modules/processes/iceflow/guide.md#troubleshooting) of the iceflow user guide.

??? question "Can I run multiple glaciers simultaneously?"
    Yes, with Hydra's multirun feature, which launches one simulation per input file:

    ```bash
    igm_run +experiment=params \
      inputs.local.filename=glacier_a.nc,glacier_b.nc \
      --multirun
    ```

    The simulations run one after the other; add `hydra/launcher=joblib` (plugin `hydra-joblib-launcher`) to run them in parallel. [Parameter sweeps](../hydra/distributed_computing.md) also shows how to give each simulation its own GPU.

??? question "Where can I get help or report a bug?"
    - **Discord**: the main channel for questions; ask for an invitation by email, as explained on the [Support](../about/help.md) page
    - **GitHub issues**: for bug reports, at [github.com/instructed-glacier-model/igm/issues](https://github.com/instructed-glacier-model/igm/issues)
