(function () {
  "use strict";

  var FILES = {
    anime: { file: "data/anime-log.json", label: "动画", title: "动画日志" },
    movie: { file: "data/movie-log.json", label: "电影", title: "电影日志" },
  };
  var ANIME_ALIASES = {
    "唐老鸭从军记2": "The Vanishing Private",
    "唐老鸭从军记 2": "The Vanishing Private",
    "消失的士兵": "The Vanishing Private",
    "电影少女": "電影少女",
    "电影少女 OVA": "電影少女",
    "Video Girl Ai": "電影少女",
    "我的女神": "ああっ女神さまっ",
    "我的女神 OVA": "ああっ女神さまっ OVA",
    "我的女神OVA": "ああっ女神さまっ OVA",
    "幸运女神": "ああっ女神さまっ",
    "幸运女神 OVA": "ああっ女神さまっ OVA",
    "Ah! My Goddess": "ああっ女神さまっ",
    "Ah! My Goddess OVA": "ああっ女神さまっ OVA",
  };
  var OMDB_ALIASES = {
    "烟花": "Fireworks, Should We See It from the Side or the Bottom?",
    "岩井俊二烟花": "Fireworks, Should We See It from the Side or the Bottom?",
    "岩井俊二 烟花": "Fireworks, Should We See It from the Side or the Bottom?",
  };
  var MOVIE_ALIASES = {
    "石榴的颜色": "The Color of Pomegranates",
    "卡宾枪手": "The Carabineers",
    "海外特派员": "Foreign Correspondent",
    "岩井俊二烟花": "烟花",
    "岩井俊二 烟花": "烟花",
  };
  var PEOPLE_IDS = {
    "黑泽明": "1054529",
    "Akira Kurosawa": "1054529",
    "昆汀": "1054444",
    "昆汀·塔伦蒂诺": "1054444",
    "Quentin Tarantino": "1054444",
    "高仓健": "1007153",
    "Ken Takakura": "1007153",
    "岩井俊二": "1005064",
    "Shunji Iwai": "1005064",
    "汤姆·汉克斯": "1054450",
    "Tom Hanks": "1054450",
    "周星驰": "27253787",
    "周星星": "27253787",
    "Stephen Chow": "27253787",
  };
  var PERSON_ALIASES = {
    "金敏": "今敏",
    "satoshi kon": "今敏",
    "希区柯克": "Alfred Hitchcock",
    "阿尔弗雷德·希区柯克": "Alfred Hitchcock",
    "希区考克": "Alfred Hitchcock",
    "戈达尔": "Jean-Luc Godard",
    "让-吕克·戈达尔": "Jean-Luc Godard",
    "帕拉杰诺夫": "Sergei Parajanov",
    "谢尔盖·帕拉杰诺夫": "Sergei Parajanov",
    "岩井俊二": "Shunji Iwai",
    "新海诚": "新海誠",
    "新海城": "新海誠",
    "宫崎骏": "宮崎駿",
    "宫崎俊": "宮崎駿",
    "高畑勋": "高畑勲",
  };
  var state = {
    type: "anime",
    data: { anime: [], movie: [] },
    editing: -1,
    dirty: { anime: false, movie: false },
    query: "",
  };

  var $ = function (id) { return document.getElementById(id); };
  var form = $("entry-form");
  var listEl = $("editor-list");
  var listCount = $("list-count");
  var listSearch = $("list-search");
  var entryStatus = $("entry-status");
  var searchStatus = $("search-status");
  var publishStatus = $("publish-status");
  var formTitle = $("form-title");
  var formMode = $("form-mode");
  var deleteBtn = $("delete-entry");
  var tokenInput = $("gh-token");
  var searchResults = $("search-results");
  var posterInput = $("f-poster");
  var posterPreview = $("poster-preview");
  var subjectCache = {};
  var rememberInput = $("remember-token");
  var draftBanner = $("draft-banner");
  var draftText = $("draft-text");
  var FORM_DRAFT_KEY = "shuishi:editor-form-draft:v1";
  var UNSAVED_KEY = "shuishi:editor-unsaved:v1";
  var draftMode = "";
  var draftData = null;
  var draftTimer = null;
  var suppressDraft = false;

  function setStatus(node, text, kind) {
    if (!node) return;
    node.textContent = text;
    node.className = "editor-status" + (kind ? " is-" + kind : "");
  }

  function escapeText(value) {
    return String(value == null ? "" : value);
  }

  function normalize(value) {
    return String(value || "")
      .replace(/[（(][^）)]*[）)]/g, "")
      .replace(/[^\w\u4e00-\u9fff]/g, "")
      .toLowerCase();
  }

  function searchKey(value) {
    return String(value || "").toLowerCase().replace(/[\s\-_/（）()·:：,，.。、]/g, "");
  }

  function searchTokens(value) {
    return String(value || "").toLowerCase().split(/[\s\-_/（）()·:：,，.。、]+/).filter(Boolean).map(searchKey);
  }

  function b64EncodeUnicode(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function formValue(id) { return $(id).value.trim(); }
  function setValue(id, value) {
    if (value !== undefined && value !== null) {
      $(id).value = value;
      if (id === "f-poster") updatePosterPreview();
    }
  }

  function updatePosterPreview() {
    if (!posterPreview) return;
    var url = posterInput ? posterInput.value.trim() : "";
    posterPreview.replaceChildren();
    posterPreview.classList.remove("is-empty");
    if (!url) {
      posterPreview.hidden = true;
      return;
    }
    var img = document.createElement("img");
    img.src = url;
    img.alt = "海报预览";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", function () {
      img.remove();
      posterPreview.classList.add("is-empty");
      posterPreview.textContent = "无预览";
    });
    posterPreview.appendChild(img);
    posterPreview.hidden = false;
  }

  function currentItems() { return state.data[state.type]; }

  function sortItems(items) {
    items.sort(function (a, b) {
      return String(b.finish || "").localeCompare(String(a.finish || ""));
    });
  }

  function switchType(type) {
    if (!FILES[type] || type === state.type) return;
    state.type = type;
    state.editing = -1;
    document.querySelectorAll("[data-editor-type]").forEach(function (button) {
      var active = button.getAttribute("data-editor-type") === type;
      button.classList.toggle("is-on", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    formTitle.textContent = "新增" + FILES[type].label;
    formMode.textContent = "新建";
    deleteBtn.hidden = true;
    $("f-title").placeholder = type === "movie" ? "电影名 / 导演 / 主演 / 豆瓣人物ID" : "作品名 / 别名 / 监督 / 公司";
    setStatus(searchStatus, type === "movie"
      ? "电影片名走豆瓣 / IMDb；导演/主演可输入名字、豆瓣人物链接或数字 ID。"
      : "动画走 Bangumi；可搜作品名、别名、监督或公司。");
    resetForm();
    renderList();
  }

  function resetForm() {
    form.reset();
    state.editing = -1;
    formTitle.textContent = "新增" + FILES[state.type].label;
    formMode.textContent = "新建";
    deleteBtn.hidden = true;
    clearSearchResults();
    updatePosterPreview();
    if (!suppressDraft) clearDraftKey(FORM_DRAFT_KEY);
    setStatus(entryStatus, "");
  }

  function readForm() {
    var score = formValue("f-score");
    var imdb = formValue("f-score-imdb");
    return {
      title: formValue("f-title"),
      alias: formValue("f-alias"),
      season: formValue("f-season"),
      finish: formValue("f-finish"),
      release: formValue("f-release"),
      poster: formValue("f-poster"),
      director: formValue("f-director"),
      studio: formValue("f-studio"),
      actor: formValue("f-actor"),
      link: formValue("f-link"),
      review: formValue("f-review"),
      score: score === "" ? "" : Number(score),
      score_imdb: imdb === "" ? "" : Number(imdb),
    };
  }

  function readDraft(key) {
    try {
      var text = localStorage.getItem(key);
      return text ? JSON.parse(text) : null;
    } catch (err) { return null; }
  }

  function writeDraft(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {}
  }

  function clearDraftKey(key) {
    try { localStorage.removeItem(key); } catch (err) {}
  }

  function formHasContent(values) {
    return ["title", "alias", "season", "finish", "release", "poster", "director", "studio", "actor", "link", "review", "score", "score_imdb"]
      .some(function (key) { return String(values[key] == null ? "" : values[key]).trim() !== ""; });
  }

  function draftEditingKey() {
    if (state.editing < 0) return null;
    var item = currentItems()[state.editing];
    return item ? { title: item.title || "", release: item.release || "" } : null;
  }

  function saveFormDraft() {
    if (suppressDraft) return;
    var values = readForm();
    if (!formHasContent(values)) {
      clearDraftKey(FORM_DRAFT_KEY);
      return;
    }
    writeDraft(FORM_DRAFT_KEY, {
      type: state.type,
      values: values,
      editing: draftEditingKey(),
      saved_at: Date.now(),
    });
  }

  function scheduleFormDraft() {
    if (suppressDraft) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveFormDraft, 350);
  }

  function saveUnsavedSnapshot() {
    if (!state.dirty.anime && !state.dirty.movie) {
      clearDraftKey(UNSAVED_KEY);
      return;
    }
    writeDraft(UNSAVED_KEY, {
      anime: state.data.anime,
      movie: state.data.movie,
      dirty: state.dirty,
      saved_at: Date.now(),
    });
  }

  function showDraftBanner(mode, data) {
    if (!draftBanner || !draftText) return;
    draftMode = mode;
    draftData = data;
    if (mode === "unsaved") {
      var an = (data.anime || []).length;
      var mv = (data.movie || []).length;
      draftText.textContent = "发现未发布的本地修改：动画 " + an + " 条、电影 " + mv + " 条。恢复后仍需点「保存到 GitHub」；直接发布会以本地列表为准。";
    } else {
      var title = data.values && data.values.title ? data.values.title : "未命名";
      var time = data.saved_at ? new Date(data.saved_at).toLocaleString("zh-CN", { hour12: false }) : "";
      draftText.textContent = "发现未保存的表单草稿：" + title + (time ? "（" + time + "）" : "") + "。恢复后可继续编辑。";
    }
    draftBanner.hidden = false;
  }

  function checkDrafts() {
    var unsaved = readDraft(UNSAVED_KEY);
    if (unsaved && (unsaved.anime || unsaved.movie)) {
      showDraftBanner("unsaved", unsaved);
      return;
    }
    var formDraft = readDraft(FORM_DRAFT_KEY);
    if (formDraft && formDraft.values && formHasContent(formDraft.values)) {
      showDraftBanner("form", formDraft);
    }
  }

  function restoreDraft() {
    if (!draftData) return;
    if (draftMode === "unsaved") {
      state.data.anime = Array.isArray(draftData.anime) ? draftData.anime : state.data.anime;
      state.data.movie = Array.isArray(draftData.movie) ? draftData.movie : state.data.movie;
      state.dirty = Object.assign({ anime: false, movie: false }, draftData.dirty || {});
      sortItems(state.data.anime);
      sortItems(state.data.movie);
      renderList();
      if (draftBanner) draftBanner.hidden = true;
      draftMode = "";
      setStatus(entryStatus, "已恢复未发布的本地修改；确认后点「保存到 GitHub」。", "warn");
      return;
    }
    var data = draftData;
    suppressDraft = true;
    if (data.type && data.type !== state.type) switchType(data.type);
    var map = {
      title: "f-title", alias: "f-alias", season: "f-season", finish: "f-finish", release: "f-release",
      poster: "f-poster", director: "f-director", studio: "f-studio", actor: "f-actor", link: "f-link",
      review: "f-review", score: "f-score", score_imdb: "f-score-imdb",
    };
    Object.keys(map).forEach(function (key) {
      setValue(map[key], data.values[key] == null ? "" : data.values[key]);
    });
    var idx = -1;
    if (data.editing && data.editing.title) {
      idx = currentItems().findIndex(function (item) {
        return item.title === data.editing.title && String(item.release || "") === String(data.editing.release || "");
      });
    }
    if (idx >= 0) {
      state.editing = idx;
      formTitle.textContent = "编辑" + FILES[state.type].label;
      formMode.textContent = "编辑中";
      deleteBtn.hidden = false;
    } else {
      state.editing = -1;
      formTitle.textContent = "新增" + FILES[state.type].label;
      formMode.textContent = "新建";
      deleteBtn.hidden = true;
    }
    updatePosterPreview();
    suppressDraft = false;
    if (draftBanner) draftBanner.hidden = true;
    draftMode = "";
    setStatus(entryStatus, "已恢复本地草稿；修改后记得保存到 GitHub。", "ok");
  }

  function discardDraft() {
    if (draftMode === "unsaved") clearDraftKey(UNSAVED_KEY);
    else if (draftMode === "form") clearDraftKey(FORM_DRAFT_KEY);
    if (draftBanner) draftBanner.hidden = true;
    draftMode = "";
    draftData = null;
    setStatus(entryStatus, "已丢弃本地草稿。", "warn");
  }

  function fillForm(item, index) {
    state.editing = index;
    formTitle.textContent = "编辑" + FILES[state.type].label;
    formMode.textContent = "编辑中";
    deleteBtn.hidden = false;
    setValue("f-title", item.title);
    setValue("f-alias", item.alias);
    setValue("f-season", item.season);
    setValue("f-finish", item.finish);
    setValue("f-release", item.release);
    setValue("f-poster", item.poster);
    setValue("f-director", item.director);
    setValue("f-studio", item.studio);
    setValue("f-actor", item.actor);
    setValue("f-link", item.link);
    setValue("f-review", item.review);
    setValue("f-score", item.score);
    setValue("f-score-imdb", item.score_imdb);
    document.querySelector(".editor-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderList() {
    var items = currentItems();
    var tokens = searchTokens(state.query);
    var rows = items.map(function (item, index) { return { item: item, index: index }; });
    if (tokens.length) {
      rows = rows.filter(function (row) {
        var text = searchKey([row.item.title, row.item.alias, row.item.review, row.item.director, row.item.studio, row.item.actor].join(" "));
        return tokens.every(function (token) { return text.indexOf(token) !== -1; });
      });
    }
    listCount.textContent = "共 " + items.length + " 条" + (tokens.length ? " · 匹配 " + rows.length : "");
    listEl.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("p");
      empty.className = "editor-empty";
      empty.textContent = query ? "没有匹配的记录。" : "还没有记录，先在上面加一条。";
      listEl.appendChild(empty);
      return;
    }
    rows.forEach(function (row) {
      var item = row.item;
      var wrap = document.createElement("div");
      wrap.className = "editor-item";
      var button = document.createElement("button");
      button.type = "button";
      button.className = "editor-item-main";
      var title = document.createElement("b");
      title.textContent = item.title || "未命名";
      var meta = document.createElement("span");
      var bits = [];
      if (item.finish) bits.push(item.finish);
      if (item.score) bits.push("豆瓣 " + item.score);
      if (item.score_imdb) bits.push("IMDb " + item.score_imdb);
      meta.textContent = bits.join(" · ");
      button.append(title, meta);
      button.addEventListener("click", function () { fillForm(item, row.index); });
      var del = document.createElement("button");
      del.type = "button";
      del.className = "editor-item-del";
      del.textContent = "删";
      del.setAttribute("aria-label", "删除 " + item.title);
      del.addEventListener("click", function () {
        if (!confirm("删除《" + item.title + "》？保存到 GitHub 后才会真正生效。")) return;
        currentItems().splice(row.index, 1);
        state.dirty[state.type] = true;
        if (state.editing === row.index) resetForm();
        renderList();
        setStatus(entryStatus, "已删除，记得保存到 GitHub。", "warn");
      });
      wrap.append(button, del);
      listEl.appendChild(wrap);
    });
  }

  function infoValue(infobox, keys) {
    for (var i = 0; i < (infobox || []).length; i += 1) {
      var row = infobox[i];
      if (keys.indexOf(row.key) !== -1) {
        if (Array.isArray(row.value)) return row.value.map(function (x) { return x.v || x; }).join("、");
        if (row.value) return String(row.value);
      }
    }
    return "";
  }

  function clearSearchResults() {
    if (!searchResults) return;
    searchResults.hidden = true;
    searchResults.replaceChildren();
  }

  function renderSearchResults(results) {
    if (!searchResults) return;
    clearSearchResults();
    if (!results.length) return;
    results.slice(0, 60).forEach(function (result) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "search-result";

      var poster = document.createElement("span");
      poster.className = "search-poster";
      if (result.poster) {
        var img = document.createElement("img");
        img.src = String(result.poster).replace("https://lain.bgm.tv/", "https://lain.fxbgm.tv/");
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", function () {
          img.remove();
          poster.classList.add("is-empty");
          poster.textContent = "?";
        });
        poster.appendChild(img);
      } else {
        poster.classList.add("is-empty");
        poster.textContent = "?";
      }

      var info = document.createElement("span");
      info.className = "search-result-info";
      var title = document.createElement("b");
      title.textContent = result.title || "未命名";
      var subtitle = document.createElement("small");
      subtitle.textContent = result.subtitle || "";
      var source = document.createElement("em");
      source.textContent = result.source || "";
      info.append(title, subtitle, source);

      button.append(poster, info);
      button.addEventListener("click", function () {
        result.onSelect();
      });
      searchResults.appendChild(button);
    });
    searchResults.hidden = false;
  }

  function searchLocal(query) {
    var tokens = searchTokens(query);
    if (!tokens.length) return [];
    return currentItems().map(function (item, index) {
      return { item: item, index: index };
    }).filter(function (row) {
      var text = searchKey([row.item.title, row.item.alias, row.item.director, row.item.studio, row.item.actor].join(" "));
      return tokens.every(function (token) { return text.indexOf(token) !== -1; });
    }).slice(0, 6).map(function (row) {
      var item = row.item;
      var bits = [];
      if (item.finish) bits.push(item.finish);
      if (item.director) bits.push(item.director);
      if (item.studio) bits.push(item.studio);
      return {
        key: "local:" + row.index,
        source: "已有记录",
        title: item.title,
        subtitle: bits.join(" · "),
        poster: item.poster,
        onSelect: function () { clearSearchResults(); fillForm(item, row.index); },
      };
    });
  }

  async function searchSubjectList(query) {
    var res = await fetch("https://fxbgm.tv/v0/search/subjects?limit=10", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword: query, filter: { type: state.type === "movie" ? [6, 2] : [2] } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error("Bangumi HTTP " + res.status);
    var list = (await res.json()).data || [];
    return list.map(function (item) {
      var bits = [];
      if (item.date) bits.push(item.date);
      if (item.platform) bits.push(item.platform);
      return {
        key: "bgm:" + item.id,
        source: "Bangumi",
        title: item.name_cn || item.name || "未命名",
        subtitle: bits.join(" · "),
        poster: item.images && (item.images.medium || item.images.common),
        onSelect: function () { loadSubject(item.id, query); },
      };
    });
  }

  async function searchPersonWorks(query, onlyType) {
    var res = await fetch("https://fxbgm.tv/v0/search/persons?limit=3", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword: query }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return [];
    var q = normalize(query);
    var people = ((await res.json()).data || []).filter(function (person) {
      return [person.name, person.name_cn].filter(Boolean).some(function (name) {
        var n = normalize(name);
        return n === q || n.indexOf(q) !== -1 || (q.length >= 3 && q.indexOf(n) !== -1);
      });
    }).slice(0, 3);
    var results = [];
    var seen = {};
    await Promise.all(people.map(async function (person) {
      try {
        var workRes = await fetch("https://fxbgm.tv/v0/persons/" + person.id + "/subjects?limit=100", { signal: AbortSignal.timeout(20000) });
        if (!workRes.ok) return;
        var works = await workRes.json();
        (Array.isArray(works) ? works : []).forEach(function (work) {
          if (onlyType && work.type !== onlyType) return;
          if (!onlyType && work.type !== 2 && work.type !== 6) return;
          var staff = String(work.staff || "");
          var isDirector = /(^|[、,，])\s*(导演|总导演|監督)\s*($|[、,，])/.test(staff) || /^(导演|总导演|監督)$/.test(staff);
          var isActor = /主演|演员/.test(staff);
          var isStudio = /动画制作/.test(staff);
          if (!isDirector && !isActor && !isStudio) return;
          var key = "bgm:" + work.id;
          if (seen[key]) return;
          seen[key] = true;
          results.push({
            key: key,
            source: isDirector ? (onlyType === 6 ? "导演作品" : "监督作品") : (isActor ? "主演作品" : "公司作品"),
            priority: isDirector ? 3 : (isActor ? 2 : 1),
            title: work.name_cn || work.name || "未命名",
            subtitle: [person.name, staff].filter(Boolean).join(" · "),
            poster: work.image,
            onSelect: function () { loadSubject(work.id, "", isDirector ? person.name : ""); },
          });
        });
      } catch (err) {}
    }));
    results.sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });
    return results.slice(0, 40);
  }

  async function loadSubject(id, query, directorHint) {
    try {
      var found = subjectCache[id];
      if (!found) {
        setStatus(searchStatus, "载入条目…", "loading");
        var res = await fetch("https://fxbgm.tv/v0/subjects/" + id, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw new Error("HTTP " + res.status);
        found = await res.json();
        subjectCache[id] = found;
      }
      applyBangumi(found, query || "");
      if (directorHint && !infoValue(found.infobox, ["导演", "总导演", "監督", "总监督"])) {
        setValue("f-director", directorHint);
      }
      clearSearchResults();
      setStatus(searchStatus, "已选中《" + (found.name_cn || found.name || "条目") + "》，补看完日期和简评。", "ok");
      document.querySelector(".editor-form").scrollIntoView({ behavior: "smooth", block: "start" });
      if (state.type === "movie") enrichMovie(formValue("f-title"));
    } catch (err) {
      setStatus(searchStatus, "载入失败：" + err.message, "bad");
    }
  }

  async function enrichMovie(query) {
    setStatus(searchStatus, "已选中；补豆瓣 / IMDb…", "loading");
    var douban = null;
    try {
      douban = await searchDouban(query);
    } catch (err) {}
    try {
      await searchOmdb((douban && douban.hit && douban.hit.sub_title) || formValue("f-title"));
      setStatus(searchStatus, "已填充；检查一下，再写简评。", "ok");
    } catch (err) {
      setStatus(searchStatus, "已填充 Bangumi 信息；豆瓣 / IMDb 没补全。", "warn");
    }
  }

  function doubanQueries(query) {
    var out = [query];
    var text = String(query || "").trim();
    if (text.indexOf("的") !== -1) out.push(text.split("的").pop().trim());
    if (/s/.test(text)) {
      out.push(text.split(/\s+/).slice(1).join(" "));
      out.push(text.split(/\s+/).pop());
    }
    return out.filter(function (item, index) {
      return item && out.indexOf(item) === index;
    });
  }

  async function searchDoubanList(query) {
    var variants = doubanQueries(query);
    var mapped = MOVIE_ALIASES[query];
    if (mapped && variants.indexOf(mapped) === -1) variants.push(mapped);
    var results = [];
    for (var i = 0; i < variants.length; i += 1) {
      try {
        var data = await doubanJsonp("https://m.douban.com/rexxar/api/v2/search?q=" + encodeURIComponent(variants[i]) + "&type=movie");
        var items = (data.subjects && data.subjects.items) || [];
        var movies = items.filter(function (x) { return x.target_type === "movie" && x.target && x.target.id; });
        if (movies.length) {
          results = movies.slice(0, 6).map(function (x) {
            var t = x.target;
            return {
              key: "douban:" + t.id,
              source: "豆瓣",
              title: t.title || "未命名",
              subtitle: [t.year, t.original_title].filter(Boolean).join(" · "),
              poster: t.cover_url || (t.pic && t.pic.normal) || "",
              onSelect: function () {
                loadDoubanCandidate({
                  id: t.id, title: t.title, sub_title: t.original_title || "",
                  year: t.year || "", img: t.cover_url || (t.pic && t.pic.normal) || "", type: "movie",
                });
              },
            };
          });
          break;
        }
      } catch (err) {}
    }
    if (results.length) return results;
    // fallback: older suggest endpoint (via proxy) if mobile search is unavailable
    for (var j = 0; j < variants.length; j += 1) {
      try {
        var got = await doubanProxy("https://movie.douban.com/j/subject_suggest?q=" + encodeURIComponent(variants[j]));
        if (Array.isArray(got) && got.length) {
          return got.filter(function (hit) { return hit.type === "movie" || !hit.type; }).slice(0, 6).map(function (hit) {
            return {
              key: "douban:" + hit.id, source: "豆瓣", title: hit.title || "未命名",
              subtitle: [hit.year, hit.sub_title].filter(Boolean).join(" · "), poster: hit.img,
              onSelect: function () { loadDoubanCandidate(hit); },
            };
          });
        }
      } catch (err) {}
    }
    return [];
  }

  async function searchOmdbList(query) {
    var lookup = OMDB_ALIASES[query] || MOVIE_ALIASES[query] || query;
    var res = await fetch("https://www.omdbapi.com/?apikey=thewdb&s=" + encodeURIComponent(lookup), { signal: AbortSignal.timeout(15000) });
    var list = (await res.json()).Search || [];
    return list.filter(function (hit) { return hit.Type === "movie"; }).slice(0, 6).map(function (hit) {
      return {
        key: "imdb:" + hit.imdbID,
        source: "IMDb",
        title: hit.Title || "未命名",
        subtitle: [hit.Year, "IMDb"].filter(Boolean).join(" · "),
        poster: hit.Poster && hit.Poster !== "N/A" ? hit.Poster : "",
        onSelect: function () { loadOmdbCandidate(hit); },
      };
    });
  }

  async function fetchDoubanAbstract(id) {
    var data = await doubanProxy("https://movie.douban.com/j/subject_abstract?subject_id=" + id);
    return data && data.subject ? data.subject : null;
  }

  async function fetchDoubanDetail(id) {
    try {
      return await doubanJsonp("https://m.douban.com/rexxar/api/v2/movie/" + id);
    } catch (err) {
      return await fetchDoubanAbstract(id);
    }
  }

  async function searchOmdbByTitle(title, year) {
    var url = "https://www.omdbapi.com/?apikey=thewdb&t=" + encodeURIComponent(title) + (year ? "&y=" + encodeURIComponent(year) : "");
    var res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    var data = await res.json();
    if (data.Response !== "False") return data;
    var search = await fetch("https://www.omdbapi.com/?apikey=thewdb&s=" + encodeURIComponent(title), { signal: AbortSignal.timeout(15000) });
    var list = (await search.json()).Search || [];
    var hit = year ? list.find(function (x) { return x.Year === String(year); }) : list[0];
    if (!hit) return null;
    var detail = await fetch("https://www.omdbapi.com/?apikey=thewdb&i=" + hit.imdbID, { signal: AbortSignal.timeout(15000) });
    var full = await detail.json();
    return full.Response === "False" ? null : full;
  }

  async function loadDoubanCandidate(hit) {
    setValue("f-title", hit.title || formValue("f-title"));
    setValue("f-alias", hit.sub_title || formValue("f-alias"));
    setValue("f-release", hit.year || formValue("f-release"));
    setValue("f-poster", hit.img || formValue("f-poster"));
    setValue("f-link", "https://movie.douban.com/subject/" + hit.id + "/");
    clearSearchResults();
    document.querySelector(".editor-form").scrollIntoView({ behavior: "smooth", block: "start" });
    setStatus(searchStatus, "已选中豆瓣条目；补评分和导演…", "loading");

    var results = await Promise.allSettled([
      fetchDoubanDetail(hit.id),
      searchOmdbByTitle(hit.sub_title || hit.title, hit.year),
    ]);
    var subject = results[0].status === "fulfilled" ? results[0].value : null;
    var omdb = results[1].status === "fulfilled" ? results[1].value : null;

    if (subject) {
      var doubanScore = (subject.rating && subject.rating.value) || subject.rate;
      if (doubanScore) setValue("f-score", doubanScore);
      var directors = subject.directors || [];
      var directorName = directors.length ? (typeof directors[0] === "string" ? directors[0] : directors[0].name) : "";
      if (directorName) setValue("f-director", directorName);
      var actors = subject.actors || [];
      var actorNames = actors.map(function (x) { return typeof x === "string" ? x : x.name; }).filter(Boolean);
      if (actorNames.length) setValue("f-actor", actorNames.slice(0, 4).join("、"));
      if (subject.original_title && !formValue("f-alias")) setValue("f-alias", subject.original_title);
      if (subject.pic && subject.pic.normal) setValue("f-poster", subject.pic.normal);
    }
    if (omdb) {
      if (omdb.imdbRating && omdb.imdbRating !== "N/A") setValue("f-score-imdb", omdb.imdbRating);
      if (omdb.Poster && omdb.Poster !== "N/A") setValue("f-poster", omdb.Poster);
      if (!formValue("f-director") && omdb.Director && omdb.Director !== "N/A") setValue("f-director", omdb.Director.split(",")[0].trim());
      if (omdb.Production && omdb.Production !== "N/A") setValue("f-studio", omdb.Production);
      if (omdb.Actors && omdb.Actors !== "N/A") setValue("f-actor", omdb.Actors.split(",").slice(0, 4).map(function (x) { return x.trim(); }).join("、"));
      if (omdb.Released && omdb.Released !== "N/A") setValue("f-release", omdb.Released);
    }
    setStatus(searchStatus, "已填充；检查一下，再写简评。", "ok");
  }

  async function loadOmdbCandidate(hit) {
    var originalTitle = formValue("f-title");
    setStatus(searchStatus, "载入 IMDb 条目…", "loading");
    var res = await fetch("https://www.omdbapi.com/?apikey=thewdb&i=" + hit.imdbID, { signal: AbortSignal.timeout(15000) });
    var data = await res.json();
    if (data.Response === "False") {
      setStatus(searchStatus, "IMDb 条目读取失败。", "bad");
      return;
    }
    setValue("f-title", data.Title || hit.Title);
    if (normalize(originalTitle) !== normalize(data.Title)) setValue("f-alias", originalTitle);
    setValue("f-release", data.Released && data.Released !== "N/A" ? data.Released : data.Year);
    if (data.Poster && data.Poster !== "N/A") setValue("f-poster", data.Poster);
    if (data.imdbRating && data.imdbRating !== "N/A") setValue("f-score-imdb", data.imdbRating);
    if (data.Director && data.Director !== "N/A") setValue("f-director", data.Director.split(",")[0].trim());
    if (data.Production && data.Production !== "N/A") setValue("f-studio", data.Production);
    if (data.Actors && data.Actors !== "N/A") setValue("f-actor", data.Actors.split(",").slice(0, 4).map(function (x) { return x.trim(); }).join("、"));
    setValue("f-link", "https://www.imdb.com/title/" + hit.imdbID + "/");
    clearSearchResults();
    document.querySelector(".editor-form").scrollIntoView({ behavior: "smooth", block: "start" });
    setStatus(searchStatus, "已填充 IMDb 信息；检查一下，再写简评。", "ok");
  }

  function doubanJsonp(url) {
    return new Promise(function (resolve, reject) {
      var name = "__doubanJsonp" + Date.now() + "_" + Math.floor(Math.random() * 100000);
      var script = document.createElement("script");
      var timer = setTimeout(function () {
        cleanup();
        reject(new Error("豆瓣人物接口超时"));
      }, 20000);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[name]; } catch (err) { window[name] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      window[name] = function (data) {
        cleanup();
        resolve(data);
      };
      script.onerror = function () {
        cleanup();
        reject(new Error("豆瓣人物接口失败"));
      };
      script.src = url + (url.indexOf("?") === -1 ? "?" : "&") + "callback=" + name;
      document.head.appendChild(script);
    });
  }

  async function searchDoubanPeople(query) {
    var raw = String(query || "").trim();
    var matched = raw.match(/celebrity\/(\d+)/);
    var id = matched ? matched[1] : (raw.match(/^\d{4,}$/) ? raw : PEOPLE_IDS[raw]);
    if (id) {
      return [{
        key: "douban-person:" + id,
        source: "豆瓣人物",
        title: matched ? "豆瓣人物 " + id : raw,
        subtitle: "",
        poster: "",
        onSelect: function () { showDoubanPersonWorks({ id: id, title: raw }); },
      }];
    }
    try {
      var data = await doubanJsonp("https://m.douban.com/rexxar/api/v2/search?q=" + encodeURIComponent(query) + "&type=celebrity");
      var items = (data.subjects && data.subjects.items) || [];
      var people = items.filter(function (x) { return x.target_type === "person" && x.target && x.target.id; });
      if (people.length) {
        return people.slice(0, 8).map(function (x) {
          var t = x.target;
          return {
            key: "douban-person:" + t.id,
            source: "豆瓣人物",
            title: t.title || "未命名",
            subtitle: t.latin_title || "",
            poster: (t.cover && t.cover.normal && t.cover.normal.url) || (t.cover_img && t.cover_img.url) || "",
            onSelect: function () { showDoubanPersonWorks({ id: t.id, title: t.title }); },
          };
        });
      }
    } catch (err) {}
    var list = await doubanProxy("https://movie.douban.com/j/subject_suggest?q=" + encodeURIComponent(query));
    if (!Array.isArray(list)) return [];
    return list.filter(function (hit) { return hit.type === "celebrity"; }).slice(0, 8).map(function (hit) {
      return {
        key: "douban-person:" + hit.id,
        source: "豆瓣人物",
        title: hit.title || "未命名",
        subtitle: hit.sub_title || "",
        poster: hit.img,
        onSelect: function () { showDoubanPersonWorks(hit); },
      };
    });
  }

  async function showDoubanPersonWorks(person) {
    clearSearchResults();
    setStatus(searchStatus, "载入「" + (person.title || person.sub_title || "") + "」的豆瓣作品…", "loading");
    try {
      var data = await doubanJsonp("https://m.douban.com/rexxar/api/v2/celebrity/" + person.id + "/works?start=0&count=60");
      var works = (data.works || []).filter(function (row) {
        return row.work && row.work.id && !row.work.is_show;
      }).slice(0, 30).map(function (row) {
        var work = row.work;
        var year = work.year || (work.pubdate && work.pubdate[0] ? String(work.pubdate[0]).slice(0, 4) : "");
        return {
          key: "douban-work:" + work.id,
          source: "豆瓣作品 · " + (row.roles ? row.roles.join("、") : ""),
          title: work.title || work.name || "未命名",
          subtitle: [year, work.card_subtitle].filter(Boolean).join(" · "),
          poster: work.cover_url || (work.pic && work.pic.normal) || "",
          onSelect: function () {
            loadDoubanCandidate({
              id: work.id,
              title: work.title || work.name || "未命名",
              sub_title: work.original_title || "",
              year: year,
              img: work.cover_url || (work.pic && work.pic.normal) || "",
              type: "movie",
            });
          },
        };
      });
      renderSearchResults(works);
      setStatus(searchStatus, works.length ? "找到 " + works.length + " 部人物作品；点一部填充。" : "这个人物没有电影作品候选。", works.length ? "ok" : "warn");
    } catch (err) {
      setStatus(searchStatus, "豆瓣人物作品读取失败：" + err.message, "bad");
    }
  }

  async function doSearch() {
    var query = formValue("f-title");
    if (!query) {
      setStatus(searchStatus, "先输入作品名、别名、监督或公司。", "warn");
      return;
    }
    var button = $("search-btn");
    button.disabled = true;
    clearSearchResults();
    setStatus(searchStatus, "正在找候选…", "loading");
    try {
      var isMovie = state.type === "movie";
      var animeQuery = isMovie ? query : (ANIME_ALIASES[query] || query);
      var personQuery = PERSON_ALIASES[animeQuery] || PERSON_ALIASES[animeQuery.toLowerCase()] || animeQuery;
      var local = searchLocal(query);
      var subjectPromise = !isMovie
        ? searchSubjectList(animeQuery).catch(function () { return []; })
        : Promise.resolve([]);
      var personPromise = isMovie
        ? searchDoubanPeople(query).catch(function () { return []; })
        : searchPersonWorks(personQuery, null).catch(function () { return []; });
      var doubanPromise = isMovie
        ? searchDoubanList(query).catch(function () { return []; })
        : Promise.resolve([]);
      var omdbPromise = isMovie
        ? searchOmdbList(query).catch(function () { return []; })
        : Promise.resolve([]);
      var subjectResults = await subjectPromise;
      var personResults = await personPromise;
      var doubanResults = await doubanPromise;
      var omdbResults = await omdbPromise;
      var seen = {};
      var results = [];
      local.concat(doubanResults, omdbResults, personResults, subjectResults).forEach(function (item) {
        if (!item || seen[item.key]) return;
        seen[item.key] = true;
        results.push(item);
      });
      renderSearchResults(results);
      if (!results.length) {
        setStatus(searchStatus, isMovie
          ? "没有候选；电影试试豆瓣片名或英文名。"
          : "没有候选；动画试试 Bangumi 的作品名、别名、监督或公司。", "warn");
      } else {
        setStatus(searchStatus,
          "找到 " + results.length + " 个候选" +
          (!isMovie && animeQuery !== query ? "；已按「" + animeQuery + "」查 Bangumi" : "") +
          (!isMovie && personQuery !== query ? "；已按「" + personQuery + "」查监督/公司作品" : "") +
          "。点一个有海报的，自动填入。", "ok");
      }
    } catch (err) {
      setStatus(searchStatus, "搜索失败：" + err.message, "bad");
    } finally {
      button.disabled = false;
    }
  }

  function applyBangumi(found, query) {
    var title = found.name_cn || found.name || query;
    var director = infoValue(found.infobox, ["导演", "总导演", "監督", "总监督"]);
    var studio = infoValue(found.infobox, ["动画制作", "制作", "製作", "动画制作公司", "制作公司", "工作室"]);
    var q = normalize(query || "");
    var staffQuery = q && ((normalize(director).indexOf(q) !== -1) || (normalize(studio).indexOf(q) !== -1));
    setValue("f-title", title);
    if (query && !staffQuery && !formValue("f-alias") && normalize(title) !== q) setValue("f-alias", query);
    setValue("f-poster", (found.images && (found.images.medium || found.images.large)) ? (found.images.medium || found.images.large).replace("https://lain.bgm.tv/", "https://lain.fxbgm.tv/") : formValue("f-poster"));
    setValue("f-release", found.date || formValue("f-release"));
    var score = found.rating && found.rating.score;
    if (score) setValue("f-score", score);
    setValue("f-director", director || formValue("f-director"));
    setValue("f-studio", studio || formValue("f-studio"));
    var actor = infoValue(found.infobox, ["主演", "演员", "声优", "配音"]);
    setValue("f-actor", actor || formValue("f-actor"));
    if (found.id) setValue("f-link", "https://bgm.lat/subject/" + found.id);
  }

  async function searchBangumi(query) {
    var res = await fetch("https://fxbgm.tv/v0/search/subjects?limit=5", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword: query, filter: { type: state.type === "movie" ? [6, 2] : [2] } }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error("Bangumi HTTP " + res.status);
    var list = (await res.json()).data || [];
    var q = normalize(query);
    var found = list.find(function (item) {
      return normalize(item.name_cn) === q || normalize(item.name) === q;
    }) || list[0];
    if (!found) throw new Error("Bangumi 没搜到");
    applyBangumi(found, query);
    return found;
  }

  async function searchOmdb(query) {
    var s = await fetch("https://www.omdbapi.com/?apikey=thewdb&s=" + encodeURIComponent(query), { signal: AbortSignal.timeout(15000) });
    var list = (await s.json()).Search || [];
    var hit = list.find(function (x) { return x.Type === "movie"; }) || list[0];
    if (!hit) return null;
    var res = await fetch("https://www.omdbapi.com/?apikey=thewdb&i=" + hit.imdbID, { signal: AbortSignal.timeout(15000) });
    var d = await res.json();
    if (d.Response === "False") return null;
    if (d.imdbRating && d.imdbRating !== "N/A") setValue("f-score-imdb", d.imdbRating);
    if (!formValue("f-poster") && d.Poster && d.Poster !== "N/A") setValue("f-poster", d.Poster);
    if (!formValue("f-director") && d.Director && d.Director !== "N/A") setValue("f-director", d.Director.split(",")[0].trim());
    if (!formValue("f-studio") && d.Production && d.Production !== "N/A") setValue("f-studio", d.Production);
    if (!formValue("f-actor") && d.Actors && d.Actors !== "N/A") setValue("f-actor", d.Actors.split(",").slice(0, 4).map(function (x) { return x.trim(); }).join("、"));
    if (!formValue("f-release") && d.Year && d.Year !== "N/A") setValue("f-release", d.Year);
    return d;
  }

  async function doubanProxy(url) {
    var res = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(url), { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error("proxy HTTP " + res.status);
    return await res.json();
  }

  async function searchDouban(query) {
    var list = await doubanProxy("https://movie.douban.com/j/subject_suggest?q=" + encodeURIComponent(query));
    if (!Array.isArray(list) || !list.length) return null;
    var hit = list[0];
    var data = await doubanProxy("https://movie.douban.com/j/subject_abstract?subject_id=" + hit.id);
    var rate = data && data.subject && data.subject.rate;
    if (rate) setValue("f-score", rate);
    return { hit: hit, rate: rate };
  }

  function saveEntry(event) {
    event.preventDefault();
    var data = readForm();
    if (!data.title) {
      setStatus(entryStatus, "作品名称不能为空。", "bad");
      $("f-title").focus();
      return;
    }
    if (!data.finish) {
      setStatus(entryStatus, "看完日期不能为空。", "bad");
      $("f-finish").focus();
      return;
    }
    var items = currentItems();
    var base = state.editing >= 0 && items[state.editing] ? items[state.editing] : {};
    var entry = Object.assign({}, base, data);
    if (state.editing >= 0) items[state.editing] = entry;
    else items.push(entry);
    sortItems(items);
    state.dirty[state.type] = true;
    renderList();
    resetForm();
    saveUnsavedSnapshot();
    setStatus(entryStatus, "已更新本地列表；点「保存到 GitHub」才会发布。", "ok");
  }

  function deleteEntry() {
    if (state.editing < 0) return;
    var item = currentItems()[state.editing];
    if (!item || !confirm("删除《" + item.title + "》？")) return;
    currentItems().splice(state.editing, 1);
    state.dirty[state.type] = true;
    renderList();
    resetForm();
    saveUnsavedSnapshot();
    setStatus(entryStatus, "已删除，记得保存到 GitHub。", "warn");
  }

  async function ghGet(file, token) {
    var res = await fetch("https://api.github.com/repos/watermonkeyssb/shuishi/contents/" + file + "?ref=main", {
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error("GitHub 读取失败 HTTP " + res.status);
    return await res.json();
  }

  async function ghPut(file, token, content, message) {
    var current = await ghGet(file, token);
    var body = {
      message: message,
      content: b64EncodeUnicode(content),
      sha: current.sha,
      branch: "main",
    };
    var res = await fetch("https://api.github.com/repos/watermonkeyssb/shuishi/contents/" + file, {
      method: "PUT",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    var data = await res.json();
    if (!res.ok) throw new Error("GitHub 提交失败 HTTP " + res.status + "：" + (data.message || ""));
    return data;
  }

  async function publish() {
    var token = tokenInput.value.trim() || localStorage.getItem("shuishi:gh-token") || sessionStorage.getItem("shuishi:gh-token") || "";
    if (!token) {
      setStatus(publishStatus, "先填 GitHub Token；或先用「下载 JSON」手动提交。", "warn");
      return;
    }
    if (rememberInput.checked) {
      localStorage.setItem("shuishi:gh-token", token);
    } else {
      localStorage.removeItem("shuishi:gh-token");
    }
    sessionStorage.setItem("shuishi:gh-token", token);
    var pending = Object.keys(state.dirty).filter(function (key) { return state.dirty[key]; });
    if (!pending.length) {
      setStatus(publishStatus, "没有改动。先加入或编辑一条记录。", "warn");
      return;
    }
    var button = $("publish-btn");
    button.disabled = true;
    setStatus(publishStatus, "提交中…", "loading");
    try {
      for (var i = 0; i < pending.length; i += 1) {
        var type = pending[i];
        var info = FILES[type];
        var content = JSON.stringify({ updated_at: new Date().toISOString(), items: state.data[type] }, null, 2) + "\n";
        await ghPut(info.file, token, content, "Update " + info.title + " from web editor");
        state.dirty[type] = false;
      }
      clearDraftKey(UNSAVED_KEY);
      setStatus(publishStatus, "已提交。等 1–2 分钟 GitHub Pages 自动重建。", "ok");
    } catch (err) {
      saveUnsavedSnapshot();
      setStatus(publishStatus, "提交失败：" + err.message, "bad");
    } finally {
      button.disabled = false;
    }
  }

  function download() {
    var content = JSON.stringify({ updated_at: new Date().toISOString(), items: currentItems() }, null, 2) + "\n";
    var blob = new Blob([content], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = state.type === "anime" ? "anime-log.json" : "movie-log.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus(publishStatus, "已下载，手动放到 data/ 后提交即可。", "ok");
  }

  async function load() {
    try {
      var results = await Promise.all([
        fetch("data/anime-log.json?v=" + Date.now(), { cache: "no-cache" }).then(function (r) { return r.json(); }),
        fetch("data/movie-log.json?v=" + Date.now(), { cache: "no-cache" }).then(function (r) { return r.json(); }),
      ]);
      state.data.anime = results[0].items || [];
      state.data.movie = results[1].items || [];
      sortItems(state.data.anime);
      sortItems(state.data.movie);
      renderList();
      var localToken = localStorage.getItem("shuishi:gh-token");
      var sessionToken = sessionStorage.getItem("shuishi:gh-token");
      if (localToken) {
        tokenInput.value = localToken;
        rememberInput.checked = true;
      } else if (sessionToken) {
        tokenInput.value = sessionToken;
      }
      checkDrafts();
    } catch (err) {
      listCount.textContent = "读取失败";
      setStatus(entryStatus, "读取日志失败：" + err.message, "bad");
    }
  }

  document.querySelectorAll("[data-editor-type]").forEach(function (button) {
    button.addEventListener("click", function () { switchType(button.getAttribute("data-editor-type")); });
  });
  $("search-btn").addEventListener("click", doSearch);
  if (posterInput) posterInput.addEventListener("input", updatePosterPreview);
  form.addEventListener("input", scheduleFormDraft);
  form.addEventListener("change", scheduleFormDraft);
  if ($("draft-restore")) $("draft-restore").addEventListener("click", restoreDraft);
  if ($("draft-discard")) $("draft-discard").addEventListener("click", discardDraft);
  form.addEventListener("submit", saveEntry);
  $("reset-form").addEventListener("click", resetForm);
  deleteBtn.addEventListener("click", deleteEntry);
  $("publish-btn").addEventListener("click", publish);
  $("download-btn").addEventListener("click", download);
  $("forget-token").addEventListener("click", function () {
    localStorage.removeItem("shuishi:gh-token");
    sessionStorage.removeItem("shuishi:gh-token");
    tokenInput.value = "";
    rememberInput.checked = false;
    setStatus(publishStatus, "已清除记住的 Token。", "ok");
  });
  listSearch.addEventListener("input", function () { state.query = listSearch.value; renderList(); });
  window.addEventListener("beforeunload", function (event) {
    if (state.dirty.anime || state.dirty.movie) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  load();
})();
