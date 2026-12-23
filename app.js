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
