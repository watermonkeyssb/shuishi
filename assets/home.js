(function () {
  "use strict";

  var fmt = function (n) {
    return Number(n || 0).toLocaleString("zh-CN");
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

  var setText = function (id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  };

  var statusMeta = {
    ok: { label: "成功", cls: "ok", mark: "✓" },
    warn: { label: "部分失败", cls: "warn", mark: "!" },
    fail: { label: "失败", cls: "fail", mark: "×" },
  };

  fetch("data/index.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      var totals = data.totals || {};
      setText("stat-total", fmt(totals.items));
      setText("stat-anime", fmt(totals.anime));
      setText("stat-bili", fmt(totals.bilibili));
      setText("stat-douban", fmt(totals.douban));
      setText("net-anime", fmt(totals.anime));
      setText("net-bili", fmt(totals.bilibili));
      setText("net-douban", fmt(totals.douban));
      setText("term-total", fmt(totals.items));

      var generated = data.generated_at ? new Date(data.generated_at) : null;
      if (generated && !Number.isNaN(generated.getTime())) {
        setText("now-date", generated.getFullYear() + "-" + pad(generated.getMonth() + 1));
        setText("footer-updated", generated.toLocaleString("zh-CN", { hour12: false }));
      }

      var last = data.last_run;
      if (last) {
        var meta = statusMeta[last.status] || statusMeta.ok;
        setText("term-last", timeLabel(last.finished_at) + " · " + last.label + " " + meta.mark);
      } else {
        setText("term-last", "还没有运行记录");
      }

      var tbody = document.getElementById("home-runs");
      if (!tbody) return;
      var runs = (data.runs || []).slice(0, 3);
      if (!runs.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="muted">还没有运行记录，去跑一只爬虫。</td></tr>';
        return;
      }
      tbody.replaceChildren.apply(tbody, runs.map(function (run) {
        var meta = statusMeta[run.status] || statusMeta.ok;
        var tr = document.createElement("tr");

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
        tdCount.textContent = fmt(run.saved);

        var tdNote = document.createElement("td");
        tdNote.dataset.label = "备注";
        tdNote.className = "muted";
        tdNote.textContent = run.note || run.params || "—";

        tr.append(tdTime, tdLabel, tdStatus, tdCount, tdNote);
        return tr;
      }));
    })
    .catch(function (err) {
      setText("term-last", "数据读取失败：" + err.message);
      var tbody = document.getElementById("home-runs");
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="5" class="muted">数据读取失败，请通过本地 HTTP 服务打开本站。</td></tr>';
      }
    });
})();
