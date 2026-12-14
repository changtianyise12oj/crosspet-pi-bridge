// CrossPet Pi Bridge: 设置页外挂
// 在「设置 -> 接入 AI -> 已接入」中展示 Pi Coding Agent 状态、当前模型与最近活动时间
// 同源读取 pi-bridge/state.json（经 https://crosspet.app/ 映射），零端口、零拦截。
(function () {
  if (window.__crosspetPiBridgeSettingsLoaded) return;
  window.__crosspetPiBridgeSettingsLoaded = true;

  const STATE_URL = "pi-bridge/state.json";
  let snap = { seenAt: null, character: null, provider: "", model: "" };
  let injecting = false;

  function showToast(msg) {
    try {
      if (typeof toast === "function") return toast(msg);
      if (typeof window.toast === "function") return window.toast(msg);
    } catch {}
  }

  function getAppState() {
    try {
      if (typeof state !== "undefined" && state) return state;
    } catch {}
    return window.state || null;
  }

  function formatAgo(secAgo) {
    try {
      if (typeof agoText === "function") return agoText(secAgo);
    } catch {}
    if (secAgo < 60) return "刚刚";
    if (secAgo < 3600) return Math.floor(secAgo / 60) + " 分钟前";
    if (secAgo < 86400) return Math.floor(secAgo / 3600) + " 小时前";
    return Math.floor(secAgo / 86400) + " 天前";
  }

  async function refreshState() {
    try {
      const res = await fetch(STATE_URL + "?t=" + Date.now(), { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === "object") {
          const seenNum = Number(data.seenAt);
          snap.seenAt = Number.isFinite(seenNum) && seenNum > 0 ? seenNum : null;
          snap.character = data.character || null;
          snap.provider = data.provider || "";
          snap.model = data.model || "";
        }
      }
    } catch {}
    injectPiIntegrationRow();
  }

  function buildPiFace() {
    const box = document.createElement("div");
    box.className = "ai-face";
    const appState = getAppState();
    const chars = appState?.characters || [];
    const matched = snap.character ? chars.find((c) => c.id === snap.character) : null;
    if (matched?.images?.avatar) {
      if (/^#[0-9a-f]{6}$/i.test(matched.accent || "")) {
        box.setAttribute("style", `--k: ${matched.accent}`);
      }
      const img = document.createElement("img");
      img.src = matched.images.avatar;
      img.alt = "";
      box.append(img);
    } else {
      box.textContent = "P";
    }
    return box;
  }

  function injectPiIntegrationRow() {
    if (injecting) return;
    const container = document.getElementById("integrations");
    if (!container) return;

    injecting = true;
    try {
      container.querySelectorAll("#piBridgeIntegrationRow").forEach((n) => n.remove());

      const cards = Array.from(container.querySelectorAll(".card"));
      let installedCard = cards.find((c) => c.querySelector("h2")?.textContent?.startsWith("已接入"));
      if (!installedCard) {
        installedCard = document.createElement("div");
        installedCard.className = "card";
        const h = document.createElement("h2");
        h.textContent = "已接入";
        const em = document.createElement("em");
        em.textContent = "0";
        h.append(em);
        installedCard.append(h);
        container.prepend(installedCard);
      }

      const row = document.createElement("div");
      row.className = "item";
      row.id = "piBridgeIntegrationRow";

      const label = document.createElement("div");
      label.className = "label";
      label.textContent = "Pi Coding Agent";

      const parts = ["按模型自动换角色"];
      if (snap.model) parts.push(`当前：${snap.model}`);
      const nowSec = Math.floor(Date.now() / 1000);
      const hasSeen = typeof snap.seenAt === "number" && snap.seenAt > 0;
      if (hasSeen) {
        parts.push(`上次收到消息：${formatAgo(Math.max(0, nowSec - snap.seenAt))}`);
      } else {
        parts.push("还没收到过它的消息：在 Pi 发一条消息试试");
      }

      const note = document.createElement("small");
      note.textContent = parts.join("；");
      if (!hasSeen) note.className = "warn";
      label.appendChild(note);

      const ctl = document.createElement("div");
      ctl.className = "ctl";

      const tag = document.createElement("span");
      tag.className = "tag " + (hasSeen ? "ok" : "warn");
      tag.textContent = hasSeen ? "已接入" : "已接入 · 没动静";

      const refreshBtn = document.createElement("button");
      refreshBtn.textContent = "刷新";
      refreshBtn.onclick = async () => {
        refreshBtn.disabled = true;
        await refreshState();
        refreshBtn.disabled = false;
        showToast("Pi 状态已刷新");
      };

      ctl.append(tag, refreshBtn);
      row.append(buildPiFace(), label, ctl);
      installedCard.appendChild(row);

      const countEl = installedCard.querySelector("h2 em");
      if (countEl) {
        countEl.textContent = String(installedCard.querySelectorAll(":scope > .item").length);
      }
    } finally {
      injecting = false;
    }
  }

  function hookRenderIntegrations() {
    if (typeof window.renderIntegrations === "function" && !window.renderIntegrations.__piBridgeWrapped) {
      const orig = window.renderIntegrations;
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        try {
          injectPiIntegrationRow();
        } catch {}
        return res;
      };
      wrapped.__piBridgeWrapped = true;
      window.renderIntegrations = wrapped;
    }
  }

  function observeIntegrations() {
    const container = document.getElementById("integrations");
    if (!container) return;
    const mo = new MutationObserver(() => {
      if (!injecting && !document.getElementById("piBridgeIntegrationRow")) {
        injectPiIntegrationRow();
      }
    });
    mo.observe(container, { childList: true });
  }

  hookRenderIntegrations();
  observeIntegrations();
  setTimeout(refreshState, 150);
  setInterval(refreshState, 15000);
})();
