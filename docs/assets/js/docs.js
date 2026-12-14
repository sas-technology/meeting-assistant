// Docs site behaviour: the "On this page" list, search and the phone menu.
// Plain script, no dependencies. Styling comes from the SAS design system classes.
(function () {
  "use strict";

  // On this page: link every h2 and h3 in the article.
  var toc = document.getElementById("toc");
  var article = document.querySelector("main .prose");
  if (toc && article) {
    var heads = article.querySelectorAll("h2[id], h3[id]");
    if (heads.length < 2) {
      var rail = toc.closest(".rail");
      if (rail) rail.hidden = true;
      var shell = document.querySelector(".shell");
      if (shell) shell.classList.add("no-rail");
    } else {
      heads.forEach(function (h) {
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = h.textContent;
        if (h.tagName === "H3") a.className = "toc-sub";
        toc.appendChild(a);
      });
      if ("IntersectionObserver" in window) {
        var links = toc.querySelectorAll("a");
        var io = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (e) {
              if (!e.isIntersecting) return;
              links.forEach(function (l) {
                l.toggleAttribute(
                  "aria-current",
                  l.getAttribute("href") === "#" + e.target.id,
                );
              });
            });
          },
          { rootMargin: "0px 0px -70% 0px" },
        );
        heads.forEach(function (h) {
          io.observe(h);
        });
      }
    }
  }

  // Phone menu: show and hide the sidebar.
  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("docs-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    });
  }

  // Search: a small client-side index built by search.json.
  var input = document.getElementById("docs-search");
  if (!input) return;
  var box = document.getElementById("docs-results");
  var list = box.querySelector(".result-list");
  var empty = box.querySelector(".result-empty");
  var clear = input.parentNode.querySelector(".search-clear");
  var index = null;
  var active = -1;

  function load() {
    if (index) return Promise.resolve(index);
    return fetch(input.getAttribute("data-index"))
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        var decode = document.createElement("textarea");
        data.forEach(function (p) {
          decode.innerHTML = p.text;
          p.text = decode.value;
        });
        index = data;
        return data;
      })
      .catch(function () {
        index = [];
        return index;
      });
  }

  function snippet(text, q) {
    var low = text.toLowerCase();
    var i = low.indexOf(q);
    if (i < 0) i = low.indexOf(q.split(" ")[0]);
    if (i < 0) return text.slice(0, 90) + "…";
    var start = Math.max(0, i - 40);
    return (start ? "…" : "") + text.slice(start, i + 60) + "…";
  }

  function render(q) {
    list.innerHTML = "";
    active = -1;
    if (!q) {
      box.hidden = true;
      return;
    }
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hits = index
      .map(function (p) {
        var title = p.title.toLowerCase();
        var text = p.text.toLowerCase();
        var score = 0;
        for (var k = 0; k < words.length; k++) {
          var inTitle = title.indexOf(words[k]) >= 0;
          var count = text.split(words[k]).length - 1;
          if (!inTitle && !count) return null;
          score += (inTitle ? 20 : 0) + Math.min(count, 10);
        }
        if (words.length > 1 && text.indexOf(words.join(" ")) >= 0) score += 15;
        return { page: p, score: score };
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return b.score - a.score;
      })
      .slice(0, 8);
    hits.forEach(function (h, n) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.className = "result-item";
      a.href = h.page.url;
      a.id = "docs-result-" + n;
      a.setAttribute("role", "option");
      a.textContent = h.page.title;
      var sub = document.createElement("span");
      sub.className = "result-sub";
      sub.textContent =
        h.page.section + " · " + snippet(h.page.text, words.join(" "));
      a.appendChild(sub);
      li.appendChild(a);
      list.appendChild(li);
    });
    empty.hidden = hits.length > 0;
    box.hidden = false;
  }

  function move(step) {
    var items = list.querySelectorAll(".result-item");
    if (!items.length) return;
    if (active >= 0) items[active].removeAttribute("data-active");
    active = (active + step + items.length) % items.length;
    items[active].setAttribute("data-active", "");
    input.setAttribute("aria-activedescendant", items[active].id);
  }

  input.addEventListener("input", function () {
    var q = input.value.trim();
    load().then(function () {
      render(q);
    });
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      list.querySelectorAll(".result-item")[active].click();
    } else if (e.key === "Escape") {
      input.value = "";
      render("");
    }
  });
  clear.addEventListener("click", function () {
    input.value = "";
    render("");
    input.focus();
  });
  document.addEventListener("click", function (e) {
    if (!input.parentNode.contains(e.target)) box.hidden = true;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input) {
      e.preventDefault();
      input.focus();
    }
  });
})();

(function () {
  var btn = document.getElementById("theme-toggle");
  if (!btn) return;
  btn.addEventListener("click", function () {
    var root = document.documentElement;
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch (e) {}
  });
})();
