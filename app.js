// Backend API URL (We will connect this in Step 2)
const API_BASE_URL = "https://nebra-pwa-backend.onrender.com/api";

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
    let finalText = "";
    if (window.nebra && typeof window.nebra.streamMessage === "function") {
      try {
        await window.nebra.streamMessage({
          content: text,
          conversationId: activeConversationId,
          onToken: (_chunk, fullText) => {
            if (!streamed) {
              aiDiv.textContent = "";
              streamed = true;
            }
            finalText = fullText || "";
            aiDiv.textContent = finalText;
            chatArea.scrollTop = chatArea.scrollHeight;
          },
        });
      } catch (_streamErr) {
        streamed = false;
      }
    }
    if (!streamed) {
      const data = await (typeof window.nebraSendChat === "function"
        ? window.nebraSendChat(text, activeConversationId)
        : (async () => {
            const headers = { "Content-Type": "application/json" };
            const tok = localStorage.getItem("nebra_access_token") || localStorage.getItem("access_token") || "";
            if (tok) headers["Authorization"] = "Bearer " + tok;
            const res = await fetch(API_BASE_URL + "/chat", {
              method: "POST",
              headers,
              body: JSON.stringify(activeConversationId ? { content: text, conversation_id: activeConversationId } : { content: text }),
            });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(j.detail || j.message || ("HTTP " + res.status));
            return j;
          })());
      finalText = data.reply ?? data.response ?? data.content ?? data.message ?? "No response text returned.";
      if (data.conversation_id) activeConversationId = data.conversation_id;
      aiDiv.textContent = finalText;
      chatArea.scrollTop = chatArea.scrollHeight;
    }
  } catch (err) {
    aiDiv.textContent = `Error: ${err.message}`;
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

/* NEBRA_ACTIVE_RUNTIME_V2 */
(function(){
  const S_KEY = "nebra_sessions_v1";
  const P_KEY = "nebra_prefs_v1";
  const A_KEY = "nebra_auth_v1";
  const IMG_KEY = "nebra_images_v1";

  const drawer = document.getElementById("nebra-drawer");
  const backdrop = document.getElementById("nebra-drawer-backdrop");
  const chatsEl = document.getElementById("nebra-drawer-chats");
  const wsModal = document.getElementById("nebra-workspace-modal");
  const wsBackdrop = document.getElementById("nebra-workspace-backdrop");
  const wsTitle = document.getElementById("nebra-ws-title");
  const wsBody = document.getElementById("nebra-ws-body");
  const wsFooter = document.getElementById("nebra-ws-footer");
  const wsClose = document.getElementById("nebra-ws-close");
  if (!drawer || !backdrop) return;

  const readJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fb)); } catch { return fb; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let sessions = readJson(S_KEY, []);
  if (!sessions.length) {
    sessions = [{ id: "s_" + Date.now(), title: "Current Session", messages: [], updatedAt: Date.now() }];
    writeJson(S_KEY, sessions);
  }
  let activeId = localStorage.getItem("nebra_active_session_v1") || sessions[0].id;

  const authGate = document.createElement("div");
  authGate.id = "nebra-auth-gate";
  authGate.className = "nebra-auth-gate";
  authGate.innerHTML = `<div class="nebra-auth-box"><h3>Signed out of Nebra</h3><p>Your local session was locked. Enter a display name to continue.</p><input id="nebra-login-name" class="nebra-ws-input" placeholder="Your name (e.g. Rooney)"><button id="nebra-login-btn" class="nebra-ws-btn" type="button">Sign Back In</button></div>`;
  document.body.appendChild(authGate);

  const syncAuthGate = () => {
    const auth = readJson(A_KEY, { signedIn: true, name: "Nebra User" });
    authGate.classList.toggle("is-open", !auth.signedIn);
  };
  authGate.querySelector("#nebra-login-btn").addEventListener("click", () => {
    const nm = (authGate.querySelector("#nebra-login-name").value || "").trim() || "Nebra User";
    writeJson(A_KEY, { signedIn: true, name: nm, updatedAt: Date.now() });
    syncAuthGate();
  });

  const getInput = () => document.querySelector("textarea, input[type='text']:not(.nebra-ws-input):not(#nebra-login-name)");
  const setDrawer = (open) => {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    backdrop.hidden = !open;
  };
  const closeWs = () => {
    if (!wsModal || !wsBackdrop) return;
    wsModal.classList.remove("is-open");
    wsModal.setAttribute("aria-hidden", "true");
    wsBackdrop.hidden = true;
    if (wsFooter) { wsFooter.hidden = true; wsFooter.innerHTML = ""; }
  };
  const openWs = (title, renderFn, footerFn) => {
    if (!wsModal || !wsBackdrop || !wsTitle || !wsBody) return;
    wsTitle.textContent = title;
    wsBody.innerHTML = "";
    renderFn(wsBody);
    if (wsFooter) {
      wsFooter.innerHTML = "";
      if (footerFn) { footerFn(wsFooter); wsFooter.hidden = false; }
      else { wsFooter.hidden = true; }
    }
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
      const safe = (s.title || "New Chat").replace(/[<>&]/g, (c) => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;" }[c]));
      btn.innerHTML = `<span class="nebra-chat-item-title">${safe}</span>`;
      btn.addEventListener("click", () => {
        activeId = s.id;
        localStorage.setItem("nebra_active_session_v1", activeId);
        renderChats();
        closeWs();
        setDrawer(false);
        const inp = getInput();
        if (inp) inp.focus();
      });
      chatsEl.appendChild(btn);
    });
  };

  const startNewChat = () => {
    const fresh = { id: "s_" + Date.now(), title: "New Chat", messages: [], updatedAt: Date.now() };
    sessions.unshift(fresh);
    activeId = fresh.id;
    localStorage.setItem("nebra_active_session_v1", activeId);
    writeJson(S_KEY, sessions.slice(0, 40));
    renderChats();
    closeWs();
    setDrawer(false);
    const inp = getInput();
    if (inp) { inp.value = ""; inp.focus(); }
  };

  let lastRecorded = { text: "", at: 0 };
  const recordPrompt = (raw) => {
    const text = (raw || "").trim();
    if (!text) return;
    const now = Date.now();
    if (text === lastRecorded.text && now - lastRecorded.at < 800) return;
    lastRecorded = { text, at: now };

    let cur = sessions.find((s) => s.id === activeId);
    if (!cur) {
      cur = { id: "s_" + now, title: text.slice(0, 42), messages: [], updatedAt: now };
      sessions.unshift(cur);
      activeId = cur.id;
    } else if (cur.title === "Current Session" || cur.title === "New Chat") {
      cur.title = text.slice(0, 42);
    }
    cur.messages.push({ role: "user", text, at: now });
    cur.updatedAt = now;
    sessions = [cur, ...sessions.filter((s) => s.id !== cur.id)].slice(0, 40);
    localStorage.setItem("nebra_active_session_v1", activeId);
    writeJson(S_KEY, sessions);
    renderChats();
  };

  document.addEventListener("submit", (e) => {
    const inp = e.target.querySelector("textarea, input[type='text']");
    if (inp && inp.value.trim()) recordPrompt(inp.value);
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      const inp = getInput();
      if (inp && document.activeElement === inp && inp.value.trim()) recordPrompt(inp.value);
    }
  }, true);

  document.addEventListener("click", (e) => {
    if (wsClose && e.target === wsClose) { closeWs(); return; }
    if (wsBackdrop && e.target === wsBackdrop) { closeWs(); return; }
    if (backdrop && e.target === backdrop) { setDrawer(false); return; }

    const sendBtn = e.target.closest("button[type='submit'], [aria-label*='send' i], .send-btn, #send-btn");
    if (sendBtn && !drawer.contains(sendBtn) && !(wsModal && wsModal.contains(sendBtn))) {
      const inp = getInput();
      if (inp && inp.value.trim()) recordPrompt(inp.value);
    }

    const trigger = e.target.closest('[aria-label*="menu" i], [data-menu-toggle], .menu-btn, .hamburger, #menu-btn');
    if (trigger && !drawer.contains(trigger) && !(wsModal && wsModal.contains(trigger))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      setDrawer(!drawer.classList.contains("is-open"));
      return;
    }

    if (e.target.closest('[data-nebra-action="new-chat"]')) {
      e.preventDefault(); e.stopPropagation();
      startNewChat();
      return;
    }

    const nav = e.target.closest("[data-nebra-nav]");
    if (!nav) return;
    e.preventDefault(); e.stopPropagation();
    const target = nav.getAttribute("data-nebra-nav");
    setDrawer(false);

    if (target === "chat") {
      closeWs();
      const inp = getInput();
      if (inp) inp.focus();
      return;
    }

    if (target === "images" || e.target.closest('[data-nebra-action="new-image"]')) {
      openWs("Images", (body) => {
        const saved = readJson(IMG_KEY, []);
        body.innerHTML = `
          <div class="nebra-ws-card">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <label class="nebra-ws-btn" style="display:inline-flex;align-items:center;cursor:pointer">Choose Photo<input id="nebra-pick-file" type="file" accept="image/*" hidden></label>
              <label class="nebra-ws-btn" style="background:#374151;display:inline-flex;align-items:center;cursor:pointer">Take Photo<input id="nebra-cam-file" type="file" accept="image/*" capture="environment" hidden></label>
            </div>
            <div id="nebra-img-preview-wrap" style="margin-top:12px"></div>
          </div>
          <div class="nebra-ws-card"><strong>Recent Images (${saved.length})</strong><div id="nebra-img-list" style="margin-top:8px;display:flex;flex-direction:column;gap:6px"></div></div>
        `;
        const wrap = body.querySelector("#nebra-img-preview-wrap");
        const listEl = body.querySelector("#nebra-img-list");
        const renderList = () => {
          const curImgs = readJson(IMG_KEY, []);
          listEl.innerHTML = curImgs.length ? curImgs.slice(0, 6).map((it) => `<div>• ${it.name} (${it.source})</div>`).join("") : "<div>No photos selected yet.</div>";
        };
        const handleFile = (file, source) => {
          if (!file) return;
          const url = URL.createObjectURL(file);
          wrap.innerHTML = `<img class="nebra-ws-preview" src="${url}" alt="${file.name}"><br><br><button id="nebra-use-img" class="nebra-ws-btn" type="button">Use in Chat</button>`;
          const imgs = [{ name: file.name, source, at: Date.now() }, ...readJson(IMG_KEY, [])].slice(0, 12);
          writeJson(IMG_KEY, imgs);
          renderList();
          wrap.querySelector("#nebra-use-img").onclick = () => {
            const inp = getInput();
            if (inp) { inp.value = (inp.value ? inp.value + " " : "") + `[Image: ${file.name}]`; inp.focus(); }
            closeWs();
          };
        };
        body.querySelector("#nebra-pick-file").addEventListener("change", (ev) => handleFile(ev.target.files[0], "Gallery"));
        body.querySelector("#nebra-cam-file").addEventListener("change", (ev) => handleFile(ev.target.files[0], "Camera"));
        renderList();
      });
    } else if (target === "library") {
      openWs("Library", (body) => {
        const imgs = readJson(IMG_KEY, []);
        const rows = sessions.map((s) => `<div class="nebra-ws-card"><strong>${s.title}</strong><div>${(s.messages || []).length} messages</div></div>`).join("");
        body.innerHTML = `<div class="nebra-ws-card"><strong>Summary</strong><p>${sessions.length} chats · ${imgs.length} images logged locally</p></div>` + rows;
      });
    } else if (target === "customize") {
      const prefs = readJson(P_KEY, { tone: "Concise", language: "English" });
      openWs("Customize", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><label>Tone</label><input id="nebra-tone" class="nebra-ws-input" value="${prefs.tone}"><br><br><label>Language</label><input id="nebra-lang" class="nebra-ws-input" value="${prefs.language}"><br><br><button id="nebra-save-prefs" class="nebra-ws-btn" type="button">Save Preferences</button></div>`;
        body.querySelector("#nebra-save-prefs").onclick = () => {
          writeJson(P_KEY, { tone: body.querySelector("#nebra-tone").value.trim() || "Concise", language: body.querySelector("#nebra-lang").value.trim() || "English" });
          closeWs();
        };
      });
    } else if (target === "projects") {
      openWs("Projects", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Nebra PWA</strong><p>Vercel frontend · Railway backend</p><button id="nebra-proj-new" class="nebra-ws-btn" type="button">Start Project Chat</button></div>`;
        body.querySelector("#nebra-proj-new").onclick = startNewChat;
      });
    } else if (target === "remote") {
      openWs("Remote", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Railway Endpoints</strong><p>Target routes: <code>/api/images/*</code> and chat API.</p></div>`;
      });
    } else if (target === "explore") {
      openWs("Explore", (body) => {
        const prompts = ["Summarize today's notes", "Draft a release checklist", "Explain this circuit"];
        body.innerHTML = prompts.map((p) => `<button class="nebra-ws-card" style="width:100%;text-align:left;color:#fff;cursor:pointer" data-prompt="${p}" type="button">${p}</button>`).join("");
        body.querySelectorAll("[data-prompt]").forEach((btn) => {
          btn.onclick = () => {
            const inp = getInput();
            if (inp) { inp.value = btn.getAttribute("data-prompt"); inp.focus(); }
            closeWs();
          };
        });
      });
    } else if (target === "profile") {
      const auth = readJson(A_KEY, { signedIn: true, name: "Nebra User" });
      const prefs = readJson(P_KEY, { tone: "Concise", language: "English" });
      openWs("Profile", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>${auth.name || "Nebra User"}</strong><p>Status: Active session · Tone: ${prefs.tone} · Language: ${prefs.language}</p></div>`;
      }, (footer) => {
        footer.innerHTML = `<button id="nebra-logout-btn" class="nebra-ws-logout" type="button">Logout</button>`;
        footer.querySelector("#nebra-logout-btn").onclick = () => {
          writeJson(A_KEY, { signedIn: false, name: auth.name || "Nebra User", loggedOutAt: Date.now() });
          closeWs();
          syncAuthGate();
        };
      });
    }
  }, true);

  syncAuthGate();
  renderChats();
})();

/* NEBRA_DEDICATED_V3_LOADED */

/* NEBRA_DEDICATED_VIEWS_V3 */
(function(){
  const S_KEY = "nebra_sessions_v1";
  const P_KEY = "nebra_prefs_v1";
  const A_KEY = "nebra_auth_v1";
  const IMG_KEY = "nebra_images_v1";
  const PRJ_KEY = "nebra_projects_v1";

  const drawer = document.getElementById("nebra-drawer");
  const backdrop = document.getElementById("nebra-drawer-backdrop");
  const wsModal = document.getElementById("nebra-workspace-modal");
  const wsBackdrop = document.getElementById("nebra-workspace-backdrop");
  const wsTitle = document.getElementById("nebra-ws-title");
  const wsBody = document.getElementById("nebra-ws-body");
  const wsFooter = document.getElementById("nebra-ws-footer");
  const wsClose = document.getElementById("nebra-ws-close");
  if (!drawer || !wsModal) return;

  const readJson = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(fb)); } catch { return fb; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = (s) => String(s || "").replace(/[<>&"]/g, (c) => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;", '"':"&quot;" }[c]));

  const setDrawer = (open) => {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    if (backdrop) backdrop.hidden = !open;
  };
  const closeWs = () => {
    wsModal.classList.remove("is-open");
    wsModal.setAttribute("aria-hidden", "true");
    if (wsBackdrop) wsBackdrop.hidden = true;
    if (wsFooter) { wsFooter.hidden = true; wsFooter.innerHTML = ""; }
  };
  const openView = (title, renderBody, renderFooter) => {
    setDrawer(false);
    if (wsTitle) wsTitle.textContent = title;
    if (wsBody) { wsBody.innerHTML = ""; renderBody(wsBody); }
    if (wsFooter) {
      wsFooter.innerHTML = "";
      if (renderFooter) { renderFooter(wsFooter); wsFooter.hidden = false; }
      else { wsFooter.hidden = true; }
    }
    if (wsBackdrop) wsBackdrop.hidden = false;
    wsModal.classList.add("is-open");
    wsModal.setAttribute("aria-hidden", "false");
  };

  const focusChat = () => {
    closeWs();
    setDrawer(false);
    const inp = document.querySelector("textarea, input[type='text']:not(.nebra-ws-input)");
    if (inp) inp.focus();
  };

  const renderView = (key) => {
    if (key === "chat") return focusChat();

    if (key === "images" || key === "new-image") {
      return openView("Images", (body) => {
        const imgs = readJson(IMG_KEY, []);
        body.innerHTML = `
          <div class="nebra-ws-card">
            <strong>Add or Capture Photo</strong>
            <div class="nebra-row-actions">
              <label class="nebra-ws-btn" style="cursor:pointer">Choose Photo<input id="nv-pick" type="file" accept="image/*" hidden></label>
              <label class="nebra-ws-btn-sec" style="cursor:pointer">Take Photo<input id="nv-cam" type="file" accept="image/*" capture="environment" hidden></label>
            </div>
            <div id="nv-prev" style="margin-top:12px"></div>
          </div>
          <div class="nebra-ws-card"><strong>Saved Images (${imgs.length})</strong><div id="nv-list" style="margin-top:8px"></div></div>
        `;
        const drawList = () => {
          const cur = readJson(IMG_KEY, []);
          body.querySelector("#nv-list").innerHTML = cur.length
            ? cur.slice(0, 10).map((x) => `<div>• ${esc(x.name)} (${esc(x.source)})</div>`).join("")
            : "<div>No photos added yet.</div>";
        };
        const onFile = (file, source) => {
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = String(reader.result || "");
            const cur = [{ name: file.name, source, dataUrl, at: Date.now() }, ...readJson(IMG_KEY, [])].slice(0, 8);
            writeJson(IMG_KEY, cur);
            body.querySelector("#nv-prev").innerHTML = `<img class="nebra-ws-preview" src="${dataUrl}" alt="${esc(file.name)}"><div class="nebra-row-actions"><button id="nv-attach" class="nebra-ws-btn" type="button">Use in Chat</button></div>`;
            body.querySelector("#nv-attach").onclick = () => {
              const inp = document.querySelector("textarea, input[type='text']:not(.nebra-ws-input)");
              if (inp) { inp.value = (inp.value ? inp.value + " " : "") + `[Image: ${file.name}]`; }
              focusChat();
            };
            drawList();
          };
          reader.readAsDataURL(file);
        };
        body.querySelector("#nv-pick").addEventListener("change", (e) => onFile(e.target.files[0], "Gallery"));
        body.querySelector("#nv-cam").addEventListener("change", (e) => onFile(e.target.files[0], "Camera"));
        drawList();
      });
    }

    if (key === "library") {
      return openView("Library", (body) => {
        const sessions = readJson(S_KEY, []);
        const imgs = readJson(IMG_KEY, []);
        body.innerHTML = `<div class="nebra-ws-card"><strong>${sessions.length} Chats · ${imgs.length} Images</strong></div>` +
          sessions.map((s) => `<div class="nebra-ws-card"><strong>${esc(s.title || "Session")}</strong><div>${(s.messages || []).length} messages</div></div>`).join("");
      });
    }

    if (key === "customize") {
      const prefs = readJson(P_KEY, { tone: "Concise", language: "English" });
      return openView("Customize", (body) => {
        body.innerHTML = `
          <div class="nebra-ws-card">
            <label>Response Tone</label><input id="nv-tone" class="nebra-ws-input" value="${esc(prefs.tone)}"><br><br>
            <label>Language</label><input id="nv-lang" class="nebra-ws-input" value="${esc(prefs.language)}"><br><br>
            <button id="nv-save-prefs" class="nebra-ws-btn" type="button">Save Settings</button>
            <span id="nv-prefs-msg" style="margin-left:10px"></span>
          </div>`;
        body.querySelector("#nv-save-prefs").onclick = () => {
          writeJson(P_KEY, {
            tone: (body.querySelector("#nv-tone").value || "").trim() || "Concise",
            language: (body.querySelector("#nv-lang").value || "").trim() || "English"
          });
          body.querySelector("#nv-prefs-msg").textContent = "Saved";
        };
      });
    }

    if (key === "projects") {
      return openView("Projects", (body) => {
        const list = readJson(PRJ_KEY, [{ id: "p1", name: "Nebra PWA", note: "Frontend on Vercel, API on Railway" }]);
        body.innerHTML = `
          <div class="nebra-ws-card">
            <input id="nv-prj-name" class="nebra-ws-input" placeholder="New project name"><br><br>
            <button id="nv-prj-add" class="nebra-ws-btn" type="button">Create Project</button>
          </div>
          <div id="nv-prj-list">${list.map((p) => `<div class="nebra-ws-card"><strong>${esc(p.name)}</strong><div>${esc(p.note || "")}</div></div>`).join("")}</div>`;
        body.querySelector("#nv-prj-add").onclick = () => {
          const nm = (body.querySelector("#nv-prj-name").value || "").trim();
          if (!nm) return;
          const next = [{ id: "p_" + Date.now(), name: nm, note: "Active project" }, ...readJson(PRJ_KEY, [])];
          writeJson(PRJ_KEY, next);
          renderView("projects");
        };
      });
    }

    if (key === "remote") {
      return openView("Remote", (body) => {
        body.innerHTML = `<div class="nebra-ws-card"><strong>Railway Backend</strong><p>Endpoints: <code>/api/images/*</code> and chat API.</p><button id="nv-back-chat" class="nebra-ws-btn-sec" type="button">Back to Chat</button></div>`;
        body.querySelector("#nv-back-chat").onclick = focusChat;
      });
    }

    if (key === "explore") {
      const prompts = ["Summarize my notes", "Build a release checklist", "Explain this circuit"];
      return openView("Explore", (body) => {
        body.innerHTML = prompts.map((p) => `<button type="button" class="nebra-ws-card nv-p" style="width:100%;text-align:left;color:#fff;cursor:pointer">${esc(p)}</button>`).join("");
        body.querySelectorAll(".nv-p").forEach((b) => {
          b.onclick = () => {
            const inp = document.querySelector("textarea, input[type='text']:not(.nebra-ws-input)");
            if (inp) inp.value = b.textContent.trim();
            focusChat();
          };
        });
      });
    }

    if (key === "profile") {
      const auth = readJson(A_KEY, { signedIn: true, name: "Nebra User", avatar: "" });
      return openView("Profile", (body) => {
        body.innerHTML = `
          <div class="nebra-ws-card" style="display:flex;align-items:center;gap:14px">
            <img id="nv-av-img" class="nebra-avatar-preview" src="${esc(auth.avatar || "")}" alt="Profile">
            <div class="nebra-row-actions">
              <label class="nebra-ws-btn-sec" style="cursor:pointer">Change Photo<input id="nv-av-file" type="file" accept="image/*" hidden></label>
            </div>
          </div>
          <div class="nebra-ws-card">
            <label>Display Name</label><input id="nv-prof-name" class="nebra-ws-input" value="${esc(auth.name || "Nebra User")}"><br><br>
            <button id="nv-prof-save" class="nebra-ws-btn" type="button">Save Profile</button>
            <span id="nv-prof-msg" style="margin-left:10px"></span>
          </div>`;
        let draftAvatar = auth.avatar || "";
        body.querySelector("#nv-av-file").addEventListener("change", (ev) => {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            draftAvatar = String(r.result || "");
            body.querySelector("#nv-av-img").src = draftAvatar;
          };
          r.readAsDataURL(f);
        });
        body.querySelector("#nv-prof-save").onclick = () => {
          const nm = (body.querySelector("#nv-prof-name").value || "").trim() || "Nebra User";
          writeJson(A_KEY, { signedIn: true, name: nm, avatar: draftAvatar, updatedAt: Date.now() });
          body.querySelector("#nv-prof-msg").textContent = "Saved";
        };
      }, (footer) => {
        footer.innerHTML = `<button id="nv-logout" class="nebra-ws-logout" type="button">Logout</button>`;
        footer.querySelector("#nv-logout").onclick = () => {
          const cur = readJson(A_KEY, { name: "Nebra User", avatar: "" });
          writeJson(A_KEY, { signedIn: false, name: cur.name || "Nebra User", avatar: cur.avatar || "", loggedOutAt: Date.now() });
          closeWs();
          const gate = document.getElementById("nebra-auth-gate");
          if (gate) gate.classList.add("is-open");
        };
      });
    }
  };

  if (wsClose) wsClose.addEventListener("click", closeWs);
  if (wsBackdrop) wsBackdrop.addEventListener("click", closeWs);

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-nebra-nav], [data-nebra-action], .nebra-profile-btn, .nebra-chat-cta, #nebra-drawer nav button, #nebra-drawer nav a");
    if (!el || (wsModal && wsModal.contains(el))) return;
    e.preventDefault();
    e.stopPropagation();
    const attr = el.getAttribute("data-nebra-nav") || el.getAttribute("data-nebra-action") || "";
    const txt = (el.textContent || "").toLowerCase();
    const key = attr
      || (el.classList.contains("nebra-profile-btn") ? "profile" : "")
      || (txt.includes("+ new") ? "new-image" : "")
      || (txt.includes("image") ? "images" : "")
      || (txt.includes("library") ? "library" : "")
      || (txt.includes("customize") ? "customize" : "")
      || (txt.includes("project") ? "projects" : "")
      || (txt.includes("remote") ? "remote" : "")
      || (txt.includes("explore") ? "explore" : "")
      || (txt.includes("chat") ? "chat" : "");
    if (key) renderView(key);
  }, true);
})();

/* NEBRA_RENDER_AUTH_BRIDGE_V6 */
(function(){
  const API_BASE = 'https://nebra-pwa-backend.onrender.com/api';
  window.NEBRA_API_BASE = API_BASE;

  function getToken() {
    try {
      return localStorage.getItem("nebra_access_token")
        || localStorage.getItem("access_token")
        || "";
    } catch { return ""; }
  }

  window.nebraSendChat = async function(text, conversationId = null) {
    const clean = String(text || "").trim();
    if (!clean) throw new Error("Empty message");
    const headers = { "Content-Type": "application/json" };
    const tok = getToken();
    if (tok) headers["Authorization"] = "Bearer " + tok;

    const res = await fetch(API_BASE + "/chat", {
      method: "POST",
      headers,
      body: JSON.stringify(conversationId ? { content: clean, conversation_id: conversationId } : { content: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.message || ("HTTP " + res.status));
    return data;
  };
})();

/* NEBRA_RENDER_LOGIN_BRIDGE_V1 */
(function() {
  const API_BASE = window.NEBRA_API_BASE || "https://nebra-pwa-backend.onrender.com/api";
  function bindLogin() {
    const btn = document.getElementById("nebra-login-btn");
    const gate = document.getElementById("nebra-auth-gate");
    if (!btn || !gate || btn.dataset.nebraAuthBound) return;
    btn.dataset.nebraAuthBound = "1";

    const box = btn.parentElement || gate;
    if (!document.getElementById("nebra-login-email")) {
      const email = document.createElement("input");
      email.id = "nebra-login-email";
      email.type = "email";
      email.className = "nebra-ws-input";
      email.placeholder = "Email";
      email.autocomplete = "email";

      const pass = document.createElement("input");
      pass.id = "nebra-login-password";
      pass.type = "password";
      pass.className = "nebra-ws-input";
      pass.placeholder = "Password";
      pass.autocomplete = "current-password";

      const status = document.createElement("div");
      status.id = "nebra-login-status";
      status.style.marginTop = "8px";
      status.style.fontSize = "0.9rem";

      btn.insertAdjacentElement("beforebegin", email);
      btn.insertAdjacentElement("beforebegin", pass);
      btn.insertAdjacentElement("afterend", status);
    }

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const emailEl = document.getElementById("nebra-login-email");
      const passEl = document.getElementById("nebra-login-password");
      const statusEl = document.getElementById("nebra-login-status");
      const email = (emailEl && emailEl.value || "").trim();
      const password = (passEl && passEl.value || "").trim();
      if (!email || !password) {
        if (statusEl) statusEl.textContent = "Enter both email and password.";
        return;
      }
      btn.disabled = true;
      if (statusEl) statusEl.textContent = "Signing in...";
      try {
        let res = await fetch(API_BASE + "/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        let data = await res.json().catch(() => ({}));
        if (res.status === 404 || res.status === 401) {
          const nameEl = document.getElementById("nebra-login-name");
          const displayName = (nameEl && nameEl.value || "").trim() || email.split("@")[0];
          const regRes = await fetch(API_BASE + "/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, name: displayName }),
          });
          const regData = await regRes.json().catch(() => ({}));
          if (regRes.ok) {
            res = regRes;
            data = regData;
          }
        }
        if (!res.ok) throw new Error(data.detail || data.message || ("HTTP " + res.status));
        const access = data.access_token || data.token || (data.data && data.data.access_token) || "";
        const refresh = data.refresh_token || (data.data && data.data.refresh_token) || "";
        if (!access) throw new Error("No access_token returned by server.");
        localStorage.setItem("nebra_access_token", access);
        localStorage.setItem("access_token", access);
        if (refresh) localStorage.setItem("nebra_refresh_token", refresh);
        localStorage.setItem("nebra_has_account", "1");
        localStorage.setItem("nebra_auth_v1", JSON.stringify({ signedIn: true, email, name: (data.user && data.user.name) || email.split("@")[0] }));
        gate.classList.remove("is-open");
        if (statusEl) statusEl.textContent = "Signed in.";
      } catch (err) {
        if (statusEl) statusEl.textContent = "Auth failed: " + err.message;
      } finally {
        btn.disabled = false;
      }
    }, true);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindLogin);
  } else {
    bindLogin();
  }
  setTimeout(bindLogin, 300);
})();

/* NEBRA_OVERFLOW_MENU_V1 */
// disabled old menu listener: (function(){const m=document.getElementById("nebra-overflow-menu"),b=document.getElementById("options-btn");if(!m||!b)return;const c=()=>{m.classList.remove("is-open");m.setAttribute("aria-hidden","true");b.setAttribute("aria-expanded","false");};b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();const o=!m.classList.contains("is-open");c();if(!o)return;const r=b.getBoundingClientRect();m.style.top=Math.round(r.bottom+8)+"px";m.style.right=Math.max(12,Math.round(window.innerWidth-r.right))+"px";m.classList.add("is-open");m.setAttribute("aria-hidden","false");b.setAttribute("aria-expanded","true");});m.addEventListener("click",e=>{const it=e.target.closest?e.target.closest("[data-nebra-action]"):null;if(!it)return;const a=it.getAttribute("data-nebra-action");c();if(a==="share"){const u=location.href;navigator.share?navigator.share({title:"Nebra conversation",url:u}).catch(()=>{}):navigator.clipboard&&navigator.clipboard.writeText(u).catch(()=>{});}else if(a==="pin"){localStorage.setItem("nebra_chat_pinned",localStorage.getItem("nebra_chat_pinned")==="1"?"0":"1");}else if(a==="rename"){const v=prompt("Rename conversation",localStorage.getItem("nebra_chat_title")||"Nebra");if(v&&v.trim())localStorage.setItem("nebra_chat_title",v.trim());}else if(a==="help"){alert("Use the drawer for chats, and the top-right menu to share, pin, rename, send feedback, or delete.");}else if(a==="feedback"){const n=prompt("Send feedback about Nebra");if(n&&n.trim()){const l=JSON.parse(localStorage.getItem("nebra_feedback")||"[]");l.push({note:n.trim(),at:new Date().toISOString()});localStorage.setItem("nebra_feedback",JSON.stringify(l));}}else if(a==="delete"){if(confirm("Clear current conversation messages?")){const x=document.getElementById("messages-container");if(x)x.innerHTML="";}}});document.addEventListener("click",e=>{if(!m.contains(e.target)&&e.target!==b&&!b.contains(e.target))c();});document.addEventListener("keydown",e=>{if(e.key==="Escape")c();});})();

// options-popover-actions-v2
(() => {
  const btn = document.getElementById("options-btn");
  const popover = document.getElementById("options-popover");
  if (!btn || !popover) return;

  const setOpen = (open) => {
    popover.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  };

  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    setOpen(popover.hidden);
  });

  popover.addEventListener("click", (event) => {
    const item = event.target.closest(".options-popover-item");
    if (!item) return;
    const action = item.getAttribute("data-nebra-action");
    setOpen(false);

    if (action === "share") {
      const url = location.href;
      if (navigator.share) {
        navigator.share({ title: "Nebra conversation", url }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).catch(() => {});
      }
    } else if (action === "pin") {
      const next = localStorage.getItem("nebra_chat_pinned") === "1" ? "0" : "1";
      localStorage.setItem("nebra_chat_pinned", next);
    } else if (action === "rename") {
      const current = localStorage.getItem("nebra_chat_title") || "Nebra";
      const next = prompt("Rename conversation", current);
      if (next && next.trim()) localStorage.setItem("nebra_chat_title", next.trim());
    } else if (action === "help") {
      alert("Use the menu to share, pin, rename, view help, send feedback, or delete the conversation.");
    } else if (action === "feedback") {
      const note = prompt("Send feedback about Nebra");
      if (note && note.trim()) {
        const list = JSON.parse(localStorage.getItem("nebra_feedback") || "[]");
        list.push({ note: note.trim(), at: new Date().toISOString() });
        localStorage.setItem("nebra_feedback", JSON.stringify(list));
      }
    } else if (action === "delete") {
      if (confirm("Clear current conversation messages?")) {
        const box = document.getElementById("messages-container");
        if (box) box.innerHTML = "";
      }
    }
  });

  document.addEventListener("click", (event) => {
    if (!popover.hidden && !popover.contains(event.target) && !btn.contains(event.target)) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !popover.hidden) {
      setOpen(false);
      btn.focus();
    }
  });
})();
