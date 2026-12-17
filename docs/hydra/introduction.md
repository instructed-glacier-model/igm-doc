# Overview

IGM has hundreds of parameters spread over many modules. [Hydra](https://hydra.cc/docs/intro/) manages them: it combines IGM's default parameters, your experiment file and the command-line overrides into a single configuration, which `igm_run` then runs. This brings:

* **Readability and reproducibility**: parameters are written in [YAML](https://yaml.org/) files, and the full configuration of every run is saved with its results.

* **Scalability**: a single command launches a series of runs over several parameter values, sequentially or in parallel, and Hydra plugins send them to clusters (see [Parameter sweeps](distributed_computing.md)).

* **Modularity**: each module has its own default parameters, and your own modules plug in the same way as the built-in ones (see [Custom configurations](custom_configurations.md)).

The following pages are a quick reference: [Basics](basics.md) (the experiment file and the command line), [Working directory](working_directory.md) (where results go), [Custom configurations](custom_configurations.md), [Parameter sweeps](distributed_computing.md) and [Help](help.md). For more, see the [Hydra documentation](https://hydra.cc/docs/intro/).
