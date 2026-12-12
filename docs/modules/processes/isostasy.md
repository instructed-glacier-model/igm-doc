# Module `isostasy`

Ice and sediment loads push the lithosphere down. Over short timescales the solid Earth deforms elastically; over long timescales it flows like a fluid, so the bed sinks under a growing ice sheet, by up to about a third of the ice thickness, and rebounds for thousands of years after the ice retreats. This matters for the grounding-line stability of marine ice sheets and for simulations across glacial cycles, when ice sheets and glaciers are thick. The module adds the bed displacement to the bed topography `topg` and moves `usurf` with it; the load is the ice thickness `thk`.

Two existing algorithms are provided, with the names FastIsostasy gave them. The module implements them with TensorFlow on the GPU for IGM; it does not extend them.

- **ELVA** (elastic lithosphere, viscous asthenosphere): the Earth model of [@Lingle1985], solved by Fourier collocation by [@Bueler2007]. Implicit and fast, but assumes a uniform lithosphere thickness and mantle viscosity.
- **LV-ELVA**: the extension of ELVA to a laterally variable lithosphere thickness and mantle viscosity, with a correction for the distortion of the map projection, and its GPU port, by FastIsostasy [@SwierczekJereczek2024]. Explicit and slower.

Unlike FastIsostasy, IGM provides no regional sea-level model: the sea surface, the ocean load and their coupling to the ice sheet are not computed, and the only load is the ice.

## Maxwell Earth

The lithosphere and the mantle are modelled as a Maxwell body: an instantaneous elastic strain followed by viscous flow. The lithosphere is a thin elastic plate of thickness $T$, Young's modulus $E$ and Poisson ratio $\nu$, with flexural rigidity

$$D = \frac{E T^3}{12 (1 - \nu^2)}.$$

The mantle is a viscous half-space of viscosity $\eta$ and density $\rho_m$. Both responses are linear in the load, so each can be solved for separately and the two solutions added [@Bueler2007]: the bed displacement is the sum of the elastic solution $u_e$ and the viscous solution $u_v$,

$$u_\mathrm{bed} = u_e + u_v,$$

kept as the state variables `elastic_displacement`, `viscous_displacement` and `bed_displacement`.

**Elastic solution.** As in [@Lingle1985], the instantaneous response of the whole Earth to the ice load is the convolution of the load with the Green's function $\Gamma_e$ of [@Farrell1972],

$$u_e(\mathbf{x}) = \iint \Gamma_e\big(|\mathbf{x} - \mathbf{x}'|\big)\, \rho_i H(\mathbf{x}')\, d\mathbf{x}',$$

with $\rho_i$ the ice density and $H$ the ice thickness.

**Viscous solution.** The viscous displacement obeys the plate-over-half-space equation of [@Bueler2007] (their eq. 2), written here with a flexural rigidity $D(x, y)$ and a mantle viscosity $\eta(x, y)$ that may vary in space,

$$2 \eta(x, y) \, |\nabla| \, \frac{\partial u_v}{\partial t} = \sigma_{zz} - \rho_m g u_v - \nabla^2 \big( D(x, y)\, \nabla^2 u_v \big),$$

where $\sigma_{zz} = -\rho_i g H$ is the ice load, $\rho_m g u_v$ the hydrostatic restoring force of the displaced mantle, the last term the flexural resistance of the plate, and $|\nabla|$ the operator whose Fourier symbol is the wavenumber $\kappa = |\mathbf{k}|$. ELVA assumes $D$ and $\eta$ to be uniform, $D(x, y) = D$ and $\eta(x, y) = \eta$, so that the flexural term reduces to $D \nabla^4 u_v$. LV-ELVA keeps them as fields, with the full moment form of the flexural term for a plate of variable rigidity and a lithosphere density $\rho_l$ that counts the elastically displaced lithosphere as displaced mantle (eqs. 8 to 12 of [@SwierczekJereczek2024]).

## Implementation

**Viscous solution.** Both methods solve the viscous equation by Fourier collocation: the displacement is smooth, so a spectral method converges fast. The Fourier transform turns the high-order spatial derivatives into multiplications by powers of the wavenumber, $\nabla^2 \to -\kappa^2$ and $|\nabla| \to \kappa$, and the step reduces to element-wise operations and FFTs that run on the GPU. The transform is periodic, so the grid is padded to twice the domain and to the next power of two, enough for the displacement to vanish before the boundary. The zero wavenumber, the mean displacement, is not set by the equation (a uniform load sinks into the half-space without resistance), so it is dropped from the transform and the far-field condition $u_v \to 0$ is imposed by subtracting the mean displacement of the four corners before each step, the corner condition of [@Bueler2007] and eq. 15 of [@SwierczekJereczek2024].

*ELVA.* With $D$ and $\eta$ uniform, every Fourier mode $\hat u_v$ evolves on its own. Writing $\beta = \rho_m g + D \kappa^4$,

$$2 \eta \kappa \, \frac{\partial \hat u_v}{\partial t} = \hat \sigma_{zz} - \beta \hat u_v,$$

which is advanced implicitly with the trapezoidal rule (eq. 11 of [@Bueler2007]),

$$\hat u_v^{\,n+1} = \frac{(2 \eta \kappa - \tfrac{\Delta t}{2} \beta)\, \hat u_v^{\,n} + \Delta t\, \hat \sigma_{zz}}{2 \eta \kappa + \tfrac{\Delta t}{2} \beta}.$$

The scheme is unconditionally stable, so ELVA takes one step per call of the module, every `frequency` years, at the cost of two FFTs. If the state carries lithosphere thickness or viscosity fields, ELVA uses their means.

*LV-ELVA.* With $D(x, y)$ and $\eta(x, y)$ varying, the products of fields and derivatives are not single Fourier multipliers, so the equation cannot be inverted mode by mode and the time stepping is explicit. The right-hand side is evaluated in physical space, the flexural moments by second-order finite differences, and divided by the local $2 \eta$; only the inverse of $|\nabla|$ is applied in Fourier space (eq. 14 of [@SwierczekJereczek2024]),

$$\frac{\partial u_v}{\partial t} = \mathcal{F}^{-1}\left[ \frac{1}{\kappa}\, \mathcal{F}\Big( \frac{\sigma_{zz} - g(\rho_l u_e + \rho_m u_v) + \nabla \cdot \nabla \cdot \mathbf{M}}{2 \eta} \Big) \right],$$

advanced by forward Euler or classical Runge-Kutta 4 (`time_stepping`). Being explicit, the scheme is stable only below a time step that shrinks with the mantle viscosity and the cell size, so `frequency` must be set accordingly. The fields are read from the state variables `lithosphere_thickness` (m) and `viscosity` (Pa s) when present, for instance loaded from the input NetCDF; otherwise the values of the parameter file are used.

**Projection.** ELVA assumes a flat domain. LV-ELVA and the elastic solution can correct the distortion of the map projection as FastIsostasy does, which matters for continent-size ice sheets. With `projection.correct_distortion`, the factor $K(x, y)$, the true length of a cell side over its projected length, divides the finite differences, $\partial^2 / \partial x^2 \to \partial^2 / K^2 \partial x^2$, multiplies the right-hand side of the explicit step before the inverse of $|\nabla|$ (eqs. 2 and 14 of [@SwierczekJereczek2024]), and scales the ice mass of each cell by $K^2$ in the elastic convolution (their eq. 7). $K$ is read from the input field `distortion_factor` when provided; otherwise it is computed for a polar stereographic projection of `x` and `y` with the latitude of true scale $\varphi_\mathrm{ts}$ (`projection.true_scale_latitude`, whose sign selects the pole),

$$K = \frac{1 + \sin \varphi}{1 + \sin \varphi_\mathrm{ts}},$$

with $\varphi$ the latitude of the node, 1 at the latitude of true scale and larger towards the pole.

**Mantle structure.** [@Bueler2007] assume a two-layer Earth: the elastic plate over a single viscous half-space. FastIsostasy uses the derivation of [@Cathles1975], which relates a viscous channel over a half-space to a single effective half-space with a wavenumber-dependent viscosity, and applies it recursively from the bottom up so that any number of channels can be lumped (eqs. 4 and 5 of [@SwierczekJereczek2024]). The channels are given by `mantle.channel_boundaries` and `channel_viscosities`, top down, and the lumping factor is computed once at initialisation. `half_space.effective_viscosity_scaling` applies FastIsostasy's compressibility and calibration correction to the viscosity (their Appendix C), needed to reproduce their test cases but not the analytical solution.

**Elastic solution.** $\Gamma_e$ is integrated over each grid cell by Gauss-Legendre quadrature (`elastic.quadrature_points` per cell side, the $1/r$ singularity of the centre cell in closed form) into a kernel, and the convolution is evaluated by FFT.

The module is validated against the analytical disc solution of [@Bueler2007] (both methods within 2.5 % at 1 kyr and under 1 % afterwards), against direct integration of the Green's function for the elastic part, against a manufactured solution with laterally variable fields, and against the laterally variable test cases of [@SwierczekJereczek2024]. The tests are in IGM's `tests/test_isostasy` folder and generate their own inputs.

## Parameters

The complete default configuration file can be found here: [isostasy.yaml](https://github.com/instructed-glacier-model/igm/blob/main/igm/conf/processes/isostasy.yaml). `method` selects the algorithm, and each algorithm reads its own block of parameters, whose defaults are those of its paper (Bueler's constants for `ELVA`, Table 3 of FastIsostasy for `LV-ELVA`):

=== "ELVA"

    ```yaml
    processes:
      isostasy:
        method: ELVA
        frequency: 100                     # years between two steps, one implicit step each
        ELVA:
          flexural_rigidity:
            lithosphere_thickness: 88e3    # m
          half_space:
            viscosity: 1e21                # Pa s
    ```

=== "LV-ELVA"

    ```yaml
    processes:
      isostasy:
        method: LV-ELVA
        frequency: 10                      # years between two steps, limited by the explicit scheme
        LV-ELVA:
          time_stepping: rk4               # euler or rk4
          mantle:
            channel_boundaries: [400e3]    # m, FastIsostasy's default channel
            channel_viscosities: [1e19]    # Pa s
    ```

    The fields `lithosphere_thickness` and `viscosity` in the input NetCDF replace the parameter file's values.

{% set config = load_yaml('../igm/conf/processes/isostasy.yaml') %}
{% set help = load_yaml('../igm/conf_help/processes/isostasy.yaml') %}
{% set header = load_yaml('../igm/conf_help/header.yaml') %}
{% set module_key = config.keys() | list | first %}
{% set module = config[module_key] %}
{% set module_help = help %}

{% include "includes/_config_table_tree.j2" %}

{{ render_contributors("isostasy") }}
