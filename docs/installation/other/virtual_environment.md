# Virtual environments

A virtual environment isolates IGM's dependencies from the rest of your system, preventing version conflicts with other Python projects. IGM needs Python 3.10–3.12. On Windows, create the environment in the WSL terminal (see [WSL2 on Windows](wsl_windows.md)).

## conda (recommended)

Install [Miniconda](https://docs.conda.io/en/latest/miniconda.html) or [Anaconda](https://www.anaconda.com/download), then create and activate an environment:

```bash
conda create -n igm python=3.11
conda activate igm
```

## venv

Python's built-in `venv` module requires no extra installation:

```bash
python3.11 -m venv igm
```

Then activate the environment:

```bash
source igm/bin/activate
```

Once the environment is active, return to the [Installation](../quick_start.md) page to install IGM.
