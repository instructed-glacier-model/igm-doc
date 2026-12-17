# State variable aliases

IGM's `State` class can expose the same tensor under several names. The **canonical names** (`topg`, `usurf`, `T`, …) are stored internally and used in all module code; **aliases** redirect to a canonical name, without copying data or slowing down access by the canonical name.

## Why aliases exist

Glaciology communities use different names for the same quantities: PISM calls the surface mass balance `climatic_mass_balance`, IGM `smb`. With the PISM aliases loaded, `state.climatic_mass_balance`, or `climatic_mass_balance` in `vars_to_save`, gives the same result as `smb`. The descriptive set provides longer, self-documenting names (`bed_elevation` instead of `topg`) for configs and custom module code.

!!! note
    Diagnostic variables (e.g. `T` and `omega` of `enthalpy`, see [Diagnostic variables](diagnostics.md)) are computed only when `vars_to_save` lists them under their canonical names: an alias such as `temp` is not recognized as a request for `T`.

## How it works

`State` overrides two Python special methods:

```python
class State:
    _aliases: dict[str, str] = {}  # alias_name → canonical_name

    def __getattr__(self, name: str):
        # Only invoked when `name` is absent from __dict__.
        # Canonical names are stored directly in __dict__,
        # so they never reach this method: zero extra cost.
        canonical = State._aliases.get(name)
        if canonical is not None:
            try:
                return self.__dict__[canonical]
            except KeyError:
                pass
        raise AttributeError(f"'State' has no attribute '{name}'")

    def __setattr__(self, name: str, value) -> None:
        canonical = State._aliases.get(name)
        object.__setattr__(self, canonical if canonical is not None else name, value)

    @classmethod
    def register_aliases(cls, mapping: dict[str, str]) -> None:
        cls._aliases.update(mapping)
```

`__getattr__` is Python's *fallback* hook, called only when the normal lookup in `__dict__` fails. Canonical names are in `state.__dict__` and never reach it; an alias triggers the fallback, which costs one lookup in `_aliases` and one in `__dict__`. `__setattr__` is called on every write and stores the value under the canonical name when the name is an alias.

## Built-in alias sets

Two alias sets ship with IGM:

| Set | File | Loaded by default |
|---|---|---|
| `descriptive` | `igm/common/aliases/descriptive.yaml` | No |
| `pism` | `igm/common/aliases/pism.yaml` | No |

`core.aliases.builtin` (default: `[]`) selects the sets to load (see [Configuring aliases via `core.yaml`](#configuring-aliases-via-coreyaml)). [Descriptive aliases](../modules/variables/descriptive.md) and [PISM aliases](../modules/variables/pism.md) give the full tables.

## Compatibility requirement: avoid `vars(state)`

`vars(state)` returns `state.__dict__` directly, bypassing `__getattr__` and `__setattr__`: code that reads or writes a state variable through it ignores aliases:

```python
# BAD: bypasses __getattr__/__setattr__; aliases are invisible
vars(state)[var]          = value   # write
val = vars(state)[var]              # read
vars(state).get(var, None)          # read with default

# GOOD: goes through __getattr__/__setattr__; aliases work
setattr(state, var, value)
val = getattr(state, var)
val = getattr(state, var, None)
```

In module code, **never use `vars(state)` to access a state variable by name**. Direct attribute access (`state.topg`, `state.T`) is always fine: it respects aliases.

## Configuring aliases via `core.yaml`

Two keys under `core.aliases` control alias loading:

```yaml
core:
  aliases:
    builtin: []      # built-in sets to load; no aliases active by default
    extra_files: []  # paths to custom alias YAML files
```

To opt in, list the sets you want in your experiment file:

```yaml
# @package _global_

core:
  aliases:
    builtin: [descriptive]          # load descriptive names only; skip PISM set
```

## Creating a custom alias file

Write a YAML file that maps `alias_name: canonical_name` pairs:

```yaml title="my_aliases.yaml"
bed: topg
surf: usurf
vel_x: U
vel_y: V
```

and register it in your experiment file, with no code change:

```yaml
# @package _global_

core:
  aliases:
    extra_files: ["${hydra:runtime.cwd}/my_aliases.yaml"]
```

IGM reads the files of `extra_files` from the output folder of the run, where Hydra moves before the run starts: give an absolute path, or prefix it with `${hydra:runtime.cwd}/` for a file in the folder where you run `igm_run`, as above.

In module code, the same file can be loaded directly:

```python
from igm.common import State
from igm.common.aliases import load_aliases_from_yaml

State.register_aliases(load_aliases_from_yaml("my_aliases.yaml"))
```

Aliases take effect for all `State` instances immediately and persist for the lifetime of the process.
