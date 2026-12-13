// CrossPet Pi Bridge: 设置页外挂
// 在「设置 -> 接入 AI -> 已接入」中展示 Pi Coding Agent 状态、当前模型与最近活动时间
(function () {
  if (window.__crosspetPiBridgeSettingsLoaded) return;
  window.__crosspetPiBridgeSettingsLoaded = true;

  const SEEN_URL = "https://crosspet.data/state/seen-pi";
  const HOST_URL = "https://crosspet.data/state/pi-host.json";

  let snap = { seenAt: null, host: null };

  function formatAgo(secAgo) {
    if (typeof window.agoText === "function") return window.agoText(secAgo);
    if (secAgo < 60) return "刚刚";
    if (secAgo < 3600) return Math.floor(secAgo / 60) + " 分钟前";
    if (secAgo < 86400) return Math.floor(secAgo / 3600) + " 小时前";
    return Math.floor(secAgo / 86400) + " 天前";
  }

  async function refreshState() {
    const t = Date.now();
    const [seenRes, hostRes] = await Promise.allSettled([
      fetch(SEEN_URL + "?t=" + t, { cache: "no-store" }),
      fetch(HOST_URL + "?t=" + t, { cache: "no-store" }),
    ]);

    if (seenRes.status === "fulfilled" && seenRes.value.ok) {
      const n = Number((await seenRes.value.text()).trim());
      snap.seenAt = Number.isFinite(n) && n > 0 ? n : null;
    }
    if (hostRes.status === "fulfilled" && hostRes.value.ok) {
      try {
        snap.host = await hostRes.value.json();
      } catch {}
    }

    injectPiIntegrationRow();
  }

  function buildPiFace() {
    const box = document.createElement("div");
    box.className = "ai-face";
    const charId = snap.host?.character;
    const chars = (typeof window.state !== "undefined" && window.state?.characters) || [];
    const matched = charId ? chars.find((c) => c.id === charId) : null;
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
    const container = document.getElementById("integrations");
    if (!container) return;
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
    if (snap.host?.model) parts.push(`当前：${snap.host.model}`);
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
      if (typeof window.toast === "function") {
        window.toast("Pi 状态已刷新");
      }
    };

    ctl.append(tag, refreshBtn);
    row.append(buildPiFace(), label, ctl);
    installedCard.appendChild(row);

    const countEl = installedCard.querySelector("h2 em");
    if (countEl) {
      countEl.textContent = String(installedCard.querySelectorAll(":scope > .item").length);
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

  hookRenderIntegrations();
  setTimeout(refreshState, 200);
  setInterval(refreshState, 15000);
})();
