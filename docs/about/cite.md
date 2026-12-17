# Citing IGM

If you use IGM in your research, please cite the IGM model paper and the papers that describe the features you used. Tick these features in the tree below: it lists the papers to cite and gathers their BibTeX entries, ready to copy or download. All the papers are also listed [further down](#references), with what each one describes; the page of each module lists the references of its methods at its bottom.

<div class="cite-tree" id="cite-tree">
<ul class="cite-choices">
<li><label><input type="checkbox" data-cite="Jouvet2026" checked disabled><strong>IGM</strong></label><span class="cite-tag">Jouvet et al. (2026)</span>
<ul>
<li><span class="cite-branch">Ice flow: how the velocity was computed</span>
<ul>
<li><label><input type="checkbox" data-cite="Gregov2026">a network trained during the run (online DahuNet)</label><span class="cite-tag">Gregov et al. (2026), arXiv</span></li>
<li><label><input type="checkbox" data-cite="Rosier2026">a pretrained emulator (offline DahuNet)</label><span class="cite-tag">Rosier et al. (2026)</span></li>
</ul>
</li>
<li><span class="cite-branch">Glacier front</span>
<ul>
<li><label><input type="checkbox" data-cite="Gregov2026b">a marine or lake-terminating glacier</label><span class="cite-tag">Gregov et al. (2026), EGUsphere</span></li>
</ul>
</li>
<li><span class="cite-branch">Data and mass balance</span>
<ul>
<li><label><input type="checkbox" data-cite="Maussion2019">glacier data, climate or mass balance from OGGM</label><span class="cite-tag">Maussion et al. (2019)</span></li>
</ul>
</li>
<li><span class="cite-branch">Foundations: the neural-network approach behind IGM</span>
<ul>
<li><label><input type="checkbox" data-cite="Jouvet2023b">the physics-informed ice-flow emulator</label><span class="cite-tag">Jouvet and Cordonnier (2023)</span></li>
<li><label><input type="checkbox" data-cite="Jouvet2023c">the inversion of observations with an emulated ice flow</label><span class="cite-tag">Jouvet (2023)</span></li>
<li><label><input type="checkbox" data-cite="Jouvet2021">deep learning to speed up ice-flow modeling</label><span class="cite-tag">Jouvet et al. (2022)</span></li>
</ul>
</li>
</ul>
</li>
</ul>
<div class="cite-output" aria-live="polite">
<p><strong>Papers to cite (<span class="cite-count">0</span>)</strong></p>
<noscript><p>The tree needs JavaScript: the papers are all listed below.</p></noscript>
<ol class="cite-list"></ol>
<div class="cite-actions"><button type="button" class="cite-copy">Copy BibTeX</button><button type="button" class="cite-download">Download .bib</button></div>
<pre class="cite-bib"><code></code></pre>
</div>
</div>

## References

### IGM

The model paper:

<div class="cite-entry" data-key="Jouvet2026" markdown>

> Jouvet, G., Finley, B. D., Gregov, T., Rosier, S. H. R., Leger, T. P. M., Bacchin, L., Cook, S., Frank, T., Henz, A., Herrmann, O., Maussion, F., Smith, G. M. A., & Stucki, C.-M. (2026). **IGM v3.2.1: an accessible, modular, differentiable, and GPU-accelerated high-order ice flow model.** *EarthArXiv [preprint]*, submitted to *Geoscientific Model Development*. [doi:10.31223/X5GB6G](https://doi.org/10.31223/X5GB6G)

{% raw %}
```bibtex
@article{Jouvet2026,
  title   = {{IGM} v3.2.1: an accessible, modular, differentiable, and {GPU}-accelerated high-order ice flow model},
  author  = {Jouvet, Guillaume and Finley, Brandon D. and Gregov, Thomas and Rosier, Sebastian H. R.
             and Leger, Tancr{\`e}de P. M. and Bacchin, Lucie and Cook, Samuel and Frank, Thomas
             and Henz, Andreas and Herrmann, Oskar and Maussion, Fabien and Smith, Gillian M. A.
             and Stucki, Claire-Mathilde},
  journal = {EarthArXiv [preprint]},
  note    = {Submitted to Geoscientific Model Development},
  year    = {2026},
  doi     = {10.31223/X5GB6G},
}
```
{% endraw %}

</div>

### Ice flow

The network trained during the run to compute the ice flow (online DahuNet):

<div class="cite-entry" data-key="Gregov2026" markdown>

> Gregov, T., Rosier, S., Finley, B., Vieli, A., & Jouvet, G. (2026). **Physics-enriched neural solvers for transient ice-flow simulation.** *arXiv [preprint]*, arXiv:2609.12900. [doi:10.48550/arXiv.2609.12900](https://doi.org/10.48550/arXiv.2609.12900)

{% raw %}
```bibtex
@article{Gregov2026,
  title   = {Physics-enriched neural solvers for transient ice-flow simulation},
  author  = {Gregov, Thomas and Rosier, Sebastian and Finley, Brandon and Vieli, Andreas
             and Jouvet, Guillaume},
  journal = {arXiv [preprint]},
  note    = {arXiv:2609.12900},
  year    = {2026},
  doi     = {10.48550/arXiv.2609.12900},
}
```
{% endraw %}

</div>

The pretrained emulators (offline DahuNet):

<div class="cite-entry" data-key="Rosier2026" markdown>

> Rosier, S. H. R., Gregov, T., Jouvet, G., & Vieli, A. (2026). **Cheap and accurate higher-order ice flow emulator for mountain glaciers.** *EGUsphere [preprint]*. [doi:10.5194/egusphere-2026-5523](https://doi.org/10.5194/egusphere-2026-5523)

{% raw %}
```bibtex
@article{Rosier2026,
  title   = {Cheap and accurate higher-order ice flow emulator for mountain glaciers},
  author  = {Rosier, Sebastian H. R. and Gregov, Thomas and Jouvet, Guillaume and Vieli, Andreas},
  journal = {EGUsphere [preprint]},
  year    = {2026},
  doi     = {10.5194/egusphere-2026-5523},
}
```
{% endraw %}

</div>

### Marine and lake-terminating glaciers

Floating ice, the calving front, the ocean forcing, the melt under floating ice and the calving rate:

<div class="cite-entry" data-key="Gregov2026b" markdown>

> Gregov, T., Rosier, S. H. R., Leger, T. P. M., Finley, B. D., Vieli, A., & Jouvet, G. (2026). **Modeling marine- and lake-terminated glaciers on GPUs with physics-informed machine learning (IGM v3.3.0).** *EGUsphere [preprint]*. [doi:10.5194/egusphere-2026-7096](https://doi.org/10.5194/egusphere-2026-7096)

{% raw %}
```bibtex
@article{Gregov2026b,
  title   = {Modeling marine- and lake-terminated glaciers on {GPUs} with physics-informed
             machine learning ({IGM} v3.3.0)},
  author  = {Gregov, Thomas and Rosier, Sebastian H. R. and Leger, Tancr{\`e}de P. M.
             and Finley, Brandon D. and Vieli, Andreas and Jouvet, Guillaume},
  journal = {EGUsphere [preprint]},
  year    = {2026},
  doi     = {10.5194/egusphere-2026-7096},
}
```
{% endraw %}

</div>

### Data and mass balance

The glacier data, the climate and the mass balance from OGGM:

<div class="cite-entry" data-key="Maussion2019" markdown>

> Maussion, F., Butenko, A., Champollion, N., Dusch, M., Eis, J., Fourteau, K., Gregor, P., Jarosch, A. H., Landmann, J., Oesterle, F., Recinos, B., Rothenpieler, T., Vlug, A., Wild, C. T., & Marzeion, B. (2019). **The Open Global Glacier Model (OGGM) v1.1.** *Geoscientific Model Development*, 12(3), 909–931. [doi:10.5194/gmd-12-909-2019](https://doi.org/10.5194/gmd-12-909-2019)

{% raw %}
```bibtex
@article{Maussion2019,
  title   = {The {Open} {Global} {Glacier} {Model} ({OGGM}) v1.1},
  author  = {Maussion, Fabien and Butenko, Anton and Champollion, Nicolas and Dusch, Matthias
             and Eis, Julia and Fourteau, K{\'e}vin and Gregor, Philipp and Jarosch, Alexander H.
             and Landmann, Johannes and Oesterle, Felix and Recinos, Beatriz
             and Rothenpieler, Timo and Vlug, Anouk and Wild, Christian T. and Marzeion, Ben},
  journal = {Geoscientific Model Development},
  year    = {2019},
  volume  = {12},
  number  = {3},
  pages   = {909--931},
  doi     = {10.5194/gmd-12-909-2019},
}
```
{% endraw %}

</div>

### Foundations

The physics-informed emulator of the ice flow, the inversion of observations with an emulated ice flow, on which the data assimilation of IGM builds, and the first emulator, trained on the results of another ice-flow model:

<div class="cite-entry" data-key="Jouvet2023b" markdown>

> Jouvet, G., & Cordonnier, G. (2023). **Ice-flow model emulator based on physics-informed deep learning.** *Journal of Glaciology*, 69(278), 1941–1955. [doi:10.1017/jog.2023.73](https://doi.org/10.1017/jog.2023.73)

{% raw %}
```bibtex
@article{Jouvet2023b,
  title   = {Ice-flow model emulator based on physics-informed deep learning},
  author  = {Jouvet, Guillaume and Cordonnier, Guillaume},
  journal = {Journal of Glaciology},
  year    = {2023},
  volume  = {69},
  number  = {278},
  pages   = {1941--1955},
  doi     = {10.1017/jog.2023.73},
}
```
{% endraw %}

</div>

<div class="cite-entry" data-key="Jouvet2023c" markdown>

> Jouvet, G. (2023). **Inversion of a Stokes glacier flow model emulated by deep learning.** *Journal of Glaciology*, 69(273), 13–26. [doi:10.1017/jog.2022.41](https://doi.org/10.1017/jog.2022.41)

{% raw %}
```bibtex
@article{Jouvet2023c,
  title   = {Inversion of a {Stokes} glacier flow model emulated by deep learning},
  author  = {Jouvet, Guillaume},
  journal = {Journal of Glaciology},
  year    = {2023},
  volume  = {69},
  number  = {273},
  pages   = {13--26},
  doi     = {10.1017/jog.2022.41},
}
```
{% endraw %}

</div>

<div class="cite-entry" data-key="Jouvet2021" markdown>

> Jouvet, G., Cordonnier, G., Kim, B., Lüthi, M., Vieli, A., & Aschwanden, A. (2022). **Deep learning speeds up ice flow modelling by several orders of magnitude.** *Journal of Glaciology*, 68(270), 651–664. [doi:10.1017/jog.2021.120](https://doi.org/10.1017/jog.2021.120)

{% raw %}
```bibtex
@article{Jouvet2021,
  title   = {Deep learning speeds up ice flow modelling by several orders of magnitude},
  author  = {Jouvet, Guillaume and Cordonnier, Guillaume and Kim, Byungsoo
             and L{\"u}thi, Martin and Vieli, Andreas and Aschwanden, Andy},
  journal = {Journal of Glaciology},
  year    = {2022},
  volume  = {68},
  number  = {270},
  pages   = {651--664},
  doi     = {10.1017/jog.2021.120},
}
```
{% endraw %}

</div>

### Code version

To cite the exact version of the code, use its Zenodo archive: [doi:10.5281/zenodo.23398787](https://doi.org/10.5281/zenodo.23398787) points to the latest release, and the Zenodo page lists every version with its own DOI. Each run writes the version of IGM it used to the file version.txt, in its output folder.
