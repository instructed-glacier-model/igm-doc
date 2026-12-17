"""MkDocs build hooks for IGM documentation."""

import re
import subprocess
import sys
from pathlib import Path


def on_pre_build(config, **kwargs):
    """Regenerate the dependency graph HTML before each build."""
    script = Path(__file__).parent / "process_dependency_viz.py"
    subprocess.run(
        [sys.executable, str(script)], check=True, cwd=str(Path(__file__).parent)
    )


# Unicode superscripts (m yr⁻¹, km³) are not in the web fonts of the site: write them as <sup> with a
# true minus sign, as the units of the parameter tables, outside code, math, SVG and tag attributes.
_SUPERSCRIPT_DIGITS = str.maketrans("⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹", "\u2212+0123456789")
_PROTECTED = re.compile(
    r"(<pre\b.*?</pre>|<code\b.*?</code>|<script\b.*?</script>|<style\b.*?</style>|<svg\b.*?</svg>"
    r"|<(?:span|div) class=\"arithmatex\">.*?</(?:span|div)>|<[^>]+>)",
    re.S,
)
_SUPERSCRIPT_RUN = re.compile("[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+")

# Pandoc keeps the BibTeX page ranges (185--202) and escapes the underscores of DOI link texts.
_FOOTNOTES = re.compile(r'<div class="footnote">.*?</div>', re.S)
_PAGE_RANGE = re.compile(r"(\d)--(\d)")


def _clean_references(match: re.Match) -> str:
    """Write the page ranges of a reference list with an en dash, and unescape its underscores."""
    return _PAGE_RANGE.sub("\\1\u2013\\2", match.group(0)).replace("\\_", "_")


def on_page_content(html, page, config, files):
    """Write the Unicode superscripts of the page text as <sup> elements, and clean the reference lists."""
    parts = _PROTECTED.split(html)
    for i in range(0, len(parts), 2):
        parts[i] = _SUPERSCRIPT_RUN.sub(
            lambda m: "<sup>" + m.group(0).translate(_SUPERSCRIPT_DIGITS) + "</sup>",
            parts[i],
        )
    return _FOOTNOTES.sub(_clean_references, "".join(parts))
