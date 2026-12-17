# Installation

IGM requires **Python 3.10–3.12**. GPU acceleration requires an NVIDIA card; CPU-only runs are slower but fully supported.

!!! note "Upgrading from an earlier version?"
    See the migration guides: [v2 → v3](../about/transition-IGM-2-to-3.md), [v3.1 → v3.2](../about/transition-IGM-3.1-to-3.2.md) and [v3.3.0 → v3.3.1](../about/transition-IGM-3.3.0-to-3.3.1.md). The documentation of IGM v2 is in the [former wiki](https://github.com/instructed-glacier-model/igm/wiki).

---

## Prerequisites

Select your operating system:

=== "Linux"
    Check that your NVIDIA driver is installed and up to date (skip this on a machine without NVIDIA GPU):

    ```bash
    nvidia-smi
    ```

    If the command is not found or the driver is outdated, see [NVIDIA drivers](other/nvidia_drivers.md).

=== "macOS (Apple Silicon)"
    - **CPU:** works out of the box, with no driver or source changes.
    - **M-series GPU (Metal):** supported, but requires installing from source (see Install below). Only tested on M4.

=== "Windows"
    TensorFlow does not support GPU execution natively on Windows, and `oggm_shop` does not work on Windows. Install **WSL2 (Ubuntu)** first: it provides a Linux terminal and inherits the NVIDIA drivers of the host. In PowerShell (as Administrator):

    ```bash
    wsl --install Ubuntu-22.04
    ```

    Then follow the **Linux** instructions inside WSL; [WSL2 setup](other/wsl_windows.md) gives a detailed walkthrough.

---

## Virtual environment

=== "conda (recommended)"
    ```bash
    conda create -n igm python=3.11
    conda activate igm
    ```

=== "venv"
    ```bash
    python3.11 -m venv igm
    source igm/bin/activate
    ```

[Virtual environments](other/virtual_environment.md) gives more details.

---

## Install

!!! info "Disk space"
    A fresh install takes about **5.5 GB**, mostly TensorFlow and its bundled CUDA libraries. Plan for ~10 GB free during installation (pip cache, reclaimable with `pip cache purge`).

=== "Standard (pip)"
    ```bash
    pip install igm-model
    ```

    To pin a specific release for reproducibility:

    ```bash
    pip install "igm-model==3.3.1"
    ```

    The releases are listed on [PyPI](https://pypi.org/project/igm-model/#history); the version selector at the top of this page shows the documentation of each.

=== "From source"
    To modify IGM or to use the development version:

    ```bash
    git clone https://github.com/instructed-glacier-model/igm.git
    cd igm
    git checkout dev    # development version; skip to stay on the latest release
    pip install -e .
    ```

    The `main` branch holds the latest release and its fixes, the `dev` branch the version in development. The `-e` flag installs IGM in editable mode: changes to the source take effect without reinstalling.

    !!! warning
        The `dev` branch may be unstable between releases. For production use, prefer `pip install igm-model`.

=== "macOS (Apple Silicon, M-series GPU)"
    Clone the repository and make two manual edits before installing.

    ```bash
    git clone https://github.com/instructed-glacier-model/igm.git
    cd igm
    ```

    **1. Edit `setup.py`**: replace the TensorFlow line:

    ```python
    # Remove:
    "tensorflow[and-cuda]==2.17.0",

    # Add:
    "tensorflow==2.17.0",
    "tensorflow-metal",
    ```

    **2. Disable JIT compilation**, which `tensorflow-metal` does not support: replace `jit_compile=True` by `jit_compile=False` and `set_jit(True)` by `set_jit(False)` throughout the source:

    ```bash
    grep -rl "jit_compile=True" . | xargs sed -i '' 's/jit_compile=True/jit_compile=False/g'
    grep -rl "set_jit(True)" . | xargs sed -i '' 's/set_jit(True)/set_jit(False)/g'
    ```

    **3. Install:**

    ```bash
    pip install -e .
    ```

    !!! note
        This procedure has been tested on M4 only. We plan to streamline the macOS installation in a future release.

---

## Verify

```bash
igm_run --help
```

A successful installation prints the modules of IGM and its default parameters. With an NVIDIA GPU, check that TensorFlow sees it (otherwise IGM runs on the CPU):

```bash
python -c "import tensorflow as tf; print(tf.config.list_physical_devices('GPU'))"
```

An empty list `[]` means that no GPU was found (see [NVIDIA drivers](other/nvidia_drivers.md)).

During a run, `core.hardware.gpu_info=true` (on the command line) prints the GPU IGM uses, and `nvidia-smi` lists the `igm_run` process on it.

You are ready to [run your first simulation](../getting_started.md#your-first-run).
