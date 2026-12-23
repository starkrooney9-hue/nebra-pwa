// Backend API URL (We will connect this in Step 2)
const API_BASE_URL = "https://nebra-pwa-backend-production.up.railway.app/api";

const menuToggleBtn = document.getElementById("menu-toggle-btn");
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const newChatBtn = document.getElementById("new-chat-btn");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const messagesContainer = document.getElementById("messages-container");
const chatArea = document.getElementById("chat-area");
const fileInput = document.getElementById("file-input");

let activeConversationId = null;

function toggleSidebar() {
  sidebar.classList.toggle("hidden");
  sidebarBackdrop.classList.toggle("hidden");
}

menuToggleBtn.addEventListener("click", toggleSidebar);
// disabled legacy sidebarBackdrop toggle

newChatBtn.addEventListener("click", () => {
  activeConversationId = null;
  messagesContainer.innerHTML = "";
  toggleSidebar();
});

function appendMessage(text, sender) {
  const div = document.createElement("div");
  div.className = `message ${sender}`;
  div.textContent = text;
  messagesContainer.appendChild(div);
  chatArea.scrollTop = chatArea.scrollHeight;
  return div;
}
async function handleSend() {
  const text = messageInput.value.trim();
  if (!text) return;

  appendMessage(text, "user");
  messageInput.value = "";

  const aiDiv = appendMessage("...", "ai");

  try {
    let streamed = false;
            await nebra.streamMessage({
          content: text,
          conversationId: activeConversationId,

      onToken: (_chunk, fullText) => {
        if (!streamed) {
          aiDiv.textContent = "";
          streamed = true;
        }
        aiDiv.textContent = fullText;
        chatArea.scrollTop = chatArea.scrollHeight;
      },
    });

    if (!response.ok) throw new Error("Backend offline");
    const data = await response.json();
    appendMessage(data.reply, "ai");
  } catch (err) {
  appendMessage(`Error: ${err.message}`, "ai");
}

}

sendBtn.addEventListener("click", handleSend);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSend();
});

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  appendMessage(`Attached: ${file.name}`, "user");
  try {
    await nebra.uploadFile(file);
  } catch (_err) {
    // Keep UI responsive if backend is offline
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}


(function(){
  const drawer = document.getElementById("nebra-drawer");
  const backdrop = document.getElementById("nebra-drawer-backdrop");
  if (!drawer || !backdrop) return;
  const setOpen = (o) => { drawer.classList.toggle("is-open", o); drawer.setAttribute("aria-hidden", String(!o)); backdrop.hidden = !o; };
  document.addEventListener("click", (e) => {
    const t = e.target.closest('[aria-label*="menu" i], [data-menu-toggle], .menu-btn, .hamburger, #menu-btn');
    if (t && !drawer.contains(t)) { e.preventDefault(); setOpen(!drawer.classList.contains("is-open")); return; }
    if (e.target === backdrop) { setOpen(false); return; }
    const nav = e.target.closest("[data-nebra-nav]");
    if (nav) {
      const panel = document.getElementById("nebra-images-view") || document.querySelector("[data-nebra-images-panel]");
      if (panel) panel.classList.toggle("is-active", nav.getAttribute("data-nebra-nav") === "images");
      setOpen(false);
    }
  });
})();


(function(){
  const STORAGE_KEY = "nebra_sessions_v1";
  const PREF_KEY = "nebra_prefs_v1";
  const drawer = document.getElementById("nebra-drawer");
  const backdrop = document.getElementById("nebra-drawer-backdrop");
  const chatsEl = document.getElementById("nebra-drawer-chats");
  const wsModal = document.getElementById("nebra-workspace-modal");
  const wsBackdrop = document.getElementById("nebra-workspace-backdrop");
  const wsTitle = document.getElementById("nebra-ws-title");
  const wsBody = document.getElementById("nebra-ws-body");
  const wsClose = document.getElementById("nebra-ws-close");
  if (!drawer || !backdrop) return;

  const loadSessions = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
  };
  const saveSessions = (list) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 30))); } catch {}
  };
  let sessions = loadSessions();
  if (!sessions.length) {
    sessions = [{ id: "s_" + Date.now(), title: "Current Session", messages: [], updatedAt: Date.now() }];
    saveSessions(sessions);
  }
  let activeId = sessions[0].id;

  const setDrawerOpen = (open) => {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    backdrop.hidden = !open;
  };
  const closeWs = () => {
    if (!wsModal || !wsBackdrop) return;
    wsModal.classList.remove("is-open");
    wsModal.setAttribute("aria-hidden", "true");
    wsBackdrop.hidden = true;
  };
  const openWs = (title, renderFn) => {
    if (!wsModal || !wsBackdrop || !wsTitle || !wsBody) return;
    wsTitle.textContent = title;
    wsBody.innerHTML = "";
    renderFn(wsBody);
    wsModal.classList.add("is-open");
    wsModal.setAttribute("aria-hidden", "false");
    wsBackdrop.hidden = false;
  };

  const renderChats = () => {
    if (!chatsEl) return;
    chatsEl.innerHTML = "";
    sessions.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nebra-chat-item" + (s.id === activeId ? " is-active" : "");
      btn.innerHTML = `<span class="nebra-chat-item-title">${(s.title || "New Chat").replace(/</g, "&lt;")}</span>`;
      btn.addEventListener("click", () => {
        activeId = s.id;
        renderChats();
        closeWs();
        setDrawerOpen(false);
        const input = document.querySelector("textarea, input[type='text']");
        if (input) input.focus();
      });
      chatsEl.appendChild(btn);
    });
  };

  const recordUserPrompt = (text) => {
    const clean = (text || "").trim();
    if (!clean) return;
    let cur = sessions.find((s) => s.id === activeId);
    if (!cur) {
      cur = { id: "s_" + Date.now(), title: clean.slice(0, 42), messages: [], updatedAt: Date.now() };
      sessions.unshift(cur);
      activeId = cur.id;
    } else if (cur.title === "Current Session" || cur.title === "New Chat") {
      cur.title = clean.slice(0, 42);
    }
    cur.messages.push({ role: "user", text: clean, at: Date.now() });
    cur.updatedAt = Date.now();
    sessions = [cur, ...sessions.filter((s) => s.id !== cur.id)];
    saveSessions(sessions);
    renderChats();
  };

  document.addEventListener("submit", (e) => {
    const field = e.target.querySelector("textarea, input[type='text']");
    if (field && field.value.trim()) recordUserPrompt(field.value);
  }, true);

  document.addEventListener("click", (e) => {
    if (wsClose && e.target === wsClose) { closeWs(); return; }
    if (wsBackdrop && e.target === wsBackdrop) { closeWs(); return; }
    if (backdrop && e.target === backdrop) { setDrawerOpen(false); return; }

    const trigger = e.target.closest('[aria-label*="menu" i], [data-menu-toggle], .menu-btn, .hamburger, #menu-btn');
    if (trigger && !drawer.contains(trigger) && !(wsModal && wsModal.contains(trigger))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      setDrawerOpen(!drawer.classList.contains("is-open"));
      return;
    }

    const newImg = e.target.closest('[data-nebra-action="new-image"]');
    if (newImg) {
      e.preventDefault();
      e.stopPropagation();
      setDrawerOpen(false);
      openWs("New Image", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><p>Describe an image to send to your Railway /api/images backend.</p><input id="nebra-img-prompt" class="nebra-ws-input" placeholder="e.g. Sunset over Koch Goma"><br><br><button id="nebra-img-run" class="nebra-ws-btn" type="button">Queue Prompt</button><pre id="nebra-img-status"></pre></div>`;
        body.querySelector("#nebra-img-run").onclick = () => {
          const p = body.querySelector("#nebra-img-prompt").value.trim();
          body.querySelector("#nebra-img-status").textContent = p ? "Saved prompt: " + p + " (connect Railway /api/images/generate next)" : "Enter a prompt first.";
        };
      });
      return;
    }

    const nav = e.target.closest("[data-nebra-nav]");
    if (!nav) return;
    e.preventDefault();
    e.stopPropagation();
    const target = nav.getAttribute("data-nebra-nav");
    setDrawerOpen(false);

    if (target === "chat") {
      const fresh = { id: "s_" + Date.now(), title: "New Chat", messages: [], updatedAt: Date.now() };
      sessions.unshift(fresh);
      activeId = fresh.id;
      saveSessions(sessions);
      renderChats();
      closeWs();
      const input = document.querySelector("textarea, input[type='text']");
      if (input) input.focus();
      return;
    }

    if (target === "images") {
      openWs("Images", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Nebra Images</strong><p>Saved creations and Railway <code>/api/images/*</code> controls live here—kept off the main chat screen.</p></div>`;
      });
    } else if (target === "library") {
      openWs("Library", (body) => {
        const totalMsgs = sessions.reduce((acc, s) => acc + (s.messages ? s.messages.length : 0), 0);
        body.innerHTML = `<div class="nebra-ws-card"><strong>${sessions.length} Saved Chats</strong><p>${totalMsgs} recorded messages stored locally on this device.</p></div>`;
      });
    } else if (target === "customize") {
      const prefs = JSON.parse(localStorage.getItem(PREF_KEY) || '{"tone":"Concise","language":"English"}');
      openWs("Customize", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><label>Response style</label><input id="nebra-tone" class="nebra-ws-input" value="${prefs.tone}"><br><br><button id="nebra-save-pref" class="nebra-ws-btn" type="button">Save</button></div>`;
        body.querySelector("#nebra-save-pref").onclick = () => {
          localStorage.setItem(PREF_KEY, JSON.stringify({ ...prefs, tone: body.querySelector("#nebra-tone").value.trim() || "Concise" }));
          closeWs();
        };
      });
    } else if (target === "projects") {
      openWs("Projects", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Nebra PWA</strong><p>Frontend: Vercel · Backend: Railway</p></div>`;
      });
    } else if (target === "remote") {
      openWs("Remote", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Backend Status</strong><p>Configure your Railway API base URL in <code>nebra-integration.js</code>.</p></div>`;
      });
    } else if (target === "profile") {
      openWs("Profile", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Nebra Account</strong><p>Local PWA profile · Preferences saved in <code>nebra_prefs_v1</code>.</p></div>`;
      });
    } else if (target === "explore") {
      openWs("Explore", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Quick Prompts</strong><p>Try: "Summarize today's notes" or "Draft a release checklist".</p></div>`;
      });
    }
  }, true);

  renderChats();
})();
