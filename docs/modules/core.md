# Core parameters

These parameters control IGM's workflow, hardware configuration, and logging. They are set under the `core` key and apply globally to every run. The most used ones are:

- `core.hardware.visible_gpus`: the GPU to run on (IGM uses a single GPU);
- `core.folder_data`: the folder, next to `experiment/`, from which input data are read;
- `core.logging`: writes the IGM log (`igm.log`) and a copy of the terminal output (`terminal.log`) to the run folder.

## Parameters

{% set module_path = 'core' %}
{% include "includes/parameters.j2" %}
