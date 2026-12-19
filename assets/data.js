(function () {
  "use strict";

  var PAGE_SIZE = 24;

  // 只加载本地缓存的海报（assets/posters/…）；外链图床可能防盗链或不可达。
  var SHOW_COVERS = true;

  var TABS = {
    anime: {
      file: "data/anime.json",
      kind: "anime",
      sorts: [
        { value: "year-asc", label: "年份：早 → 晚" },
        { value: "score-desc", label: "评分：高 → 低" },
        { value: "votes-desc", label: "评价人数：多 → 少" },
      ],
    },
    "bilibili:blender": {
      file: "data/bilibili.json",
      kind: "bilibili",
      topic: "blender",
      sorts: [
        { value: "play-desc", label: "播放：高 → 低" },
        { value: "year-desc", label: "发布：新 → 旧" },
      ],
    },
    "bilibili:stm32": {
      file: "data/bilibili.json",
      kind: "bilibili",
      topic: "stm32",
      sorts: [
        { value: "play-desc", label: "播放：高 → 低" },
        { value: "year-desc", label: "发布：新 → 旧" },
      ],
    },
    douban: {
      file: "data/douban.json",
      kind: "douban",
      sorts: [
        { value: "rank-asc", label: "排名：1 → 250" },
        { value: "score-desc", label: "评分：高 → 低" },
      ],
    },
  };

  var state = { tab: "anime", query: "", sort: "year-asc", page: 1 };
  var cache = {};
  var current = [];
  var currentKind = "anime";

  var $ = function (id) {
    return document.getElementById(id);
  };

  var fmt = function (n) {
    return Number(n || 0).toLocaleString("zh-CN");
  };

  var playLabel = function (n) {
    var value = Number(n || 0);
    if (value >= 100000000) return (value / 100000000).toFixed(1).replace(/\.0$/, "") + " 亿";
    if (value >= 10000) return (value / 10000).toFixed(1).replace(/\.0$/, "") + " 万";
    return fmt(value);
  };

  var text = function (value) {
    return String(value == null ? "" : value).trim();
  };

  var setText = function (id, value) {
    var node = $(id);
    if (node) node.textContent = value;
  };

  var tabFromHash = function () {
    var hash = window.location.hash.replace("#", "");
    if (hash === "bilibili") return "bilibili:blender";
    return TABS[hash] ? hash : "anime";
  };

  fetch("data/index.json?v=" + Date.now(), { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (index) {
      var totals = index.totals || {};
      setText("data-total", fmt(totals.items));
      setText("data-anime", fmt(totals.anime));
      setText("data-bili", fmt(totals.bilibili));
      setText("data-douban", fmt(totals.douban));
      setText("data-updated", index.generated_at ? new Date(index.generated_at).toLocaleString("zh-CN", { hour12: false }) : "—");

      var datasets = {};
      (index.datasets || []).forEach(function (dataset) {
        datasets[dataset.key] = dataset;
      });

      setText("tab-anime", fmt(datasets.anime && datasets.anime.count));
      setText("tab-douban", fmt(datasets.douban && datasets.douban.count));

      var bili = datasets.bilibili || { topics: [] };
      (bili.topics || []).forEach(function (topic) {
        setText("tab-" + topic.key, fmt(topic.count));
      });

      state.tab = tabFromHash();
      selectTab(state.tab, false);
    })
    .catch(function (err) {
      setText("data-count", "数据读取失败：" + err.message);
      var grid = $("data-grid");
      if (grid) grid.innerHTML = '<p class="data-empty">读取 data/index.json 失败，请通过本地 HTTP 服务打开本站。</p>';
    });

  function selectTab(tab, updateHash) {
    if (!TABS[tab]) return;
    state.tab = tab;
    state.page = 1;
    state.query = "";
    var search = $("data-search");
    if (search) search.value = "";

    var config = TABS[tab];
    currentKind = config.kind;
    state.sort = config.sorts[0].value;

    document.querySelectorAll("[data-tab]").forEach(function (button) {
      var on = button.dataset.tab === tab;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-selected", on ? "true" : "false");
    });

    var select = $("data-sort");
    if (select) {
      select.replaceChildren.apply(select, config.sorts.map(function (option) {
        var node = document.createElement("option");
        node.value = option.value;
        node.textContent = option.label;
        return node;
      }));
      select.value = state.sort;
    }

    if (updateHash !== false) {
      var hash = tab.indexOf("bilibili:") === 0 ? "#bilibili" : "#" + tab;
      history.replaceState(null, "", hash);
    }

    if (cache[config.file]) {
      applyDataset(cache[config.file]);
      return;
    }

    setText("data-count", "读取中…");
    fetch(config.file + "?v=" + Date.now(), { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        cache[config.file] = data;
        applyDataset(data);
      })
      .catch(function (err) {
        current = [];
        setText("data-count", "读取失败：" + err.message);
        render();
      });
  }

  function applyDataset(data) {
    var config = TABS[state.tab];
    if (config.kind === "bilibili") {
      var topic = (data.topics || []).filter(function (item) {
        return item.key === config.topic;
      })[0];
      current = topic ? topic.items : [];
    } else {
      current = data.items || [];
    }
    render();
  }

  function filtered() {
    var query = state.query.trim().toLowerCase();
    if (!query) return current.slice();
    return current.filter(function (item) {
      var extra = item.extra || {};
      var haystack = [
        item.title,
        item.subtitle,
        extra.original,
        extra.author,
        extra.director,
        extra.quote,
        (extra.tags || []).join(" "),
        (extra.genres || []).join(" "),
        (extra.countries || []).join(" "),
        extra.platform,
      ].join(" ").toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
  }

  function sorted(items) {
    var list = items.slice();
    if (currentKind === "anime") {
      if (state.sort === "score-desc") list.sort(function (a, b) { return b.score - a.score; });
      else if (state.sort === "votes-desc") list.sort(function (a, b) { return (b.extra.votes || 0) - (a.extra.votes || 0); });
      else list.sort(function (a, b) { return a.year - b.year || b.score - a.score; });
    } else if (currentKind === "bilibili") {
      if (state.sort === "year-desc") list.sort(function (a, b) { return b.year - a.year || (b.extra.play || 0) - (a.extra.play || 0); });
      else list.sort(function (a, b) { return (b.extra.play || 0) - (a.extra.play || 0); });
    } else {
      if (state.sort === "score-desc") list.sort(function (a, b) { return b.score - a.score; });
      else list.sort(function (a, b) { return (a.extra.rank || 9999) - (b.extra.rank || 9999); });
    }
    return list;
  }

  function render() {
    var items = sorted(filtered());
    var pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * PAGE_SIZE;
    var pageItems = items.slice(start, start + PAGE_SIZE);

    var grid = $("data-grid");
    if (grid) grid.replaceChildren.apply(grid, pageItems.map(card));

    setText("data-count", "显示 " + items.length.toLocaleString("zh-CN") + " 条 · 第 " + state.page + " / " + pages + " 页");

    var empty = $("data-empty");
    if (empty) empty.hidden = items.length > 0;

    renderPager(pages);
  }

  function renderPager(pages) {
    var pager = $("data-pager");
    if (!pager) return;
    var prev = document.createElement("button");
    prev.type = "button";
    prev.textContent = "← 上一页";
    prev.disabled = state.page <= 1;
    prev.addEventListener("click", function () {
      state.page -= 1;
      render();
      scrollToGrid();
    });

    var info = document.createElement("span");
    info.className = "pager-info";
    info.textContent = state.page + " / " + pages;

    var next = document.createElement("button");
    next.type = "button";
    next.textContent = "下一页 →";
    next.disabled = state.page >= pages;
    next.addEventListener("click", function () {
      state.page += 1;
      render();
      scrollToGrid();
    });

    var jump = document.createElement("span");
    jump.className = "pager-jump";
    var jumpLabel = document.createElement("span");
    jumpLabel.textContent = "跳到";
    var jumpInput = document.createElement("input");
    jumpInput.type = "number";
    jumpInput.min = "1";
    jumpInput.max = String(pages);
    jumpInput.value = String(state.page);
    jumpInput.setAttribute("aria-label", "跳转到第几页");
    var jumpButton = document.createElement("button");
    jumpButton.type = "button";
    jumpButton.textContent = "跳转";
    var jumpTo = function () {
      var target = parseInt(jumpInput.value, 10);
      if (!Number.isFinite(target)) {
        jumpInput.value = String(state.page);
        return;
      }
      state.page = Math.min(pages, Math.max(1, target));
      render();
      scrollToGrid();
    };
    jumpButton.addEventListener("click", jumpTo);
    jumpInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        jumpTo();
      }
    });
    jump.append(jumpLabel, jumpInput, jumpButton);

    pager.replaceChildren(prev, info, next, jump);
  }

  function scrollToGrid() {
    var grid = $("data-grid");
    if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function card(item) {
    var extra = item.extra || {};
    var config = TABS[state.tab];
    var link = document.createElement("a");
    link.className = "data-card" + (config.kind === "bilibili" ? " video" : "");
    link.href = item.url || (config.kind === "anime" ? "https://bgm.lat/subject/" + item.id : "#");
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    var cover = document.createElement("div");
    cover.className = "data-cover";

    var hue = 0;
    var key = String(item.id || item.title || "");
    for (var i = 0; i < key.length; i += 1) {
      hue = (hue * 31 + key.charCodeAt(i)) % 360;
    }
    cover.style.setProperty("--h", String(hue));

    var art = document.createElement("div");
    art.className = "cover-art";
    var letter = document.createElement("span");
    letter.className = "cover-letter";
    letter.textContent = (item.title || "?").trim().charAt(0);
    var label = document.createElement("span");
    label.className = "cover-label";
    if (config.kind === "anime") {
      label.textContent = "BANGUMI · " + (item.year || "—");
    } else if (config.kind === "bilibili") {
      label.textContent = "BILIBILI · " + (extra.published || item.year || "—");
    } else {
      label.textContent = "DOUBAN · TOP " + (extra.rank || "—");
    }
    art.append(letter, label);
    cover.appendChild(art);

    var localCover = item.cover && (item.cover.indexOf("assets/posters/") === 0 || item.cover.indexOf("data:image/") === 0);
    var remoteCover = item.cover && (
      item.cover.indexOf("https://lain.fxbgm.tv/") === 0 ||
      /^https:\/\/i\d+\.hdslb\.com\//.test(item.cover)
    );
    if (SHOW_COVERS && (localCover || remoteCover)) {
      var img = document.createElement("img");
      img.src = item.cover + (item.cover.indexOf("assets/posters/") === 0 ? "?v=20261219" : "");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        cover.classList.add("no-img");
      });
      cover.appendChild(img);
    } else {
      cover.classList.add("no-img");
    }

    if (config.kind !== "bilibili" && item.score > 0) {
      var score = document.createElement("span");
      score.className = "data-score";
      score.textContent = Number(item.score).toFixed(1);
      cover.appendChild(score);
    }

    var body = document.createElement("div");
    body.className = "data-body";

    var kicker = document.createElement("p");
    kicker.className = "data-kicker";
    if (config.kind === "anime") {
      kicker.textContent = (item.year || "—") + " · " + (extra.platform || "动画");
    } else if (config.kind === "bilibili") {
      kicker.textContent = "B站 · " + (extra.published || item.year || "—");
    } else {
      kicker.textContent = "TOP " + (extra.rank || "—") + " · " + (item.year || "—");
    }

    var title = document.createElement("h2");
    title.textContent = item.title;

    var sub = document.createElement("p");
    sub.className = "data-sub";
    if (config.kind === "anime") {
      sub.textContent = (extra.tags || []).slice(0, 3).join(" / ") || item.subtitle || "";
    } else if (config.kind === "bilibili") {
      sub.textContent = (extra.author || "未知 UP 主") + " · " + playLabel(extra.play) + " 播放 · " + (extra.duration || "");
    } else {
      var countries = (extra.countries || []).join(" / ");
      var genres = (extra.genres || []).join(" ");
      sub.textContent = [countries, genres].filter(Boolean).join(" · ") || item.subtitle || "";
    }

    var tags = document.createElement("div");
    tags.className = "data-tags";
    var tagList = (extra.tags || []).slice(0, 3);
    tagList.forEach(function (name) {
      var tag = document.createElement("span");
      tag.textContent = name;
      tags.appendChild(tag);
    });

    body.append(kicker, title, sub);
    if (config.kind === "douban" && extra.quote) {
      var quote = document.createElement("p");
      quote.className = "data-quote";
      quote.textContent = "“" + extra.quote + "”";
      body.appendChild(quote);
    }
    if (tagList.length) body.appendChild(tags);

    link.append(cover, body);
    return link;
  }

  var search = $("data-search");
  if (search) {
    search.addEventListener("input", function () {
      state.query = search.value;
      state.page = 1;
      render();
    });
  }

  var select = $("data-sort");
  if (select) {
    select.addEventListener("change", function () {
      state.sort = select.value;
      state.page = 1;
      render();
    });
  }

  document.querySelectorAll("[data-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      selectTab(button.dataset.tab, true);
    });
  });

  window.addEventListener("hashchange", function () {
    var tab = tabFromHash();
    if (tab !== state.tab) selectTab(tab, false);
  });
})();
