const STORAGE_KEY = "nebra_workspace_v1";

const DEFAULT_STATE = {
  accountEmail: "user@example.com",
  desktopSignedIn: false,
  library: [
    { id: "img-1", title: "Plushie Concept", style: "Plushie", savedAt: "Today" },
    { id: "img-2", title: "Kampala Mural", style: "Mural", savedAt: "Yesterday" }
  ],
  customize: {
    personality: "Default",
    memoryUpdated: "Just now",
    pluginsCount: 1,
    email: "Set up",
    calendar: "Set up",
    contacts: "Set up",
    wallet: "Coming soon",
    passwords: "0 items",
    location: "Set up"
  },
  projects: [],
  schedules: [
    { id: "sch-1", name: "Morning Brief", cadence: "Daily · 07:00", active: true }
  ],
  plugins: [
    { id: "plg-1", name: "Web Search", enabled: true },
    { id: "plg-2", name: "Code Runner", enabled: false }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : structuredClone(DEFAULT_STATE);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function initNebraDrawer({ mountSelector = "#nebra-shell" } = {}) {
  const root = document.querySelector(mountSelector);
  if (!root) return;

  let state = loadState();
  let activeRoute = null;
  let projectFilter = "all";
  let projectQuery = "";

  root.innerHTML = `
    <div class="nebra-drawer-backdrop" data-backdrop></div>
    <aside class="nebra-drawer" data-drawer aria-label="Primary navigation">
      <div class="nebra-drawer-header">
        <div class="nebra-brand">
          <span class="nebra-brand-badge">N</span>
          <span>Nebra</span>
        </div>
        <button class="nebra-icon-btn" type="button" data-close-drawer aria-label="Close menu">✕</button>
      </div>
      <nav class="nebra-nav-list">
        <button class="nebra-nav-row" type="button" data-route="images">
          <span>🖼</span><span>Images</span><span class="spacer"></span>
          <span class="nebra-pill-btn nebra-pill-purple" data-quick-new-image>+ New</span>
        </button>
        <button class="nebra-nav-row" type="button" data-route="library">
          <span>▤</span><span>Library</span>
        </button>
        <button class="nebra-nav-row" type="button" data-route="customize">
          <span>⚙</span><span>Customize</span>
        </button>
        <button class="nebra-nav-row" type="button" data-route="projects">
          <span>📁</span><span>Projects</span>
        </button>
        <button class="nebra-nav-row" type="button" data-route="remote">
          <span>🖥</span><span>Remote</span>
        </button>
        <button class="nebra-nav-row" type="button" data-route="explore">
          <span>⊞</span><span>Explore</span>
        </button>
      </nav>
      <div class="nebra-divider"></div>
      <div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:8px;">Chats</div>
      <button class="nebra-nav-row" type="button" data-route="chat">
        <span>Current Session</span>
      </button>
    </aside>
    <section class="nebra-view-overlay" data-overlay aria-live="polite"></section>
    <div class="nebra-toast" data-toast></div>
  `;

  const backdrop = root.querySelector("[data-backdrop]");
  const drawer = root.querySelector("[data-drawer]");
  const overlay = root.querySelector("[data-overlay]");
  const toastEl = root.querySelector("[data-toast]");

  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
  };

  const openDrawer = () => {
    drawer.classList.add("open");
    backdrop.classList.add("open");
  };

  const closeDrawer = () => {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
  };

  const renderView = () => {
    if (!activeRoute || activeRoute === "chat") {
      overlay.classList.remove("open");
      overlay.innerHTML = "";
      return;
    }
    overlay.classList.add("open");

    if (activeRoute === "images") {
      const styles = ["Plushie", "Mural", "Pin", "Pop up", "Dappled", "Editorial"];
      overlay.innerHTML = `
        <div class="nebra-topbar has-right">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Images</div>
          <button class="nebra-pill-btn nebra-pill-purple" type="button" data-create-img>+ New</button>
        </div>
        <p style="color:var(--text-muted);margin:0 0 14px;">Pick a style template or save a prompt directly into Library.</p>
        <div class="nebra-template-grid">
          ${styles.map((s) => `<button class="nebra-template-card" type="button" data-style="${s}"><strong>${s}</strong><div style="color:var(--text-muted);font-size:0.82rem;margin-top:4px;">Tap to queue</div></button>`).join("")}
        </div>
      `;
    }

    if (activeRoute === "library") {
      overlay.innerHTML = `
        <div class="nebra-topbar">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Library</div>
        </div>
        <div class="nebra-card-group">
          ${
            state.library.length
              ? state.library
                  .map(
                    (item) => `
                  <div class="nebra-setting-row">
                    <div>
                      <div>${item.title}</div>
                      <div style="color:var(--text-muted);font-size:0.82rem;">${item.style} · ${item.savedAt}</div>
                    </div>
                    <button class="nebra-pill-btn nebra-pill-outline" style="margin-left:auto;" type="button" data-del-lib="${item.id}">Delete</button>
                  </div>`
                  )
                  .join("")
              : `<div class="nebra-empty-state"><p style="color:var(--text-muted);">No saved items yet.</p></div>`
          }
        </div>
      `;
    }

    if (activeRoute === "customize") {
      const c = state.customize;
      const row = (key, icon, label, val) => `
        <button class="nebra-setting-row" type="button" data-cust="${key}">
          <span>${icon}</span><span>${label}</span>
          <span class="nebra-setting-value ${val === "Set up" ? "setup" : ""}">${val} &gt;</span>
        </button>`;
      overlay.innerHTML = `
        <div class="nebra-topbar">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Customize</div>
        </div>
        <div class="nebra-card-group">
          ${row("personality", "◔", "Personality", c.personality)}
          ${row("memory", "📖", "Memory", c.memoryUpdated)}
          ${row("plugins", "@", "Plugins", `${c.pluginsCount} added`)}
        </div>
        <div class="nebra-card-group">
          ${row("email", "✉", "Email", c.email)}
          ${row("calendar", "📅", "Calendar", c.calendar)}
          ${row("contacts", "👤", "Contacts", c.contacts)}
          ${row("wallet", "👛", "Wallet", c.wallet)}
          ${row("passwords", "🔒", "Passwords", c.passwords)}
        </div>
        <div class="nebra-card-group">
          ${row("location", "📍", "Location", c.location)}
        </div>
      `;
    }

    if (activeRoute === "projects") {
      const filtered = state.projects.filter((p) => {
        const matchesTab = projectFilter === "all" || p.scope === projectFilter;
        const matchesQuery = !projectQuery || p.name.toLowerCase().includes(projectQuery.toLowerCase());
        return matchesTab && matchesQuery;
      });
      overlay.innerHTML = `
        <div class="nebra-topbar has-right">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Projects</div>
          <button class="nebra-icon-btn" type="button" data-new-project aria-label="New project">+</button>
        </div>
        <div class="nebra-tabs">
          <button class="nebra-tab ${projectFilter === "all" ? "active" : ""}" data-filter="all">All</button>
          <button class="nebra-tab ${projectFilter === "mine" ? "active" : ""}" data-filter="mine">Created by you</button>
          <button class="nebra-tab ${projectFilter === "shared" ? "active" : ""}" data-filter="shared">Shared with you</button>
        </div>
        ${
          filtered.length
            ? `<div class="nebra-card-group">${filtered
                .map((p) => `<div class="nebra-setting-row"><span>📁</span><span>${p.name}</span><span class="nebra-setting-value">${p.scope}</span></div>`)
                .join("")}</div>`
            : `<div class="nebra-empty-state">
                <div style="font-size:2rem;margin-bottom:10px;">📁</div>
                <h3 style="margin:0 0 6px;">Start your first project</h3>
                <p style="color:var(--text-muted);margin:0 0 18px;">Projects help you organize chats, files, and tools in one place</p>
                <button class="nebra-pill-btn nebra-pill-white" style="padding:12px 22px;" type="button" data-new-project>New project</button>
              </div>`
        }
        <input class="nebra-search-bar" type="search" placeholder="Search" value="${projectQuery}" data-project-search />
      `;
    }

    if (activeRoute === "remote") {
      overlay.innerHTML = `
        <div class="nebra-topbar">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Remote</div>
        </div>
        <div style="text-align:center;margin:16px 0 28px;">
          <div style="font-size:2.4rem;">💻</div>
          <h2 style="margin:8px 0 6px;">Set up Remote</h2>
          <p style="color:var(--text-muted);margin:0;">Use desktop capabilities while on the go.</p>
        </div>
        <div class="nebra-card-group" style="padding:8px 0;">
          <div class="nebra-setting-row"><span>🖥</span><span>Control your desktop session to build software and run larger tasks.</span></div>
          <div class="nebra-setting-row"><span>🔗</span><span>Sign into the desktop app with (${state.accountEmail}).</span></div>
        </div>
        <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;">
          <button class="nebra-pill-btn nebra-pill-white" style="padding:14px;" type="button" data-remote-signed>
            ${state.desktopSignedIn ? "Connected to desktop ✓" : "I'm signed in on desktop"}
          </button>
          <button class="nebra-pill-btn nebra-pill-outline" style="padding:14px;" type="button" data-remote-email>
            Email me a download link
          </button>
        </div>
      `;
    }

    if (activeRoute === "explore") {
      overlay.innerHTML = `
        <div class="nebra-topbar">
          <button class="nebra-icon-btn" type="button" data-back>←</button>
          <div class="nebra-topbar-title">Explore</div>
        </div>
        <h3 style="margin:0 0 8px;">Scheduled</h3>
        <div class="nebra-card-group">
          ${state.schedules
            .map(
              (s) => `
            <button class="nebra-setting-row" type="button" data-toggle-sch="${s.id}">
              <span>🕒</span><span>${s.name}</span>
              <span class="nebra-setting-value">${s.cadence} · ${s.active ? "On" : "Paused"}</span>
            </button>`
            )
            .join("")}
        </div>
        <h3 style="margin:18px 0 8px;">Plugins</h3>
        <div class="nebra-card-group">
          ${state.plugins
            .map(
              (p) => `
            <button class="nebra-setting-row" type="button" data-toggle-plg="${p.id}">
              <span>@</span><span>${p.name}</span>
              <span class="nebra-setting-value">${p.enabled ? "Enabled" : "Off"}</span>
            </button>`
            )
            .join("")}
        </div>
      `;
    }
  };

  root.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-close-drawer]") || t === backdrop) return closeDrawer();
    if (t.closest("[data-back]")) {
      activeRoute = null;
      return renderView();
    }
    if (t.closest("[data-quick-new-image]")) {
      activeRoute = "images";
      closeDrawer();
      renderView();
      toast("Ready for a new image");
      return;
    }
    const navBtn = t.closest("[data-route]");
    if (navBtn) {
      activeRoute = navBtn.dataset.route;
      closeDrawer();
      renderView();
      return;
    }
    const styleCard = t.closest("[data-style]");
    if (styleCard) {
      state.library.unshift({
        id: `img-${Date.now()}`,
        title: `${styleCard.dataset.style} Draft`,
        style: styleCard.dataset.style,
        savedAt: "Just now"
      });
      saveState(state);
      toast(`Saved ${styleCard.dataset.style} to Library`);
      return;
    }
    const delLib = t.closest("[data-del-lib]");
    if (delLib) {
      state.library = state.library.filter((x) => x.id !== delLib.dataset.delLib);
      saveState(state);
      renderView();
      return;
    }
    const cust = t.closest("[data-cust]");
    if (cust) {
      const k = cust.dataset.cust;
      if (k === "wallet") return toast("Wallet is coming soon");
      if (k === "personality") {
        const order = ["Default", "Concise", "Technical"];
        state.customize.personality = order[(order.indexOf(state.customize.personality) + 1) % order.length];
      } else {
        state.customize[k] = state.customize[k] === "Set up" ? "Connected" : "Set up";
      }
      saveState(state);
      renderView();
      return;
    }
    const filterBtn = t.closest("[data-filter]");
    if (filterBtn) {
      projectFilter = filterBtn.dataset.filter;
      renderView();
      return;
    }
    if (t.closest("[data-new-project]")) {
      const name = prompt("Project name:");
      if (name && name.trim()) {
        state.projects.unshift({ id: `prj-${Date.now()}`, name: name.trim(), scope: "mine" });
        saveState(state);
        renderView();
      }
      return;
    }
    if (t.closest("[data-remote-signed]")) {
      state.desktopSignedIn = !state.desktopSignedIn;
      saveState(state);
      renderView();
      return;
    }
    if (t.closest("[data-remote-email]")) {
      toast(`Download link sent to ${state.accountEmail}`);
      return;
    }
    const schBtn = t.closest("[data-toggle-sch]");
    if (schBtn) {
      const item = state.schedules.find((s) => s.id === schBtn.dataset.toggleSch);
      if (item) item.active = !item.active;
      saveState(state);
      renderView();
      return;
    }
    const plgBtn = t.closest("[data-toggle-plg]");
    if (plgBtn) {
      const item = state.plugins.find((p) => p.id === plgBtn.dataset.togglePlg);
      if (item) item.enabled = !item.enabled;
      state.customize.pluginsCount = state.plugins.filter((p) => p.enabled).length;
      saveState(state);
      renderView();
    }
  });

  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-project-search]")) {
      projectQuery = e.target.value;
      const caret = e.target.selectionStart;
      renderView();
      const next = root.querySelector("[data-project-search]");
      if (next) {
        next.focus();
        next.setSelectionRange(caret, caret);
      }
    }
  });

  const openRoute = (route) => {
    const legacyDrawer = document.getElementById("nebra-drawer");
    const legacyBackdrop = document.getElementById("nebra-drawer-backdrop");
    if (legacyDrawer) {
      legacyDrawer.classList.remove("is-open");
      legacyDrawer.setAttribute("aria-hidden", "true");
    }
    if (legacyBackdrop) {
      legacyBackdrop.classList.remove("is-open");
      legacyBackdrop.hidden = true;
    }
    closeDrawer();
    activeRoute = route;
    renderView();
  };

  document.addEventListener("click", (e) => {
    if (root.contains(e.target)) return;
    const navBtn = e.target.closest("[data-nebra-nav]");
    if (!navBtn) return;
    const route = (navBtn.dataset.nebraNav || "").trim().toLowerCase();
    const allowed = ["images", "library", "customize", "projects", "remote", "explore"];
    if (!allowed.includes(route)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    openRoute(route);
  }, true);

  return { openDrawer, closeDrawer, openRoute };
}
