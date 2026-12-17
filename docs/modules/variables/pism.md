# PISM aliases

The table below maps [PISM](https://www.pism.io/) variable names to IGM canonical names. IGM's internal names were originally chosen to follow PISM conventions, so many entries are identity mappings; the others are where the two conventions diverge (e.g. PISM uses `temp` for ice temperature, IGM `T`).

PISM aliases are **off by default**. Enable them in the `core` section of your experiment file, so that names like `climatic_mass_balance` and `uvel` work in module code (`state.uvel`) and in `vars_to_save` (save-time diagnostics such as the temperature `T` must be requested by their IGM name):

```yaml
core:
  aliases:
    builtin: [pism]
```

---

{{ render_alias_table("pism") }}
