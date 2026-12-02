/* 水師 SHUISHI — 交互与外观设置
   所有偏好存 localStorage，刷新后保持；无后端。 */
(function () {
  "use strict";

  var KEY = "shuishi:prefs:v1";
  var DEFAULTS = {
    preset: "editorial",
    theme: "auto",
    accent: "auto",
    width: "normal",
    view: "cards",
    motion: "on"
  };
  var ALLOWED = {
    preset: ["editorial", "minimal", "terminal"],
    theme: ["auto", "light", "dark"],
    accent: ["auto", "vermilion", "indigo", "moss", "plum"],
    width: ["narrow", "normal", "wide"],
    view: ["cards", "list"],
    motion: ["on", "off"]
  };

  var root = document.documentElement;
  var state = loadPrefs();

  function loadPrefs() {
    var value = Object.assign({}, DEFAULTS);
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      Object.keys(ALLOWED).forEach(function (key) {
        if (ALLOWED[key].indexOf(saved[key]) !== -1) value[key] = saved[key];
      });
    } catch (err) {
      /* 忽略损坏的本地数据 */
    }
    return value;
  }

  function savePrefs() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      /* 隐私模式下可能写不进去，不影响本次使用 */
    }
  }

  function applyPrefs() {
    root.dataset.preset = state.preset;
    root.dataset.theme = state.theme;
    root.dataset.accent = state.accent;
    root.dataset.width = state.width;
    root.dataset.view = state.view;
    root.dataset.motion = state.motion;
  }

  applyPrefs();

  /* ---------- 构建外观面板 ---------- */

  var PRESETS = [
    { id: "editorial", name: "杂志", desc: "衬线标题 · 暖纸色" },
    { id: "minimal", name: "极简", desc: "无衬线 · 细线留白" },
    { id: "terminal", name: "终端", desc: "等宽字 · 方角密排" }
  ];

  var presetButtons = PRESETS.map(function (preset) {
    return (
      '<button type="button" class="preset" data-set="preset" data-value="' + preset.id + '">' +
        '<span class="mini" aria-hidden="true"></span>' +
        '<span class="p-name">' + preset.name + "</span>" +
        '<span class="p-desc">' + preset.desc + "</span>" +
      "</button>"
    );
  }).join("");

  function segment(set, options) {
    return options.map(function (option) {
      return (
        '<button type="button" data-set="' + set + '" data-value="' + option.value + '">' +
          option.label +
        "</button>"
      );
    }).join("");
  }

  var ACCENTS = [
    { value: "auto", label: "跟随版式", color: "" },
    { value: "vermilion", label: "朱砂", color: "#b23a1b" },
    { value: "indigo", label: "靛青", color: "#3355c4" },
    { value: "moss", label: "苔绿", color: "#3f6b4a" },
    { value: "plum", label: "梅紫", color: "#7b3f68" }
  ];

  var swatches = ACCENTS.map(function (accent) {
    var style = accent.color ? ' style="--sw: ' + accent.color + '"' : "";
    return (
      '<button type="button" class="swatch" data-set="accent" data-value="' + accent.value + '"' +
        ' title="' + accent.label + '" aria-label="' + accent.label + '"' + style + "></button>"
    );
  }).join("");

  var gearIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="3"></circle>' +
      '<path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path>' +
    "</svg>";

  var dialog = document.createElement("dialog");
  dialog.className = "prefs";
  dialog.id = "prefs";
  dialog.setAttribute("aria-labelledby", "prefs-title");
  dialog.innerHTML = [
    '<div class="prefs-head">',
      '<div><p class="eyebrow">APPEARANCE</p><h2 id="prefs-title">外观与布局</h2></div>',
      '<button type="button" class="icon-btn" data-close aria-label="关闭">×</button>',
    "</div>",
    '<div class="prefs-body">',
      '<div class="pref-group"><p class="pref-label">版式</p><div class="pref-options">' + presetButtons + "</div></div>",
      '<div class="pref-group"><p class="pref-label">明暗</p><div class="seg">' + segment("theme", [
        { value: "auto", label: "跟随系统" },
        { value: "light", label: "浅色" },
        { value: "dark", label: "深色" }
      ]) + "</div></div>",
      '<div class="pref-group"><p class="pref-label">强调色</p><div class="pref-options">' + swatches + "</div></div>",
      '<div class="pref-group"><p class="pref-label">内容宽度</p><div class="seg">' + segment("width", [
        { value: "narrow", label: "窄" },
        { value: "normal", label: "标准" },
        { value: "wide", label: "宽" }
      ]) + "</div></div>",
      '<div class="pref-group"><p class="pref-label">文章视图</p><div class="seg">' + segment("view", [
        { value: "cards", label: "卡片" },
        { value: "list", label: "列表" }
      ]) + "</div></div>",
      '<div class="pref-group"><p class="pref-label">动效</p><div class="seg">' + segment("motion", [
        { value: "on", label: "开启" },
        { value: "off", label: "关闭" }
      ]) + "</div></div>",
    "</div>",
    '<div class="prefs-foot">',
      '<button type="button" class="link-btn" data-reset>恢复默认</button>',
      '<button type="button" class="btn btn-primary" data-close>完成</button>',
    "</div>"
  ].join("");
  document.body.appendChild(dialog);

  var fab = document.createElement("button");
  fab.type = "button";
  fab.className = "fab";
  fab.setAttribute("data-prefs-open", "");
  fab.setAttribute("aria-label", "外观与布局设置");
  fab.innerHTML = gearIcon + "<span>外观</span>";
  document.body.appendChild(fab);

  function syncControls() {
    dialog.querySelectorAll("[data-set]").forEach(function (button) {
      var on = state[button.dataset.set] === button.dataset.value;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("[data-view-set]").forEach(function (button) {
      var on = button.dataset.viewSet === state.view;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function openPrefs() {
    syncControls();
    if (!dialog.open) dialog.showModal();
  }

  document.querySelectorAll("[data-prefs-open]").forEach(function (button) {
    button.addEventListener("click", openPrefs);
  });

  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    if (event.target.closest("[data-close]")) {
      dialog.close();
      return;
    }
    var setter = event.target.closest("[data-set]");
    if (setter) {
      state[setter.dataset.set] = setter.dataset.value;
      applyPrefs();
      savePrefs();
      syncControls();
      return;
    }
    if (event.target.closest("[data-reset]")) {
      state = Object.assign({}, DEFAULTS);
      applyPrefs();
      savePrefs();
      syncControls();
    }
  });

  /* ---------- 移动端导航 ---------- */

  var navToggle = document.querySelector("#nav-toggle");
  if (navToggle) {
    navToggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.querySelectorAll("#nav a").forEach(function (link) {
      link.addEventListener("click", function () {
        document.body.classList.remove("nav-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- 文章页：搜索、标签、展开 ---------- */

  var articleList = document.querySelector("#article-list");
  if (articleList) {
    var cards = Array.prototype.slice.call(articleList.querySelectorAll(".article-card"));
    var search = document.querySelector("#article-search");
    var count = document.querySelector("#article-count");
    var empty = document.querySelector("#article-empty");
    var chips = Array.prototype.slice.call(document.querySelectorAll("#article-tags [data-tag]"));
    var activeTag = "all";

    var filterArticles = function () {
      var query = (search && search.value ? search.value : "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var tags = (card.dataset.tags || "").split(" ");
        var matchTag = activeTag === "all" || tags.indexOf(activeTag) !== -1;
        var matchText = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
        var visible = matchTag && matchText;
        card.hidden = !visible;
        if (visible) shown += 1;
      });
      if (count) count.textContent = shown + " 篇";
      if (empty) empty.hidden = shown > 0;
    };

    if (search) search.addEventListener("input", filterArticles);

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.dataset.tag;
        chips.forEach(function (other) {
          other.classList.toggle("is-on", other === chip);
        });
        filterArticles();
      });
    });

    articleList.addEventListener("click", function (event) {
      var button = event.target.closest("[data-expand]");
      if (!button) return;
      var card = button.closest(".article-card");
      var body = card.querySelector(".a-body");
      var opening = body.hidden;
      body.hidden = !opening;
      button.textContent = opening ? "收起" : "阅读全文";
      button.setAttribute("aria-expanded", opening ? "true" : "false");
    });

    var openFromHash = function () {
      if (!window.location.hash) return;
      var target;
      try {
        target = document.querySelector(window.location.hash);
      } catch (err) {
        return;
      }
      if (!target || !target.classList.contains("article-card")) return;
      var body = target.querySelector(".a-body");
      var button = target.querySelector("[data-expand]");
      if (body && body.hidden && button) button.click();
    };

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
  }

  /* ---------- 文章视图切换（工具条 + 面板共用） ---------- */

  document.querySelectorAll("[data-view-set]").forEach(function (button) {
    button.addEventListener("click", function () {
      state.view = button.dataset.viewSet;
      applyPrefs();
      savePrefs();
      syncControls();
    });
  });

  /* ---------- 年份 ---------- */

  document.querySelectorAll("[data-year]").forEach(function (node) {
    node.textContent = String(new Date().getFullYear());
  });

  syncControls();
})();


/* 让 logs.html#changelog 这类深链接在内容渲染后仍然能定位 */
(function () {
  function jumpToHash() {
    if (!location.hash) return;
    var id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }
    var target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "auto", block: "start" });
  }
  window.addEventListener("load", function () {
    setTimeout(jumpToHash, 120);
  });
})();
