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

  var dateKey = function (iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || "未知").slice(0, 10);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };

  var dayLabel = function (iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || "—");
    return pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };

  var exactTime = function (iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso || "—";
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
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
    var filtered = rows.filter(function (run) {
      var matchesStatus = state.status === "all" || run.status === state.status;
      var haystack = [run.label, run.note, run.params, run.dataset, run.finished_at].join(" ").toLowerCase();
      var matchesText = !query || haystack.indexOf(query) !== -1;
      return matchesStatus && matchesText;
    });

    var groups = {};
    var order = [];
    filtered.forEach(function (run) {
      var key = dateKey(run.finished_at);
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(run);
    });

    var elements = [];
    order.forEach(function (key) {
      var runs = groups[key];
      var statuses = runs.map(function (run) { return run.status; });
      var aggregate = statuses.indexOf("fail") !== -1 ? "fail" : statuses.indexOf("warn") !== -1 ? "warn" : "ok";
      var meta = statusMeta[aggregate] || statusMeta.ok;
      var saved = runs.reduce(function (sum, run) { return sum + Number(run.saved || 0); }, 0);
      var duration = runs.reduce(function (sum, run) { return sum + Number(run.duration || 0); }, 0);

      var labelCounts = {};
      runs.forEach(function (run) {
        labelCounts[run.label] = (labelCounts[run.label] || 0) + 1;
      });
      var labelText = Object.keys(labelCounts).map(function (label) {
        return labelCounts[label] > 1 ? label + " ×" + labelCounts[label] : label;
      }).join(" / ");

      var day = document.createElement("tr");
      day.className = "log-day";
      day.dataset.date = key;
      day.dataset.status = aggregate;
      day.tabIndex = 0;
      day.setAttribute("aria-expanded", "false");

      var tdTime = document.createElement("td");
      tdTime.dataset.label = "时间";
      var arrow = document.createElement("span");
      arrow.className = "day-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "▸";
      var date = document.createTextNode(dayLabel(runs[0].finished_at));
      var count = document.createElement("span");
      count.className = "day-count";
      count.textContent = runs.length + " 次";
      tdTime.append(arrow, date, count);

      var tdLabel = document.createElement("td");
      tdLabel.dataset.label = "目标";
      tdLabel.className = "target";
      tdLabel.textContent = labelText;

      var tdStatus = document.createElement("td");
      tdStatus.dataset.label = "状态";
      var status = document.createElement("span");
      status.className = "status " + meta.cls;
      status.textContent = meta.label;
      tdStatus.appendChild(status);

      var tdCount = document.createElement("td");
      tdCount.dataset.label = "条目";
      tdCount.className = "num";
      tdCount.textContent = Number(saved || 0).toLocaleString("zh-CN");

      var tdDuration = document.createElement("td");
      tdDuration.dataset.label = "耗时";
      tdDuration.className = "num";
      tdDuration.textContent = durationLabel(duration);

      var tdNote = document.createElement("td");
      tdNote.dataset.label = "备注";
      tdNote.className = "muted";
      tdNote.textContent = runs.length + " 次运行，点击展开";

      day.append(tdTime, tdLabel, tdStatus, tdCount, tdDuration, tdNote);
      elements.push(day);

      var children = [];
      runs.forEach(function (run) {
        var runMeta = statusMeta[run.status] || statusMeta.ok;
        var tr = document.createElement("tr");
        tr.className = "log-run";
        tr.dataset.status = run.status;
        tr.hidden = true;

        var runTime = document.createElement("td");
        runTime.dataset.label = "时间";
        runTime.textContent = exactTime(run.finished_at);

        var runLabel = document.createElement("td");
        runLabel.dataset.label = "目标";
        runLabel.className = "target";
        runLabel.textContent = run.label;

        var runStatus = document.createElement("td");
        runStatus.dataset.label = "状态";
        var runPill = document.createElement("span");
        runPill.className = "status " + runMeta.cls;
        runPill.textContent = runMeta.label;
        runStatus.appendChild(runPill);

        var runCount = document.createElement("td");
        runCount.dataset.label = "条目";
        runCount.className = "num";
        runCount.textContent = Number(run.saved || 0).toLocaleString("zh-CN");

        var runDuration = document.createElement("td");
        runDuration.dataset.label = "耗时";
        runDuration.className = "num";
        runDuration.textContent = durationLabel(run.duration);

        var runNote = document.createElement("td");
        runNote.dataset.label = "备注";
        runNote.className = "muted";
        runNote.textContent = run.note || "—";

        tr.append(runTime, runLabel, runStatus, runCount, runDuration, runNote);
        children.push(tr);
        elements.push(tr);
      });

      var toggle = function () {
        var expanded = day.getAttribute("aria-expanded") === "true";
        day.setAttribute("aria-expanded", expanded ? "false" : "true");
        day.classList.toggle("is-open", !expanded);
        children.forEach(function (child) {
          child.hidden = expanded;
        });
      };
      day.addEventListener("click", toggle);
      day.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle();
        }
      });
    });

    body.replaceChildren.apply(body, elements);
    setText("log-count", "显示 " + order.length + " 天 · " + filtered.length + " / " + rows.length + " 条记录");
    var empty = document.getElementById("log-empty");
    if (empty) empty.hidden = filtered.length > 0;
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
