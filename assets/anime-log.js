(function () {
  "use strict";

  var list = document.getElementById("anime-log-list");
  var count = document.getElementById("anime-log-count");
  var empty = document.getElementById("anime-log-empty");
  if (!list || !count) return;

  function dateLabel(value) {
    if (!value) return "";
    var parts = String(value).split("-");
    if (parts.length !== 3) return value;
    return parts[0] + "." + parts[1] + "." + parts[2];
  }

  function card(item) {
    var article = document.createElement("article");
    article.className = "anime-log-card";

    var head = document.createElement("div");
    head.className = "anime-log-head";

    var title = document.createElement("h3");
    title.textContent = item.title || "未命名";
    head.appendChild(title);

    if (item.score != null && item.score !== "") {
      var score = document.createElement("span");
      score.className = "anime-log-score";
      score.textContent = "★ " + Number(item.score).toFixed(1);
      head.appendChild(score);
    }

    var meta = document.createElement("p");
    meta.className = "anime-log-meta";
    var start = dateLabel(item.start);
    var finish = dateLabel(item.finish);
    if (start || finish) {
      meta.textContent = (start ? start + " 开始" : "开始时间未记") + "　→　" + (finish ? finish + " 看完" : "还没看完");
    }

    var review = document.createElement("p");
    review.className = "anime-log-review";
    review.textContent = item.review || "还没有写简评。";

    article.appendChild(head);
    if (meta.textContent) article.appendChild(meta);
    article.appendChild(review);

    if (item.link) {
      var link = document.createElement("a");
      link.className = "anime-log-link";
      link.href = item.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "条目 ↗";
      article.appendChild(link);
    }

    return article;
  }

  fetch("data/anime-log.json?v=" + Date.now(), { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      var items = (data.items || []).slice().sort(function (a, b) {
        return String(b.finish || "").localeCompare(String(a.finish || ""));
      });
      count.textContent = items.length ? "共 " + items.length + " 部" : "0 部";
      if (!items.length) {
        list.replaceChildren();
        if (empty) empty.hidden = false;
        return;
      }
      if (empty) empty.hidden = true;
      list.replaceChildren.apply(list, items.map(card));
    })
    .catch(function (err) {
      count.textContent = "读取失败";
      if (empty) {
        empty.hidden = false;
        empty.textContent = "读取 data/anime-log.json 失败：" + err.message;
      }
    });
})();
