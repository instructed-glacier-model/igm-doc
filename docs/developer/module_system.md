# Module system: `needs`, `updates`, and metadata

An IGM module can ship an optional YAML metadata file next to its Python file. It declares what the module reads from and writes to the shared `State` object, and drives the runtime dependency check and the interactive dependency graph.

## Metadata format

The full set of fields, illustrated with the `enthalpy` module:

```yaml
description: Solve the 3D enthalpy equation for temperature and water content
category: cryosphere
type: core
authors: [Guillaume Jouvet, Thomas Gregov, Lucie Bacchin]
needs: [thk, U, V, arrhenius]
updates: [E, basal_melt_rate]
diagnostics: [T, omega, E_pmp, T_pmp, T_pa, T_pa_b, E_s, T_s]
```

| Field | Description |
|---|---|
| `description` | One-line summary shown in module cards and the dependency graph |
| `category` | `atmosphere`, `cryosphere`, `lithosphere`, `hydrosphere`, or `misc` (`time` and `assimilations` are used by the `time` module and the assimilation modules) |
| `type` | Module maturity tier: `core`, `community`, `experimental`, or `deprecated` (see below). Defaults to `core` if omitted |
| `authors` | List of contributor names |
| `needs` | Variables read by `update()`, validated at startup |
| `updates` | Variables written by `update()` every time step |
| `diagnostics` | Variables that can be computed on demand by `compute_diagnostics()` (optional) |

### Module type (maturity tier)

The `type` field sets how a module is presented in this documentation; it has no effect on the IGM runtime:

| `type` | Meaning | Documentation |
|---|---|---|
| `core` | Finished, maintained module | Shown in the main module grid and the dependency graph |
| `community` | Useful community contribution | Shown in the collapsible *Community modules* grid |
| `experimental` | Untested work in progress | **Ignored**: hidden from the documentation entirely |
| `deprecated` | Scheduled for removal in the next release | **Ignored**: hidden from the documentation entirely |

`experimental` and `deprecated` modules have **no documentation page** and appear neither in the navigation, the module cards nor the dependency graph.

## `needs` and `updates`

- **`needs`**: variables that must already be on `state` when this module's `update()` is called. With the [runtime validation](#runtime-validation), the run stops with a clear error before the time loop if one of them is missing after initialization.
- **`updates`**: variables this module writes every time step. They build the dependency graph and detect a module running in a reduced mode: if none of them is on `state` after initialization (e.g. `iceflow` during pretraining), its `needs` are not checked.

Registered alias names are valid in `needs`: a module that lists `bed_elevation` passes validation as long as `topg` exists on `state` and the descriptive aliases are loaded.

## Runtime validation

With `core.check_module_needs: true` (off by default), IGM calls `check_module_needs()` once all modules are initialized, so that the variables created by input modules (e.g. `topg`, `usurf`, `thk` from `local`) are already present. It checks every variable listed in the `needs:` of each module's YAML against `state`; modules without a YAML, or without `needs:`, are silently skipped. If a variable is missing, it prints a table of the missing variables and of the modules that could provide them, then aborts the run.

## Writing metadata for a new module

Create `mymodule.yaml` next to `mymodule.py` and fill in all fields:

```yaml
description: Compute surface mass balance from a temperature index model
category: atmosphere
type: community
authors: [Your Name]
needs: [t, usurf, air_temp]
updates: [smb]
```

Checklist:

- [ ] `description` is one sentence, no trailing period
- [ ] `type` set to the right tier (`core` / `community` / `experimental` / `deprecated`)
- [ ] `needs` lists only variables that `update()` actually reads
- [ ] `updates` lists all variables that `update()` writes
- [ ] If the module has `compute_diagnostics()`, add a `diagnostics:` list

## Dispatcher modules

Some modules (e.g. `smb`, `bmb`, `calving_rate`) are dispatchers that select an implementation at runtime (the `method` of `smb` and `bmb`, the `law` of `calving_rate`). Such a module defines `get_active_submodule(cfg)` and leaves `needs` empty in its metadata YAML; the runtime validation then checks the `needs` of the active sub-module's YAML (e.g. `smb/simple/simple.yaml`), with the `updates` of the dispatcher.

## Automatic documentation

Every module on this site needs a documentation page (e.g. `docs/modules/processes/thk.md`). The **`document-module` skill**, a [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) *agent skill* shipped in this repository (`.claude/skills/document-module/`), drafts it in the house style from the files you already wrote.

The skill builds prose **only** from the module's own source, config, and metadata, and leaves a `<!-- REVIEW -->` marker wherever it cannot ground a statement. It never invents physics, equations, or citations, and never overwrites a page in place.

### What you need first

A *skill* is a packaged instruction set that Claude Code loads automatically when it runs in a folder that contains it. You need:

1. **Claude Code installed and running** (see the [Claude Code docs](https://docs.claude.com/en/docs/claude-code/overview)). If you have never used it: below, you only type one command into its chat prompt.
2. **A session started from the `igm-doc` repo root**, with the `igm` source checked out as the sibling directory `../igm` (the layout this repo already assumes). If `igm` lives elsewhere, set the `IGM_ROOT` environment variable to point at it.

The skill runs only if the module already has **all four** of these in the `igm` source tree (otherwise it lists every missing one at once):

| Required | Path | Notes |
|---|---|---|
| Metadata YAML | `<section>/<name>/<name>.yaml` | The file described [above](#metadata-format): `description`, `category`, `type`, `authors`, `needs`, `updates` |
| Default config | `conf/<section>/<name>.yaml` | The module's Hydra config, without comments: every explanation goes in the config help. Technical defaults may go in `<name>_advanced.yaml`, which `<name>.yaml` includes through `defaults: [_self_, <name>_advanced]` (as for `iceflow`); the two files must not share a parameter |
| Config help | `conf_help/<section>/<name>.yaml` | Per-parameter `Type` / `Units` / `Description`, mirroring the config's shape; one file per module, which also covers `<name>_advanced.yaml` |
| Source package | `<section>/<name>/` | The Python package, including `<name>.py` |

Here `<section>` is one of `processes`, `assimilations`, `inputs`, or `outputs`, and `<name>` is the module name. Write the metadata YAML as in [Writing metadata for a new module](#writing-metadata-for-a-new-module).

### Generating a page

In the Claude Code chat, type:

```
/document-module <name>
```

for example `/document-module field_inversion`. Claude then works through a fixed checklist on its own:

1. **Inspects** the module and verifies the four prerequisites.
2. **Reads** the source package, config, config-help, and metadata, its only grounding for prose.
3. **Classifies** the module (physics / coupling / tooling) and mirrors the matching exemplar page's style.
4. **Generates** `docs/modules/<section>/<name>.md`: a grounded draft with `<!-- REVIEW -->` markers wherever expert input is needed.
5. **Wires it into the nav** by adding a line to `mkdocs.yml` (idempotent, so safe to re-run).
6. **Validates** that citations resolve against `refs.bib` and config paths resolve.
7. **Reports** what it generated, what it left for you, and the nav/validation results.

You do **not** edit `docs/modules/introduction.md`: the module card on the Modules overview renders automatically from the metadata YAML. If you used a brand-new `category` value, add it to `categories.yaml` so that the card has a label and color (the nav entry works regardless).

### After it runs

1. **Read the report and open the generated page.** Search it for `REVIEW` and resolve every marker (uncertain physics, an equation only present in code, a citation not yet in `refs.bib`, an author to confirm): fill it in or delete it.
2. **Preview locally** with `mkdocs serve` and check the page, its nav entry, and its card on the Modules overview.
3. **Commit** the new page and the `mkdocs.yml` change once you are happy.

### Regenerating an existing page

For a fresh draft of an existing page (e.g. after rewriting the module), run:

```
/document-module <name> --regenerate
```

This writes a sidecar `docs/modules/<section>/<name>.generated.md` to diff against the current page and merge by hand, so that your hand-written prose is never clobbered.
