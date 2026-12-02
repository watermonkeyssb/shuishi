(function () {
  "use strict";

  var body = document.getElementById("log-body");
  if (!body) return;

  var sections = {
    crawler: document.getElementById("crawler-log"),
    changelog: document.getElementById("changelog"),
    anime: document.getElementById("anime-log"),
    movie: document.getElementById("movie-log"),
  };
  var viewButtons = Array.prototype.slice.call(document.querySelectorAll("[data-log-view]"));
  var hashes = { crawler: "#crawler-log", changelog: "#changelog", anime: "#anime-log", movie: "#movie-log" };

  function showLogView(name, updateHash) {
    if (!sections[name]) return;
    Object.keys(sections).forEach(function (key) {
      if (sections[key]) sections[key].hidden = key !== name;
    });
    viewButtons.forEach(function (button) {
      var active = button.getAttribute("data-log-view") === name;
      button.classList.toggle("is-on", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (updateHash) {
      try {
        history.replaceState(null, "", hashes[name]);
      } catch (err) {}
    }
  }

  viewButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      showLogView(button.getAttribute("data-log-view"), true);
    });
  });

  var initialView = location.hash === "#crawler-log" ? "crawler"
    : location.hash === "#changelog" ? "changelog"
    : location.hash === "#movie-log" ? "movie"
    : "anime";
  showLogView(initialView, false);

  var state = { status: "all", query: "" };
  var rows = [];

  var statusMeta = {
    ok: { label: "成功", cls: "ok" },
    warn: { label: "部分失败", cls: "warn" },
    fail: { label: "失败", cls: "fail" },
  };

  var pad = function (n) {
    return String(n).padStart(2, "0");
  };

  var timeLabel = function (iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  };

  var durationLabel = function (seconds) {
    var value = Number(seconds || 0);
    if (value >= 60) {
      return Math.floor(value / 60) + "m " + Math.round(value % 60) + "s";
    }
    return value.toFixed(1).replace(/\.0$/, "") + "s";
  };

  var setText = function (id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  };

  fetch("data/logs.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      var summary = data.summary || {};
      setText("sum-runs", summary.runs || 0);
      setText("sum-ok", summary.ok || 0);
      setText("sum-bad", (summary.warn || 0) + (summary.fail || 0));
      setText("sum-items", Number(summary.saved || 0).toLocaleString("zh-CN"));
      setText("footer-updated", data.generated_at ? new Date(data.generated_at).toLocaleString("zh-CN", { hour12: false }) : "—");

      renderChart(data.daily || []);
      rows = data.runs || [];
      renderRows();
    })
    .catch(function (err) {
      setText("log-count", "日志读取失败：" + err.message);
      body.innerHTML = '<tr><td colspan="6" class="muted">读取 data/logs.json 失败，请通过本地 HTTP 服务打开本站。</td></tr>';
    });

  function renderChart(daily) {
    var chart = document.getElementById("log-chart");
    if (!chart) return;
    var max = Math.max.apply(null, daily.map(function (item) { return item.count || 0; }).concat([1]));
    chart.replaceChildren.apply(chart, daily.map(function (item) {
      var wrap = document.createElement("div");
      wrap.className = "bar-wrap";
      wrap.title = item.date + "：" + Number(item.count || 0).toLocaleString("zh-CN") + " 条";
      var value = document.createElement("b");
      value.className = "bar-value";
      value.textContent = Number(item.count || 0).toLocaleString("zh-CN");
      var bar = document.createElement("div");
      bar.className = "bar" + (item.count ? "" : " is-zero");
      bar.style.setProperty("--h", Math.max(3, Math.round((item.count || 0) / max * 100)) + "%");
      var label = document.createElement("span");
      label.textContent = item.date;
      wrap.append(value, bar, label);
      return wrap;
    }));
    var total = daily.reduce(function (sum, item) { return sum + (item.count || 0); }, 0);
    chart.setAttribute("aria-label", "最近 7 天抓取量，共 " + total + " 条：" + daily.map(function (item) {
      return item.date + " " + item.count + " 条";
    }).join("，"));
  }

  function renderRows() {
    var query = state.query.trim().toLowerCase();
    var visible = 0;
    var elements = rows.map(function (run) {
      var meta = statusMeta[run.status] || statusMeta.ok;
      var tr = document.createElement("tr");
      tr.dataset.status = run.status;

      var tdTime = document.createElement("td");
      tdTime.dataset.label = "时间";
      tdTime.textContent = timeLabel(run.finished_at);

      var tdLabel = document.createElement("td");
      tdLabel.dataset.label = "目标";
      tdLabel.className = "target";
      tdLabel.textContent = run.label;

      var tdStatus = document.createElement("td");
      tdStatus.dataset.label = "状态";
      var status = document.createElement("span");
      status.className = "status " + meta.cls;
      status.textContent = meta.label;
      tdStatus.appendChild(status);

      var tdCount = document.createElement("td");
      tdCount.dataset.label = "条目";
      tdCount.className = "num";
      tdCount.textContent = Number(run.saved || 0).toLocaleString("zh-CN");

      var tdDuration = document.createElement("td");
      tdDuration.dataset.label = "耗时";
      tdDuration.className = "num";
      tdDuration.textContent = durationLabel(run.duration);

      var tdNote = document.createElement("td");
      tdNote.dataset.label = "备注";
      tdNote.className = "muted";
      tdNote.textContent = run.note || "—";

      tr.append(tdTime, tdLabel, tdStatus, tdCount, tdDuration, tdNote);

      var matchesStatus = state.status === "all" || run.status === state.status;
      var matchesText = !query || tr.textContent.toLowerCase().indexOf(query) !== -1;
      var show = matchesStatus && matchesText;
      tr.hidden = !show;
      if (show) visible += 1;
      return tr;
    });

    body.replaceChildren.apply(body, elements);
    setText("log-count", "显示 " + visible + " / " + rows.length + " 条记录");
    var empty = document.getElementById("log-empty");
    if (empty) empty.hidden = visible > 0;
  }

  var search = document.getElementById("log-search");
  if (search) {
    search.addEventListener("input", function () {
      state.query = search.value;
      renderRows();
    });
  }

  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-log-status]"));
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      state.status = chip.dataset.logStatus;
      chips.forEach(function (other) {
        other.classList.toggle("is-on", other === chip);
      });
      renderRows();
    });
  });
})();
