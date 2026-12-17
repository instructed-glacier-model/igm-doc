# Diagnostic variables

## Updates vs. diagnostics

Most module outputs are **updates**: computed every time step and stored on `state`. **Diagnostics**, typically large 3D fields derived from the solution, are kept off `state` by default, as allocating and retaining them every time step takes significant GPU memory: they are computed only when the output configuration requests them, on save time steps.

For example, `enthalpy` updates the 3D enthalpy `E` and `basal_melt_rate` every time step, while the temperature `T`, the water content `omega` and the pressure-melting-point fields are diagnostics.

## Declaring diagnostics

List them under `diagnostics:` in the module's YAML metadata, alongside `needs` and `updates`:

```yaml
needs: [thk, U, V, arrhenius]
updates: [E, basal_melt_rate]
diagnostics: [T, omega, E_pmp, T_pmp, T_pa, T_pa_b, E_s, T_s]
```

## Implementing `compute_diagnostics()`

Add a function with this exact signature to the module's Python file:

```python
def compute_diagnostics(cfg: DictConfig, state: State, requested=None) -> None:
    ...
```

`requested` is the `set` of variable names the user asked for. The recommended pattern computes all diagnostics into a local dict, then assigns only the requested ones:

```python
def compute_diagnostics(cfg: DictConfig, state: State, requested=None) -> None:
    E_s,  T_s   = compute_surface(cfg, state)
    E_pmp, T_pmp = compute_pmp(cfg, state)
    T,    omega  = compute_temperature(cfg, state, E_pmp)
    T_pa         = compute_pa(cfg, state, T)
    T_pa_b       = T_pa[0]

    computed = {
        "E_s": E_s, "T_s": T_s,
        "E_pmp": E_pmp, "T_pmp": T_pmp,
        "T": T, "omega": omega,
        "T_pa": T_pa, "T_pa_b": T_pa_b,
    }
    for var in (requested if requested is not None else computed):
        setattr(state, var, computed[var])
```

With `requested=None` (e.g. a manual call for inspection), all diagnostics are stored.

## How the runner calls it

Once all processes have run `update()`, on a save time step (`state.saveresult`, set by the `time` module), the runner intersects the variables requested by the output modules (their `vars_to_save`) with each module's declared `diagnostics` and, if the intersection is not empty, calls `compute_diagnostics()` with only those names:

```python
if getattr(state, "saveresult", True):
    for module in processes:
        if hasattr(module, "compute_diagnostics"):
            meta = _load_module_meta(module)
            module_diag = set(meta.get("diagnostics", [])) if meta else set()
            relevant = requested_output_vars & module_diag
            if relevant:
                module.compute_diagnostics(cfg, state, relevant)
```

## User side

List the diagnostics in `vars_to_save`; no other change is needed:

```yaml
outputs:
  local:
    vars_to_save: [usurf, thk, T, omega, basal_melt_rate]
```

`T` and `omega` are then computed and written on save time steps only.

!!! note
    If a module implements `compute_diagnostics()` but its YAML has no `diagnostics:` list, the function is **never called automatically**: the intersection of `vars_to_save` with an empty list is empty.
