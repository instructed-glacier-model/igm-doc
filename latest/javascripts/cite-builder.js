// Citation builder of the "Citing IGM" page: the ticked features of #cite-tree select papers,
// listed with their BibTeX entries read from the .cite-entry blocks of the page.
(function () {
  "use strict";

  // Keys of the ticked boxes (each data-cite holds one or more space-separated keys), once each, in page order.
  function citeKeys(values, order) {
    var wanted = {};
    values.forEach(function (value) {
      value.split(/\s+/).forEach(function (key) {
        if (key) {
          wanted[key] = true;
        }
      });
    });
    var keys = order.filter(function (key) {
      return wanted[key];
    });
    Object.keys(wanted).forEach(function (key) {
      if (keys.indexOf(key) < 0) {
        keys.push(key);
      }
    });
    return keys;
  }

  if (typeof document === "undefined") {
    globalThis.igmCiteKeys = citeKeys;
    return;
  }

  function readEntries() {
    var entries = {};
    var order = [];
    document.querySelectorAll(".cite-entry[data-key]").forEach(function (block) {
      var key = block.getAttribute("data-key");
      var ref = block.querySelector("blockquote p");
      var bib = block.querySelector("pre code");
      if (ref && bib) {
        entries[key] = { ref: ref.innerHTML, bib: bib.textContent.trim() };
        order.push(key);
      }
    });
    return { entries: entries, order: order };
  }

  // Copy text to the clipboard, then show "Copied" on the button for a moment.
  function copyText(text, button) {
    var label = button.textContent;
    var done = function () {
      button.textContent = "Copied";
      setTimeout(function () {
        button.textContent = label;
      }, 1500);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done);
    } else {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "absolute";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      done();
    }
  }

  // The list of papers shows the references only: their BibTeX blocks feed the tree (shown without JavaScript).
  function hideEntryBibtex() {
    document.querySelectorAll(".cite-entry[data-key]").forEach(function (block) {
      block.classList.add("cite-entry--compact");
    });
  }

  function init() {
    var tree = document.getElementById("cite-tree");
    if (!tree || tree.getAttribute("data-ready")) {
      return;
    }
    tree.setAttribute("data-ready", "1");
    var data = readEntries();
    hideEntryBibtex();
    var list = tree.querySelector(".cite-list");
    var count = tree.querySelector(".cite-count");
    var code = tree.querySelector(".cite-bib code");
    var copyButton = tree.querySelector(".cite-copy");
    var downloadButton = tree.querySelector(".cite-download");

    function bibtex() {
      return code.textContent;
    }

    function update() {
      var values = [];
      tree.querySelectorAll("input[data-cite]:checked").forEach(function (box) {
        values.push(box.getAttribute("data-cite"));
      });
      var keys = citeKeys(values, data.order).filter(function (key) {
        return data.entries[key];
      });
      list.innerHTML = keys
        .map(function (key) {
          return "<li>" + data.entries[key].ref + "</li>";
        })
        .join("");
      count.textContent = String(keys.length);
      code.textContent = keys
        .map(function (key) {
          return data.entries[key].bib;
        })
        .join("\n\n");
    }

    tree.addEventListener("change", update);

    copyButton.addEventListener("click", function () {
      copyText(bibtex(), copyButton);
    });

    downloadButton.addEventListener("click", function () {
      var url = URL.createObjectURL(new Blob([bibtex() + "\n"], { type: "application/x-bibtex" }));
      var link = document.createElement("a");
      link.href = url;
      link.download = "igm-references.bib";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    });

    update();
  }

  // init runs once per page: on load, and on Material's page events if instant navigation is on
  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(init);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
