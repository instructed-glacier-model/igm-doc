# Module `iceflow`: model and numerics

The equations of the module and the algorithms that solve them. The [user guide](guide.md) explains how to use them in a simulation, and every parameter is listed in [parameters](parameters.md).

## Energy functional

For glaciers and ice sheets with a shallow geometry (horizontal extent ≫ thickness) and cryostatic vertical stresses, the three-dimensional Stokes equations reduce to the **Blatter–Pattyn higher-order model** [@Herterich1987; @Blatter1995; @Pattyn2003], a system of coupled, nonlinear, elliptic equations for the horizontal velocity $\mathbf{u}=(u,v)$. Rather than solving them directly, IGM uses the equivalent **energy minimization** [@Jouvet2011; @Jouvet2016], which any optimizer can handle, classical or neural-network based [@Jouvet2023b]. The velocity minimizes

$$
\mathcal{J}(\mathbf{u}) = {\int_{\Omega} \frac{2\,A^{-1/n}}{1+1/n} \vert \mathbf{D}(\mathbf{u}) \vert^{1+1/n}\,\mathrm{d}\Omega} + {\int_{\Gamma_\mathrm{b}} \frac{c \vert\mathbf{u}_\mathrm{b}\vert^{1+1/m}}{1+1/m}\,\mathrm{d}\Gamma} + {\int_{\Omega} \rho_\mathrm{i} g \,\nabla s \cdot \mathbf{u}\,\mathrm{d}\Omega} - {\int_{\Gamma_\mathrm{cf}} \left[\rho_\mathrm{i} g (s-z) - p_\mathrm{w}\right] \mathbf{u}\cdot\mathbf{n}\,\mathrm{d}\Gamma},
$$

where $\Omega$ is the ice domain, $\Gamma_\mathrm{b}$ its base, $\Gamma_\mathrm{cf}$ the calving front (absent for land-terminating glaciers) and $s$ the surface elevation. The four terms are:

- the viscous dissipation, with the Arrhenius factor $A$, the exponent $n$ of Glen's law and the effective strain rate of the Blatter–Pattyn model, $\vert \mathbf{D}(\mathbf{u}) \vert^2 = \dot\varepsilon_{xx}^2 + \dot\varepsilon_{yy}^2 + \dot\varepsilon_{xx}\dot\varepsilon_{yy} + \dot\varepsilon_{xy}^2 + \dot\varepsilon_{xz}^2 + \dot\varepsilon_{yz}^2$, where $\dot\varepsilon_{xz} = \tfrac{1}{2}\partial u/\partial z$ and $\dot\varepsilon_{yz} = \tfrac{1}{2}\partial v/\partial z$ (incompressibility sets $\dot\varepsilon_{zz} = -\dot\varepsilon_{xx} - \dot\varepsilon_{yy}$). $A$ varies only horizontally: the ice flow uses one value per column, which the [`arrhenius`](../arrhenius.md) module averages over the column when the temperature varies with depth;
- the basal friction, written here for the Weertman law with $c = \tau_\mathrm{ref}\,u_\mathrm{ref}^{-1/m}$ (the other laws of the [user guide](guide.md#physics) change this term);
- the work of gravity, the driving force, with the ice density $\rho_\mathrm{i}$ and the gravitational acceleration $g$;
- the work of the water pressure $p_\mathrm{w} = \rho_\mathrm{w} g \max(z_\mathrm{w} - z, 0)$ on the calving front of marine and lake-terminating glaciers (component `floating`), with $z_\mathrm{w}$ the water level, $\rho_\mathrm{w}$ the water density (`physics.water_density`) and $\mathbf{n}$ the outward normal to the front. The front is found from the geometry: an ice-covered cell next to an ice-free cell whose lower surface lies below the water level.

The minimizer depends on the state of the glacier through the friction $c$, the Arrhenius factor $A$, the ice thickness $h$ and the surface elevation $s$:

$$
\mathbf{u} = \arg\min_{\mathbf{v}} \mathcal{J}(\mathbf{v}; c, A, h, s).
$$

## Discretization

The horizontal domain is a **uniform rectangular grid** of $N_x \times N_y$ cells of size $H =\Delta x = \Delta y$. The fields $c_H$, $A_H$, $h_H$ and $s_H$ are defined at the cell corners and stored as 2D arrays $\mathbf{c}_H, \mathbf{A}_H, \mathbf{h}_H, \mathbf{s}_H \in \mathbb{R}^{N_y \times N_x}$. The velocity is defined at the same nodes; this structure maps directly onto GPU arrays.

In the vertical, a **terrain-following coordinate** $\zeta = (z - b_H)/h_H \in [0,1]$ maps every column to the unit interval ($\zeta=0$ at the bed, $\zeta=1$ at the surface), and the velocity is expanded on $N_z$ vertical basis functions $\phi_k$:

$$
u(x_i,y_j,z) = \sum_{k=1}^{N_z} (\mathbf{u}_H)_{k,j,i} \, \phi_k(\zeta(z)), \quad v(x_i,y_j,z) = \sum_{k=1}^{N_z} (\mathbf{v}_H)_{k,j,i} \, \phi_k(\zeta(z)).
$$

The coefficients $\mathbf{u}_H, \mathbf{v}_H \in \mathbb{R}^{N_z \times N_y \times N_x}$ are the unknowns of the optimization.

| `basis_vertical` | $N_z$ | Description |
|-------|-------|-------------|
| `ssa` | $1$ | Shallow-shelf profile (depth-averaged velocity) |
| `molho` | $2$ | Shallow-ice profile [@DiasdosSantos2022] |
| `lagrange` | $\geq 1$ | Lagrange shape functions |
| `legendre` | $\geq 1$ | Legendre polynomials |

<figure class="diagram">
{% include "fig/vertical_discretization.svg" %}
<figcaption>Vertical discretization. The terrain-following coordinate ζ = (z − b<sub>H</sub>)/h<sub>H</sub> maps the ice column to [0,1]. Four vertical bases: Lagrange (piecewise polynomial interpolation), Legendre (polynomial expansion), MOLHO (shallow-ice profile) and SSA (shallow-shelf profile, depth-averaged).</figcaption>
</figure>

In each cell, the energy is integrated with the rule of `basis_horizontal`:

| `basis_horizontal` | Integration | Checkerboard modes |
|---|---|---|
| `central` (default) | one point at the cell center | possible with the classical solver |
| `q1` | 2×2 Gauss points on bilinear (Q1) elements | none |
| `p1` | P1 elements, each cell split into two triangles | none |
| `mac` | marker-and-cell staggered grid | none |

## Mappings

The discrete problem minimizes $\mathcal{J}$ over $(\mathbf{u}_H, \mathbf{v}_H)$. IGM writes it over a parameter vector $\boldsymbol{\theta}$ and a mapping $\mathcal{M}$ from $\boldsymbol{\theta}$ to the velocity:

$$
\boldsymbol{\theta}^* = \arg\min_{\boldsymbol{\theta}} \mathcal{J}\left(\mathcal{M}(\boldsymbol{\theta}); \mathbf{c}_H, \mathbf{A}_H, \mathbf{h}_H, \mathbf{s}_H\right), \quad (\mathbf{u}_H, \mathbf{v}_H) = \mathcal{M}(\boldsymbol{\theta}).
$$

- `mapping: identity`: $\mathcal{M} = \mathcal{I}$ and $\boldsymbol{\theta} = (\mathbf{u}_H, \mathbf{v}_H)$; the velocity is solved for at each time step, given the current state of the glacier.
- `mapping: network`: $\mathcal{M} = \mathcal{N}$, a neural network of weights $\boldsymbol{\theta}$ that maps $(\mathbf{c}_H, \mathbf{A}_H, \mathbf{h}_H, \mathbf{s}_H)$ to $(\mathbf{u}_H, \mathbf{v}_H)$, typically a convolutional network [@LeCun2015]. Its weights are trained online [@Jouvet2023b; @Gregov2026], or loaded from a [pretrained emulator](../../../emulators/pretrained_emulator.md) (`network.pretrained`, `network.pretrained_path`) [@Rosier2026]; with `network.fp16_inference: true`, a pretrained network runs in float16, faster and lighter on memory, but must not be retrained.

## Optimizers

All optimizers iterate $\boldsymbol{\theta}^{(k+1)} = \boldsymbol{\theta}^{(k)} + \alpha^{(k)} \, \mathbf{d}^{(k)}$, with a search direction $\mathbf{d}^{(k)}$ built from the gradient $\nabla_{\boldsymbol{\theta}} \mathcal{J}$, which TensorFlow computes by automatic differentiation, and a step size $\alpha^{(k)}$.

| `optimizer` | Description | Reference |
|-----------|-------------|-----------|
| `adam` | Adaptive moment estimation: running averages of the gradient and of its square | [@Kingma2015] |
| `lbfgs` | Limited-memory BFGS: quasi-Newton method, with an inverse Hessian built from past gradients | [@Nocedal2006] |
| `cg_newton` | Newton–CG for the identity mapping: each Newton step solves the Hessian system by preconditioned conjugate gradients | - |
| `soap` | Shampoo-type preconditioned updates with Adam's moment estimates, for training networks | [@Vyas2024] |
| `ss_esoap` | Self-scaling eSOAP, for the network mapping: SOAP with an adaptive eigenbasis and a self-scaled Kronecker preconditioner | - |
| `sequential` | Several optimizers in turn, each for a number of iterations (`sequential.stages`) | - |

With `optimizer: adam` and the identity mapping, set the learning rates `adam.lr` and `adam.lr_init` to about 0.9: their defaults, 5e-4 and 2e-3, are meant for a network.

### Classical solver: Newton–CG

With the identity mapping, `optimizer: cg_newton` is the reference solver. At each Newton iteration, the direction $\mathbf{d}^{(k)}$ solves $(\mathbf{H} + \delta\,\mathbf{I})\,\mathbf{d} = -\nabla\mathcal{J}$ by conjugate gradients, with $\mathbf{H}$ the Hessian of the energy and $\delta$ a Levenberg–Marquardt damping (`cg_newton.damping`, adapted from the line search when `damping_adaptive` is set), followed by the line search `line_search` (`armijo`, `wolfe` or `hager-zhang`). The energy is a mean over the cells, so its Hessian is small: the default damping, 1e-16, is negligible next to it, whereas a damping that dominates the Hessian shortens the Newton steps, so that the solver crawls and its velocities stay far from the solution. The main options are:

- `hvp_mode`: `autodiff` computes exact Hessian–vector products by automatic differentiation; `banded` extracts a frozen 9-point horizontal stencil of the Hessian by graph coloring, from the Hessian–vector products of coloring probes, evaluated `probe_batch` at a time for MOLHO (memory grows with the batch).
- `preconditioner`: `none`, `block_jacobi` (point-block Jacobi) or `barotropic_multigrid`, a geometric multigrid V-cycle on the depth-averaged part of the banded Hessian, for MOLHO with `Nz: 2`; it keeps the number of CG iterations independent of the grid size.
- `cg_tol`, `cg_max_iter`: tolerance on the residual and iteration cap of each CG solve (an inexact Newton method).
- `warm_start` starts each CG solve from the previous Newton direction; `cold_restart_interval` restarts the solve from a zero velocity every given number of years, so that the solution cannot drift from one step to the next.

The viscosity and the friction are power laws whose second derivatives blow up where the strain rate or the sliding speed vanishes, so both are regularized: `physics.viscosity.regularization` (default `1e-5`) and `physics.sliding.regularization` (default `1e-10` m yr⁻¹). The smaller they are, the worse the Hessian is conditioned: more CG iterations, and in single precision a possible loss of positive definiteness. The default sliding regularization is meant for the network mapping; for Newton–CG, raise it to about 1 m yr⁻¹, and increase both further if the solver still stalls on slow ice (shear margins, stagnant parts of an ice shelf, frozen beds).

The energy does not determine the velocity of floating ice without a mechanical anchor to grounded ice (an iceberg, or a block attached through a single node), which can translate or rotate freely, nor that of ice a few centimeters thick. The classical solver returns arbitrary, often huge, speeds there, which throttle the time step; a network mapping is less sensitive, as its weights couple the velocity across the domain. Set `thk.remove_rigid_body_modes: true` to remove unanchored floating ice after every update (see the [`thk`](../thk.md) module), and set vanishing ice to zero rather than letting it decay (see the [troubleshooting](guide.md#troubleshooting)).

From a zero velocity, as in the first solve, the first Newton steps are short, so one small change of the velocity does not mean convergence: the `abs_change` rule below must hold three times in a row (`consecutive: 3`). Typical settings of the classical solver with MOLHO (for a marine glacier, add the `floating` component and the water level, see the [user guide](guide.md#marine-and-lake-terminating-glaciers)):

```yaml
processes:
  iceflow:
    physics:
      sliding:
        regularization: 1.0
    numerics:
      basis_vertical: molho
      Nz: 2
      basis_horizontal: q1
    mapping: identity
    optimizer: cg_newton
    nbit: 20
    retrain_freq: 1
    cg_newton:
      cg_tol: 1.0e-2
      hvp_mode: banded
      probe_batch: 9
      preconditioner: barotropic_multigrid
      cold_restart_interval: 1.0
    halt:
      success:
        - criterion: abs_change
          metric: u
          abs_change: {tol: 1.0, reduction: rmse, consecutive: 3}   # m/yr
```

## Halt criteria

An optimization stops after `nbit` iterations (`nbit_init` for the first one), or earlier when a rule of `halt.success` or `halt.failure` is met, checked every `halt.freq` iterations. Each rule names a `criterion` and the `metric` it applies to. Its settings default to those of `halt.criteria.<criterion>`; to change them, give them under the name of the criterion, as `rel_tol` below (settings written next to `criterion` and `metric` are not read):

```yaml
processes:
  iceflow:
    halt:
      success:
        - criterion: rel_tol
          metric: grad_u_norm
          rel_tol: {tol: 1.0e-6, ord: l2}
      failure:
        - {criterion: nan, metric: u}
        - {criterion: inf, metric: u}
```

| Criterion | Met when |
|-----------|-------------|
| `rel_tol` | the relative change of the metric is below `tol` |
| `rel_initial` | the metric is below `tol` times its value at the first check |
| `abs_tol` | the metric is below `tol` |
| `abs_change` | the change of the metric between two checks is below `tol` (`reduction`: `max` or `rmse` over the domain), `consecutive` times in a row |
| `patience` | the metric has not improved for `patience` iterations |
| `nan`, `inf` | the metric holds NaN or infinite values (failure) |

The metrics are `cost` (the energy), `u` (the velocity), `theta` (the optimized parameters), `grad_u_norm` and `grad_theta_norm` (the norms of their gradients).

## Vertical velocity

At each terrain-following level $z_\zeta = b + \zeta h$, incompressibility gives

$$
w(\zeta) = \mathbf{u}(\zeta)\cdot\nabla z_\zeta - \nabla\cdot\mathbf{Q}_\zeta,
\qquad
\mathbf{Q}_\zeta = h\int_0^\zeta \mathbf{u}\,\mathrm{d}\zeta',
$$

where $\mathbf{Q}_\zeta$ is the ice flux between the bed and the level. At the surface, $w_\mathrm{s} = \mathbf{u}_\mathrm{s}\cdot\nabla s + \partial h/\partial t - \dot{b}$, a direct check against the thickness evolution. The result is `state.W` (shape `Nz × Ny × Nx`), `state.wvelbase` and `state.wvelsurf`.

| `vertical_velocity.method` | Description |
|:---|:---|
| `fluxform` (default, alias `kinematic`) | the formula above at each node, with $\nabla\cdot\mathbf{Q}_\zeta$ from the upwind, slope-limited scheme of the `thk` module, so that the surface value matches the thickness update |
| `incompressibility` | integrates the horizontal divergence upwards, with precomputed vertical operators and terrain-following corrections; converges exactly with resolution, for verification |

With `fluxform`, `slope_stencil` sets how $\nabla z_\zeta$ is computed: `staggered` (default) uses the slope the velocity was solved with and is less noisy than `central`. The coupled flow and thickness transport leave a texture of about one grid cell in $w$, which `smooth_sigma` removes with an ice-masked Gaussian filter (standard deviation in grid cells, default 1); the filter keeps the mean over the ice. Set it to `0` to keep $w_\mathrm{s}$ exactly consistent with the thickness update.

??? warning "Deprecated versions 1 and 2"

    `vertical_velocity.version: 1` and `2` are deprecated: they emit a warning and will be removed in a future release; use `version: 3`, the default. Both were written for the Lagrange basis, with the methods `kinematic` (layer tangency, with layer-averaged velocities from fixed vertical weights) and `incompressibility` (vertical integration of finite-difference horizontal derivatives); version 1 computes the derivatives layer by layer, version 2 is a vectorized rewrite with the terrain-following chain rule. For MOLHO both fall back to a two-layer surface formula, and for Legendre to a spectral integration.
