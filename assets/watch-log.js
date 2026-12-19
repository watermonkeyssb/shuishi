(function () {
  "use strict";

  var configs = [
    { list: "anime-log-list", count: "anime-log-count", empty: "anime-log-empty", search: "anime-log-search", matchEmpty: "anime-log-match-empty", directorFilter: "anime-log-director", directorLabel: "全部监督", file: "data/anime-log.json", fallback: "番" },
    { list: "movie-log-list", count: "movie-log-count", empty: "movie-log-empty", search: "movie-log-search", matchEmpty: "movie-log-match-empty", directorFilter: "movie-log-director", directorLabel: "全部导演", file: "data/movie-log.json", fallback: "影" },
  ];

  function dateLabel(value) {
    if (!value) return "";
    var parts = String(value).split("-");
    if (parts.length !== 3) return String(value);
    return parts[0] + "." + parts[1] + "." + parts[2];
  }

  function scoreLabel(value) {
    if (value == null || value === "") return "";
    var number = Number(value);
    return Number.isFinite(number) ? number.toFixed(1) : String(value);
  }

  function posterNode(item, fallback) {
    var poster = document.createElement("div");
    poster.className = "watch-poster";
    if (item.poster) {
      var img = document.createElement("img");
      img.src = item.poster + (String(item.poster).startsWith("assets/") ? "?v=20261219" : "");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        img.remove();
        poster.classList.add("is-empty");
        poster.textContent = fallback;
      });
      poster.appendChild(img);
    } else {
      poster.classList.add("is-empty");
      poster.textContent = fallback;
    }
    return poster;
  }

  function card(item, fallback) {
    var article = document.createElement("article");
    article.className = "watch-card";

    article.appendChild(posterNode(item, fallback));

    var body = document.createElement("div");
    body.className = "watch-body";

    var head = document.createElement("div");
    head.className = "watch-head";
    var title = document.createElement("h3");
    var displayTitle = item.title || "未命名";
    if (item.season) displayTitle += " " + item.season;
    if (item.alias) displayTitle += "（" + item.alias + "）";
    title.textContent = displayTitle;
    head.appendChild(title);

    var doubanScore = scoreLabel(item.score);
    var imdbScore = scoreLabel(item.score_imdb);
    if (doubanScore || imdbScore) {
      var scoreNode = document.createElement("span");
      scoreNode.className = "watch-score";
      if (imdbScore) {
        var bits = [];
        if (doubanScore) bits.push("豆瓣 " + doubanScore);
        bits.push("IMDb " + imdbScore);
        scoreNode.textContent = bits.join(" · ");
      } else {
        scoreNode.textContent = "★ " + doubanScore;
      }
      head.appendChild(scoreNode);
    }

    var meta = document.createElement("p");
    meta.className = "watch-meta";
    var parts = [];
    if (item.release) parts.push("发行 " + dateLabel(item.release));
    if (item.start) parts.push("开始 " + dateLabel(item.start));
    if (item.finish) parts.push("看完 " + dateLabel(item.finish));
    meta.textContent = parts.join("　·　");

    var review = document.createElement("p");
    review.className = "watch-review";
    review.textContent = item.review || "还没有写简评。";

    body.appendChild(head);
    if (meta.textContent) body.appendChild(meta);

    if (Array.isArray(item.credits) && item.credits.length) {
      item.credits.forEach(function (part) {
        var bits = [];
        if (part.label) bits.push(part.label);
        if (part.director) bits.push("监督 " + part.director);
        if (part.studio) bits.push("制作 " + part.studio);
        if (!bits.length) return;
        var credit = document.createElement("p");
        credit.className = "watch-credits";
        credit.textContent = bits.join("　·　");
        body.appendChild(credit);
      });
    } else {
      var credits = [];
      if (item.director) credits.push("监督 " + item.director);
      if (item.studio) credits.push("制作 " + item.studio);
      if (credits.length) {
        var credit = document.createElement("p");
        credit.className = "watch-credits";
        credit.textContent = credits.join("　·　");
        body.appendChild(credit);
      }
    }

    if (item.actor) {
      var actor = document.createElement("p");
      actor.className = "watch-credits";
      actor.textContent = "主演 " + item.actor;
      body.appendChild(actor);
    }

    body.appendChild(review);

    if (item.link) {
      var link = document.createElement("a");
      link.className = "watch-link";
      link.href = item.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "条目 ↗";
      body.appendChild(link);
    }

    article.appendChild(body);
    return article;
  }

  function searchKey(value) {
    return String(value || "").toLowerCase().replace(/[\s\-_/（）()·:：,，.。、]/g, "");
  }

  function searchTokens(value) {
    return String(value || "").toLowerCase().split(/[\s\-_/（）()·:：,，.。、]+/).filter(Boolean).map(searchKey);
  }

  function itemText(item) {
    var parts = [item.title, item.alias, item.season, item.director, item.studio, item.actor, item.review, item.release, item.start, item.finish];
    (item.credits || []).forEach(function (part) {
      parts.push(part.label, part.director, part.studio);
    });
    (item.tags || []).forEach(function (tag) { parts.push(tag); });
    return searchKey(parts.filter(Boolean).join(" "));
  }

  function init(config) {
    var list = document.getElementById(config.list);
    if (!list) return;
    var count = document.getElementById(config.count);
    var empty = document.getElementById(config.empty);
    var search = document.getElementById(config.search);
    var matchEmpty = document.getElementById(config.matchEmpty);
    var directorFilter = document.getElementById(config.directorFilter);
    var items = [];

    function render() {
      var tokens = search ? searchTokens(search.value) : [];
      var director = directorFilter ? directorFilter.value : "";
      var filtered = items.filter(function (item) {
        if (director && item.director !== director) return false;
        if (!tokens.length) return true;
        var text = itemText(item);
        return tokens.every(function (token) { return text.indexOf(token) !== -1; });
      });
      var filtering = Boolean(tokens.length || director);
      if (count) {
        count.textContent = items.length
          ? "共 " + items.length + " 部" + (filtering ? " · 匹配 " + filtered.length : "")
          : "0 部";
      }
      if (!items.length) {
        list.replaceChildren();
        if (empty) empty.hidden = false;
        if (matchEmpty) matchEmpty.hidden = true;
        return;
      }
      if (empty) empty.hidden = true;
      if (!filtered.length) {
        list.replaceChildren();
        if (matchEmpty) matchEmpty.hidden = false;
        return;
      }
      if (matchEmpty) matchEmpty.hidden = true;
      list.replaceChildren.apply(list, filtered.map(function (item) {
        return card(item, config.fallback);
      }));
    }

    if (search) search.addEventListener("input", render);
    if (directorFilter) directorFilter.addEventListener("change", render);

    function fillDirectors() {
      if (!directorFilter) return;
      var current = directorFilter.value;
      var directors = Array.from(new Set(items.map(function (item) {
        return String(item.director || "").trim();
      }).filter(Boolean))).sort(function (a, b) {
        return a.localeCompare(b, "zh");
      });
      directorFilter.replaceChildren();
      var all = document.createElement("option");
      all.value = "";
      all.textContent = config.directorLabel || "全部";
      directorFilter.appendChild(all);
      directors.forEach(function (name) {
        var option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        directorFilter.appendChild(option);
      });
      if (current && directors.indexOf(current) !== -1) directorFilter.value = current;
    }

    fetch(config.file + "?v=" + Date.now(), { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        items = (data.items || []).slice().sort(function (a, b) {
          var byFinish = String(b.finish || "").localeCompare(String(a.finish || ""));
          if (byFinish !== 0) return byFinish;
          return String(a.release || "").localeCompare(String(b.release || ""));
        });
        fillDirectors();
        render();
      })
      .catch(function () {
        if (count) count.textContent = "读取失败";
        if (empty) empty.hidden = false;
        if (matchEmpty) matchEmpty.hidden = true;
      });
  }

  configs.forEach(init);
})();
