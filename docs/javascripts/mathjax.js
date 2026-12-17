window.MathJax = {
	loader: {
	  load: ["[tex]/boldsymbol"]
	},
	tex: {
	  packages: { "[+]": ["boldsymbol"] },
	  inlineMath: [["\\(", "\\)"]],
	  displayMath: [["\\[", "\\]"]],
	  processEscapes: true,
	  processEnvironments: true
	},
	output: {
	  // Fira math, the same family as the text (Fira Sans) and the code (Fira Code)
	  font: "mathjax-fira"
	},
	options: {
	  ignoreHtmlClass: ".*|",
	  processHtmlClass: "arithmatex"
	}
  };
  
  // On a page change (instant navigation), typeset the new page; on the first load, MathJax does it itself.
document$.subscribe(() => {
	if (!window.MathJax || !MathJax.startup || !MathJax.startup.output) {
		return
	}
	MathJax.startup.output.clearCache()
	MathJax.typesetClear()
	MathJax.texReset()
	MathJax.typesetPromise()
})
