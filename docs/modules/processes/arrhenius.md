# Module `arrhenius`

!!! info "Brief summary"

    The `arrhenius` module computes the vertically averaged Arrhenius factor `arrhenius` (MPa⁻ⁿ yr⁻¹) of the [`iceflow`](iceflow/index.md) module from the temperature and the water content of the ice given by the [`enthalpy`](enthalpy.md) module, so that warm ice is softer in the next ice-flow solve. It works only with `enthalpy`, right after it in the process list: `[climate, subglacial_hydrology, iceflow, time, thk, enthalpy, arrhenius]`.

{{ render_module_io("arrhenius") }}

## Usage

The process list of the [`enthalpy` usage](enthalpy.md#usage), where the settings of the other modules are explained:

```yaml
# @package _global_

defaults:
  - override /processes:
    - climate
    - subglacial_hydrology    # mode: till_storage, needed by the enthalpy
    - iceflow
    - time
    - thk
    - enthalpy
    - arrhenius               # right after enthalpy

processes:
  subglacial_hydrology:
    mode: till_storage
```

To check it, list `arrhenius` in `outputs.local.vars_to_save` of the [`local`](../outputs/local.md) output: the factor is larger where the ice is temperate, and smaller where it is cold.

The ice flow reads the factor through `arrhenius` in `processes.iceflow.inputs` (in the default list). At initialization, the module computes `arrhenius` from the enthalpy `E` if it exists; otherwise it keeps the field already there (from the inputs, or the uniform value set by `iceflow`).

## Physical model

The 3D rate factor follows a two-regime Arrhenius law (cold and warm ice), enhanced by the water content:

$$A(\mathbf{x}, z) = E\,\left(1 + c_\omega \min(\omega, \omega_{\max})\right) A_r \exp\!\left(\frac{-Q_r}{R\, T_{\rm pa}}\right),$$

where $E$ is the enhancement factor `iceflow.physics.viscosity.enhancement_factor`, $T_{\rm pa}$ the pressure-adjusted temperature, $\omega$ the water content, $c_\omega$ `omega_coef` and $\omega_{\max}$ `omega_max`; the pre-exponential factor and the activation energy switch at the threshold temperature `T_threshold`:

$$(A_r,\ Q_r) = \begin{cases} (A_{\rm cold},\ Q_{\rm cold}) & T_{\rm pa} < T_{\rm threshold} \\ (A_{\rm warm},\ Q_{\rm warm}) & T_{\rm pa} \ge T_{\rm threshold} \end{cases}$$

Because the viscosity, not the rate factor, should be averaged over the ice column, the module averages $B = A^{-1/n}$, with the exponent $n$ `iceflow.physics.viscosity.exponent`, and converts back:

$$A_{\rm avg} = \left(\sum_k B_k \, w_k\right)^{-n},$$

where $w_k$ are the trapezoidal quadrature weights of the levels of the enthalpy.

## Parameters

{% set module_path = 'processes/arrhenius' %}
{% include "includes/parameters.j2" %}

{{ render_contributors("arrhenius") }}
