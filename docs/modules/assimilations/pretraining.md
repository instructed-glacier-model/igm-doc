# Module `pretraining`

!!! info "Brief summary"

    The `pretraining` module trains an ice-flow emulator offline, on a dataset of TFRecord files that pair input fields with reference velocities, and writes it as an emulator artifact `emulator.keras` that the [`iceflow`](../processes/iceflow/index.md) module loads with `network.pretrained: true`. It goes in the `assimilations` group and runs once, at initialization, with `iceflow` alone in the process list: the `iceflow` settings define [what is trained](#what-is-trained), and `iceflow` does nothing else. It reads no glacier state, so the run needs no input module.

!!! note
    This module trains new emulators, such as the bundled DahuNet emulators [@Rosier2026]. To **use** an existing emulator, you do not need it: set `processes.iceflow.network.pretrained: true` and `network.pretrained_path` (see [the pretrained emulator](../../emulators/pretrained_emulator.md)). The previous-generation `pinnbp` emulators can still be loaded that way, but not trained or fine-tuned with this module.

## Usage

Train a DahuNet network with the discretization and inputs of the bundled emulators:

```yaml
# @package _global_

defaults:
  - override /processes: [iceflow]
  - override /assimilations: [pretraining]

processes:
  iceflow:
    numerics:
      Nz: 2
      basis_horizontal: q1
      basis_vertical: molho
    inputs: [thk, usurf, arrhenius, tau_ref, dX]   # the channels of the dataset
    network:
      architecture: dahunet

assimilations:
  pretraining:
    data_dir: /data/catalogue/tfrecords
    out_dir: /data/emulators
    experiment_name: dahunet_nz2
    make_plots: true
```

Give absolute paths: the run changes into its own output folder. Each epoch prints a line `[epoch k/N] train_total=… val_total=…`, in which the validation loss `val_total` should decrease; at the end, the path of the artifact is printed (`[export] saved emulator artifact to …`).

## What is trained

The `iceflow` settings define what is trained:

- the network: `network.architecture` and the other `network.*` settings, for a new network (`network.pretrained: false`, the default);
- its `inputs` and the numerical discretization ($N_z$, bases, precision);
- the physics of the physics loss. Fields missing from `inputs` enter it as constants: `physics.sliding.tau_ref`, `physics.viscosity.arrhenius`, and a grid spacing of 90 m.

The settings that IGM [checks when it loads an emulator](../../emulators/pretrained_emulator.md#what-you-must-not-change-and-why) are stored in the artifact: a simulation that uses it must have the same.

## Training data

The training data are **TFRecord files**, in this layout:

```
<data_dir>/
  metadata.json
  train/
    nz<Nz>/
      shard_000.tfrecord
      shard_001.tfrecord
      ...
  val/
    nz<Nz>/
      shard_000.tfrecord
      ...
```

where `<Nz>` matches `processes.iceflow.numerics.Nz`; every `*.tfrecord` file of the folder is read. The shards are GZIP-compressed, and each example holds the input fields `x` ($H \times W \times C$) and the reference velocities `y` ($N_z \times H \times W \times 2$, for $U$ and $V$). `metadata.json` gives the shape of the examples for each $N_z$ (`example_shapes_by_nz`) and, optionally, the names of the input channels (`x_channel_names`). The number and order of the input channels must match `processes.iceflow.inputs` exactly: the module checks this at startup and raises an error on a mismatch.

!!! info "Public dataset"
    A glacier catalog in the required TFRecord format will be made publicly available following the publication of the paper describing this training pipeline.

## Output

With `save_model: true` (the default), the module writes a self-contained **emulator artifact**:

```
<out_dir>/<experiment_name>/emulator.keras
```

It holds the network, its input normalization and the training settings. The `iceflow` module loads it with `network.pretrained: true` and `network.pretrained_path` set to this file or to its folder. Training **checkpoints** (the last three) are written to `<out_dir>/<experiment_name>/checkpoints/` at every epoch, with the loss history in `history.yaml`. With `make_plots: true`, a loss-curve figure (`loss_curve.png`) and a speed comparison per epoch (`speed_compare_epoch<epoch>.png`) are written to `<out_dir>/<experiment_name>/figures/`.

The mean validation loss of the last five epochs is the score of the run, written to `_igm_score.json` in the run folder.

## Training runs

- **Resuming.** Run the same experiment again with `resume: true`: the training continues from the last checkpoint up to `epochs`, which you can raise to train longer; keep the other settings. Without `resume`, a folder that already holds checkpoints is refused: use a new `experiment_name`.
- **Hyperparameter searches.** With `save_model: false`, no checkpoint or artifact is written, but the score is: use it to compare many short trials.
- **GPU memory.** If a batch of `batch_size` examples does not fit in GPU memory, lower `micro_batch_size`: the gradients of `batch_size / micro_batch_size` micro-batches are accumulated before each update, so the training is unchanged and only the peak memory drops. `batch_size` must be a multiple of `micro_batch_size`.

## Losses

The emulator maps the input fields (e.g. ice thickness, surface elevation, basal friction `tau_ref`) to the horizontal velocities $U$ and $V$; training minimizes the sum of two losses:

- the **data loss** penalizes the difference between the predicted velocities and the reference velocities of a physics-based solver, with a mean-squared error or a Huber loss (`loss_type`, `huber_delta`); Huber is recommended for glacier datasets, which may contain large velocity outliers near the margins;
- the **physics loss** is the ice-flow energy of the predicted velocities, which the exact solution minimizes; it acts as a regularizer and can improve the generalization to conditions absent from the training data.

The weight $\lambda$ of the physics loss adapts during training: after a **warm-up** of `warmup_steps` updates on the data loss alone, the trainer compares the gradient magnitudes of both losses every `lambda_update_every` updates and adjusts $\lambda$ so that neither term dominates. An exponential moving average (`lambda_ema`), a clamp of each change (`lambda_max_change`) and bounds (`lambda_min`, `lambda_max`) prevent large oscillations.

## Parameters

{% set module_path = 'assimilations/pretraining' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("pretraining") }}
