const PROFILE_KEY = "nebra_profile_v1";
const PREFS_KEY = "nebra_prefs_v1";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function initialsFrom(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "U";
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

export function initNebraAccount() {
  const overlay = document.createElement("div");
  overlay.id = "nebra-account-overlay";
  overlay.className = "nebra-acct-overlay";
  overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <div class="nebra-acct-topbar">
      <button type="button" class="nebra-acct-back" data-acct-back aria-label="Back">←</button>
      <h2 class="nebra-acct-title" data-acct-title>Settings</h2>
    </div>
    <div class="nebra-acct-body" data-acct-body></div>
    <div class="nebra-acct-search-wrap" data-acct-search-wrap>
      <input type="search" class="nebra-acct-search" data-acct-search placeholder="Search settings" />
    </div>
  `;
  document.body.appendChild(overlay);

  const titleEl = overlay.querySelector("[data-acct-title]");
  const bodyEl = overlay.querySelector("[data-acct-body]");
  const backBtn = overlay.querySelector("[data-acct-back]");
  const searchWrap = overlay.querySelector("[data-acct-search-wrap]");
  const searchInput = overlay.querySelector("[data-acct-search]");

  let stack = ["settings"];
  let filterText = "";

  const getProfile = () => readJson(PROFILE_KEY, {
    name: "Member",
    email: "Not signed in",
    ageTier: "Standard",
    plan: "Free",
    workspace: "Personal"
  });

  const getPrefs = () => readJson(PREFS_KEY, {
    notifications: true,
    voiceEnabled: true,
    saveHistory: true
  });

  const savePrefs = (next) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...getPrefs(), ...next }));
  };

  const closeLegacyDrawer = () => {
    const drawer = document.getElementById("nebra-drawer");
    const backdrop = document.getElementById("nebra-drawer-backdrop");
    if (drawer) {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (backdrop) {
      backdrop.classList.remove("is-open");
      backdrop.hidden = true;
    }
    window.nebraDrawer?.closeDrawer?.();
  };

  const logout = () => {
    ["nebra_session", "nebra_token", PROFILE_KEY].forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new CustomEvent("nebra:logout"));
    close();
    if (window.location.pathname.endsWith("login_page.html") === false) {
      // Keep navigation optional if no login route is configured.
    }
  };

  const render = () => {
    const view = stack[stack.length - 1];
    const profile = getProfile();
    const prefs = getPrefs();
    const initials = initialsFrom(profile.name);

    searchWrap.classList.toggle("is-visible", view === "settings");

    if (view === "account") {
      titleEl.textContent = "Account";
      bodyEl.innerHTML = `
        <div class="nebra-acct-hero">
          <div class="nebra-acct-hero-avatar">${initials}</div>
          <div>${profile.name}</div>
        </div>
        <div class="nebra-acct-group">
          <div class="nebra-acct-row"><span>Email</span><span class="nebra-acct-meta">${profile.email}</span></div>
          <div class="nebra-acct-row"><span>Age</span><span class="nebra-acct-meta">${profile.ageTier}</span></div>
          <div class="nebra-acct-row"><span>Subscription</span><span class="nebra-acct-meta">${profile.plan}</span></div>
          <button type="button" class="nebra-acct-row" data-acct-nav="plan"><span>Upgrade plan</span><span class="nebra-acct-meta">&gt;</span></button>
        </div>
        <div class="nebra-acct-group">
          <button type="button" class="nebra-acct-row nebra-acct-danger" data-acct-logout>Log out</button>
        </div>
      `;
      return;
    }

    if (view !== "settings") {
      const labels = {
        plan: ["Plan", "Manage workspace tier and billing preferences."],
        customize: ["Customize", "Adjust assistant tone, memory, and layout preferences."],
        general: ["General", "Language, appearance, and startup behavior."],
        usage: ["Usage and limits", "Local session quotas and request telemetry."],
        notifications: ["Notifications", prefs.notifications ? "Enabled" : "Muted"],
        voice: ["Voice", prefs.voiceEnabled ? "Enabled" : "Disabled"],
        safety: ["Safety", "Content filters and confirmation prompts."],
        security: ["Security and login", "Active sessions and credential hygiene."],
        storage: ["Storage", "Local browser storage and cached assets."],
        privacy: ["Privacy center", "Export or clear local workspace data."],
        history: ["History and data", prefs.saveHistory ? "Saving local chat history" : "Paused"]
      };
      const [heading, desc] = labels[view] || ["Settings", ""];
      titleEl.textContent = heading;
      bodyEl.innerHTML = `<div class="nebra-acct-group"><div class="nebra-acct-row"><span>${desc}</span></div></div>`;
      return;
    }

    titleEl.textContent = "Settings";
    const q = filterText.trim().toLowerCase();
    const match = (label) => !q || label.toLowerCase().includes(q);

    const sections = [];
    const topRows = [
      match("Account") && `<button type="button" class="nebra-acct-row" data-acct-nav="account"><span class="nebra-acct-row-left"><span class="nebra-acct-avatar">${initials}</span><span>Account</span></span><span class="nebra-acct-meta">${profile.name} &gt;</span></button>`,
      match("Workspace") && `<button type="button" class="nebra-acct-row" data-acct-nav="plan"><span>Workspace</span><span class="nebra-acct-meta">${profile.workspace}</span></button>`,
      match("Upgrade") && `<button type="button" class="nebra-acct-row" data-acct-nav="plan"><span>Upgrade</span><span class="nebra-acct-meta">&gt;</span></button>`
    ].filter(Boolean).join("");
    if (topRows) sections.push(`<div class="nebra-acct-group">${topRows}</div>`);

    if (match("Customize")) {
      sections.push(`<div class="nebra-acct-group"><button type="button" class="nebra-acct-row" data-acct-nav="customize"><span>Customize</span><span class="nebra-acct-meta">&gt;</span></button></div>`);
    }

    const listRows = [
      ["General", "general"],
      ["Usage and limits", "usage"],
      ["Notifications", "notifications"],
      ["Voice", "voice"],
      ["Safety", "safety"],
      ["Security and login", "security"],
      ["Storage", "storage"],
      ["Privacy center", "privacy"],
      ["History and data", "history"]
    ].filter(([label]) => match(label))
      .map(([label, route]) => `<button type="button" class="nebra-acct-row" data-acct-nav="${route}"><span>${label}</span><span class="nebra-acct-meta">&gt;</span></button>`)
      .join("");
    if (listRows) sections.push(`<div class="nebra-acct-group">${listRows}</div>`);

    bodyEl.innerHTML = sections.join("") || `<div class="nebra-acct-group"><div class="nebra-acct-row"><span class="nebra-acct-meta">No matching settings</span></div></div>`;
  };

  const open = (route = "settings") => {
    closeLegacyDrawer();
    stack = route === "settings" ? ["settings"] : ["settings", route];
    filterText = "";
    searchInput.value = "";
    render();
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
  };

  const close = () => {
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    stack = ["settings"];
  };

  backBtn.addEventListener("click", () => {
    if (stack.length > 1) {
      stack.pop();
      render();
    } else {
      close();
    }
  });

  overlay.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-acct-nav]");
    if (nav) {
      stack.push(nav.dataset.acctNav);
      render();
      return;
    }
    if (e.target.closest("[data-acct-logout]")) {
      logout();
    }
  });

  searchInput.addEventListener("input", () => {
    filterText = searchInput.value;
    render();
  });

  document.addEventListener("click", (e) => {
    if (overlay.contains(e.target)) return;
    const trigger = e.target.closest("[data-nebra-profile], [data-open-profile], .profile-btn, .avatar-btn, [aria-label*='profile' i], [aria-label*='account' i]");
    if (!trigger) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    open("settings");
  }, true);

  window.nebraAccount = { open, close, logout };
  return window.nebraAccount;
}
