# Visualizing output with igm_viz

`igm_viz` is a Plotly/Dash app that renders a run's output as an interactive 3-D animation: glacier surface and bedrock, colored by any saved variable, steppable frame by frame or played back. The examples use the output of the [Aletsch forward-modeling tutorial](aletsch.md).

---

## Setup

```bash
pip install "igm-model[viz]"   # one-off install of the dash dependency
```

Run it from the folder you ran `igm_run` in:

```bash
cd igm-examples/aletsch
igm_viz
```

It looks for NetCDF files anywhere under `outputs/` and opens the latest `output.nc` in a local web app at `http://127.0.0.1:8050`. If `outputs/` is elsewhere, point `igm_viz` at it:

```bash
igm_viz --output_folder /path/to/other_experiment/outputs
```

The file to view is then picked in the dashboard.

![igm_viz overview](../assets/igm_viz_screenshot.png)

---

## Picking a run and a property

Every NetCDF file found under `outputs/` (except the `*_ts.nc` time series) is listed in the **model run** picker at the top, to switch between runs without restarting the app. The **property** dropdown selects the variable that colors the glacier surface: thickness, velocity, SMB, basal friction (`tau_ref`), or any other 2-D+time field saved in the output.

---

## Adjusting the view

The collapsible **display settings** panel holds:

- **Vertical exaggeration** and **glacier opacity** sliders adjust the 3-D rendering.
- **Ocean plane** and **calving front** checkboxes add a sea-level plane and vertical ice walls where the glacier meets open ocean.
- **Colorbar range** clamps the colors manually instead of scaling to the data's min/max.

---

## Animating and statistics

Step through frames with the slider at the bottom of the 3-D view, or hit **play** to animate. Below it, a stats panel tracks glacier volume and area over time (or over iterations, for data-assimilation output).

---

## Data-assimilation output

`igm_viz` also reads data-assimilation outputs (`optimize.nc`, `geology-optimized.nc`), deriving bedrock elevation from `usurf - thk` when `topg` isn't saved. They appear in the **model run** picker like any other file, with no separate flag.

---

## Next steps

Run the tutorial that produced this output, [Aletsch forward modeling](aletsch.md), or recover a spatial field to visualize with the [ice-thickness inversion](aletsch_inversion.md).
