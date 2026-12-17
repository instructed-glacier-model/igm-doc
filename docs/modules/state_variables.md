# Overview

All IGM fields live in a shared **state object** (`state`), which every module reads from and writes to. Fields are TensorFlow tensors, accessed as `state.varname`.

Variables can also be accessed through **aliases**: names from other conventions (e.g. PISM) or longer descriptive names. Aliases are off by default; enable them with `core.aliases.builtin` (see [Developer: aliases](../developer/aliases.md#configuring-aliases-via-coreyaml)). They add no runtime cost to the canonical names.

<div class="tutorial-cards">

  <a class="tutorial-card" href="../variables/igm/">
    <div class="tutorial-card-tag">IGM</div>
    <h3>IGM canonical names</h3>
    <p>The names used internally by IGM. Every module and config references these.</p>
    <div class="tutorial-card-footer">View table →</div>
  </a>

  <a class="tutorial-card" href="../variables/pism/">
    <div class="tutorial-card-tag">PISM</div>
    <h3>PISM aliases</h3>
    <p>Map PISM variable names to IGM canonical names.</p>
    <div class="tutorial-card-footer">View table →</div>
  </a>

  <a class="tutorial-card" href="../variables/descriptive/">
    <div class="tutorial-card-tag">Descriptive</div>
    <h3>Descriptive aliases</h3>
    <p>Map long English names (e.g. <code>bed_elevation</code>, <code>temperature</code>) to IGM canonical names.</p>
    <div class="tutorial-card-footer">View table →</div>
  </a>

</div>

---

## Dependency graph

The interactive graph below shows how the core process modules are connected through shared state variables. **Nodes** group the state variables read and written by the same modules; each **edge**, colored by module, points from a variable that the module reads to one that it writes. The filter buttons highlight the edges of a module; drag nodes to rearrange the layout.

<div style="width: 100%; height: 800px; border: 1px solid rgba(128,128,128,0.2); border-radius: 8px; overflow: hidden;">
<iframe
  src="../../assets/dependency_graph.html"
  style="width: 100%; height: 100%; border: none;"
  title="IGM module dependency graph">
</iframe>
</div>
