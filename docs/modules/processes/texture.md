# Module `texture`

!!! info "Brief summary"

    The `texture` module renders a synthetic RGB image of the land surface from the model state with a pretrained [Pix2PixHD](https://github.com/NVIDIA/pix2pixHD) image-to-image network, e.g. as synthetic remote-sensing data. At every save time of the [`time`](time.md) module, it writes `texture_<year>.png` (or a GeoTIFF with `format: tif`), one pixel per grid cell, to the run folder; it changes no state variable. It reads `topg`, `thk`, the surface velocity `uvelsurf`, `vvelsurf` of [`iceflow`](iceflow/index.md), and the mean air temperature `meantemp` and precipitation `meanprec` of [`climate`](climate.md) (methods `simple`, `oggm` or `glacialindex`), so it goes at the end of the process list: `[climate, smb, iceflow, time, thk, texture]`.

!!! warning "Trained weights"

    The module does not check that the trained weights are present: without them, it runs the untrained network and writes noise images. It always reads them from the folder given below; `model_path` is not used.

{{ render_module_io("texture") }}

## Usage

The trained weights are not installed with IGM: download the model folder from [this link](https://drive.google.com/drive/folders/1Rmw_tCVplnjGfhjnZtVDae7djOmu5ZKP?usp=sharing) and put its TensorFlow checkpoint files in `processes/texture/checkpoints/` of the `igm` package (located by `python -c "import igm; print(igm.__path__[0])"`).

```yaml
# @package _global_

defaults:
  - override /processes: [climate, smb, iceflow, time, thk, texture]

processes:
  time:
    save: 10.0                 # yr: one image every 10 years
  texture:
    format: png                # or tif
```

Each save writes `texture_<year>.png` to the run folder; an image of noise means that the weights were not found.

## Inputs of the network

The network takes eight fields: `topg`, `thk`, `uvelsurf`, `vvelsurf`, `meantemp` (°C), the precipitation `meanprec` divided by `divide_by_density` and by 12 (mm per month for `meanprec` in kg m⁻² yr⁻¹), and the fields `ndvi` and `water` when the state has them (e.g. from the input file). Without them, the NDVI is estimated from the temperature and the precipitation by a fixed linear fit, and the water mask is zero.

??? note "Image size"
    On a grid smaller than 1024 cells in both directions, the fields are padded by reflection to 1024 × 1024 pixels before they enter the network (`resolution` overrides this size), and the padding is removed from the output image.

## Parameters

{% set module_path = 'processes/texture' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("texture") }}
