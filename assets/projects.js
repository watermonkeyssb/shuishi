(function () {
  "use strict";

  var FILE = "data/projects.json";
  var REPO = "watermonkeyssb/shuishi";
  var grid = document.getElementById("project-grid");
  var dialog = document.getElementById("project-dialog");
  var form = document.getElementById("project-form");
  var button = document.getElementById("add-project");
  var status = document.getElementById("p-status");
  var tokenInput = document.getElementById("p-token");
  var rememberInput = document.getElementById("p-remember");
  if (!grid || !dialog || !form || !button) return;

  var projects = [];

  function setStatus(text, kind) {
    if (!status) return;
    status.textContent = text;
    status.className = "editor-status" + (kind ? " is-" + kind : "");
  }

  function makeCard(item) {
    var card = document.createElement("article");
    card.className = "project-card";
    card.dataset.dynamicProject = "true";

    var top = document.createElement("div");
    top.className = "p-top";
    var no = document.createElement("span");
    no.className = "p-no";
    no.textContent = "NEW / " + (item.time || "未记时间");
    var badge = document.createElement("span");
    badge.className = "status ok";
    badge.textContent = "新增";
    top.append(no, badge);

    var title = document.createElement("h2");
    title.textContent = item.title || "未命名项目";
    var en = document.createElement("span");
    en.textContent = item.github ? "GITHUB" : "PROJECT";
    title.appendChild(en);

    var desc = document.createElement("p");
    desc.textContent = item.description || "还没有写简介。";

    var stack = document.createElement("ul");
    stack.className = "stack";
    (item.tags || []).slice(0, 6).forEach(function (tag) {
      var li = document.createElement("li");
      li.textContent = tag;
      stack.appendChild(li);
    });
    if (!stack.children.length) {
      var li = document.createElement("li");
      li.textContent = "项目";
      stack.appendChild(li);
    }

    var foot = document.createElement("div");
    foot.className = "p-foot";
    var time = document.createElement("span");
    time.textContent = item.time || "新增";
    foot.appendChild(time);
    if (item.github) {
      var link = document.createElement("a");
      link.href = item.github;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "GitHub ↗";
      foot.appendChild(link);
    }

    card.append(top, title, desc, stack, foot);
    return card;
  }

  function render() {
    grid.querySelectorAll("[data-dynamic-project]").forEach(function (node) { node.remove(); });
    projects.slice().reverse().forEach(function (item) {
      grid.prepend(makeCard(item));
    });
  }

  function b64(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  async function ghGet(token) {
    var res = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + FILE + "?ref=main", {
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 404) return { sha: null };
    if (!res.ok) throw new Error("GitHub 读取失败 HTTP " + res.status);
    return await res.json();
  }

  async function publish(token) {
    var current = await ghGet(token);
    var content = JSON.stringify({ updated_at: new Date().toISOString(), items: projects }, null, 2) + "\n";
    var body = {
      message: "Add project from projects page",
      content: b64(content),
      branch: "main",
    };
    if (current.sha) body.sha = current.sha;
    var res = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + FILE, {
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

  function tagsOf(value) {
    return String(value || "").split(/[,，、]/).map(function (tag) { return tag.trim(); }).filter(Boolean);
  }

  function openDialog() {
    var local = localStorage.getItem("shuishi:gh-token");
    var session = sessionStorage.getItem("shuishi:gh-token");
    if (local) {
      tokenInput.value = local;
      rememberInput.checked = true;
    } else if (session) {
      tokenInput.value = session;
    }
    setStatus("");
    dialog.showModal();
  }

  function closeDialog() { dialog.close(); }

  function download() {
    var content = JSON.stringify({ updated_at: new Date().toISOString(), items: projects }, null, 2) + "\n";
    var blob = new Blob([content], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "projects.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus("已下载 projects.json，手动放到 data/ 后提交。", "ok");
  }

  button.addEventListener("click", openDialog);
  document.querySelectorAll("[data-close-project]").forEach(function (el) {
    el.addEventListener("click", closeDialog);
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) closeDialog();
  });
  document.getElementById("p-download").addEventListener("click", download);

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var title = document.getElementById("p-title").value.trim();
    if (!title) {
      setStatus("项目名称不能为空。", "bad");
      return;
    }
    var token = tokenInput.value.trim() || localStorage.getItem("shuishi:gh-token") || sessionStorage.getItem("shuishi:gh-token") || "";
    if (rememberInput.checked) localStorage.setItem("shuishi:gh-token", token);
    else localStorage.removeItem("shuishi:gh-token");
    if (token) sessionStorage.setItem("shuishi:gh-token", token);

    var item = {
      title: title,
      time: document.getElementById("p-time").value.trim(),
      description: document.getElementById("p-desc").value.trim(),
      tags: tagsOf(document.getElementById("p-tags").value),
      github: document.getElementById("p-github").value.trim(),
      created_at: new Date().toISOString(),
    };
    projects.unshift(item);
    render();
    form.reset();
    tokenInput.value = token;
    setStatus("已加入本页。", "ok");

    if (!token) {
      setStatus("已加入本页，但还没发布：填 Token 或下载 JSON 后手动提交。", "warn");
      return;
    }
    var saveButton = document.getElementById("p-save");
    saveButton.disabled = true;
    setStatus("提交到 GitHub…", "loading");
    try {
      await publish(token);
      setStatus("已发布。等 1–2 分钟 GitHub Pages 自动更新。", "ok");
      setTimeout(closeDialog, 900);
    } catch (err) {
      projects.shift();
      render();
      setStatus("发布失败：" + err.message + "（已撤回本页卡片，可重试）", "bad");
    } finally {
      saveButton.disabled = false;
    }
  });

  fetch(FILE + "?v=" + Date.now(), { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      projects = (Array.isArray(data.items) ? data.items : []).concat(projects);
      render();
    })
    .catch(function () {});
})();
