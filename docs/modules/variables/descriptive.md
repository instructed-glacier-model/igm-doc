# Descriptive aliases

The table below maps long English names to IGM canonical names, so that module code and output configs can use self-documenting names instead of the short internal ones.

These aliases are **off by default**. Enable them in the `core` section of your experiment file, so that names like `bed_elevation` and `surface_mass_balance` work in module code (`state.bed_elevation`) and in `vars_to_save` (save-time diagnostics such as the temperature `T` must be requested by their IGM name):

```yaml
core:
  aliases:
    builtin: [descriptive]
```

---

{{ render_alias_table("descriptive") }}
