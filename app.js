import { nebra } from "./nebra-integration.js";

const queryApi = new URLSearchParams(window.location.search).get("api");
if (queryApi) {
  nebra.setBaseUrl(queryApi);
} else if (!localStorage.getItem("nebra_api_base_url")) {
    nebra.setBaseUrl("https://nebra-pwa-backend-production.up.railway.app", false);
}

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
sidebarBackdrop.addEventListener("click", toggleSidebar);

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
      message: text,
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

    if (!streamed) {
      const data = await nebra.sendMessage({
        message: text,
        conversationId: activeConversationId,
      });
      if (data && data.conversation_id) {
        activeConversationId = data.conversation_id;
      }
      aiDiv.textContent =
        (data && (data.reply || data.response || data.message)) ||
        `[Frontend Test] Nebra received: "${text}"`;
    }
  } catch (_err) {
    aiDiv.textContent = `[Frontend Test] Nebra received: "${text}"`;
  }
  chatArea.scrollTop = chatArea.scrollHeight;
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

// --- Nebra Navigation Drawer & Images Workspace ---
const navImagesBtn = document.getElementById("nav-images-btn");
const navImagesRow = document.getElementById("nav-images-row");
const drawerChatBtn = document.getElementById("drawer-chat-btn");
const sidebarViewButtons = Array.from(document.querySelectorAll(".sidebar-item[data-view]"));

const imagesSection = document.createElement("section");
imagesSection.id = "images-workspace";
imagesSection.className = "images-workspace hidden";
imagesSection.innerHTML = `
  <div class="images-header">
    <h2>Nebra AI Images</h2>
    <p>Generate, preview, download, and save images with your Railway backend.</p>
  </div>
  <div class="images-controls">
    <textarea id="img-prompt" rows="3" placeholder="Describe the image you want to generate..."></textarea>
    <div class="images-examples" id="img-examples">
      <button type="button" class="example-chip" data-prompt="Futuristic neon city in rain, ultra detailed, cinematic lighting">Neon city</button>
      <button type="button" class="example-chip" data-prompt="Studio portrait of a robot barista pouring latte art, 35mm photography">Robot barista</button>
      <button type="button" class="example-chip" data-prompt="Cozy anime cabin in snowy mountains at twilight">Anime cabin</button>
      <button type="button" class="example-chip" data-prompt="Isometric 3D floating island with waterfalls and glowing crystals">3D island</button>
    </div>
    <div class="images-grid-3">
      <select id="img-style">
        <option value="Realistic">Realistic</option>
        <option value="Cinematic">Cinematic</option>
        <option value="Anime">Anime</option>
        <option value="Digital Art">Digital Art</option>
        <option value="3D">3D</option>
        <option value="Photography">Photography</option>
      </select>
      <select id="img-aspect">
        <option value="1:1" data-w="1024" data-h="1024">Square (1:1)</option>
        <option value="2:3" data-w="832" data-h="1216">Portrait (2:3)</option>
        <option value="16:9" data-w="1344" data-h="768">Landscape (16:9)</option>
        <option value="custom">Custom</option>
      </select>
      <div class="images-dims">
        <input id="img-width" type="number" min="256" max="2048" step="64" value="1024" disabled />
        <input id="img-height" type="number" min="256" max="2048" step="64" value="1024" disabled />
      </div>
    </div>
    <div class="images-actions">
      <input id="img-ref-file" type="file" accept="image/png,image/jpeg,image/webp" />
      <button type="button" id="img-generate-btn" class="new-chat-pill">Generate Image</button>
    </div>
    <p id="img-status" class="images-status" role="status"></p>
  </div>
  <div class="images-section-block"><h3>Results</h3><div id="img-results" class="images-gallery"></div></div>
  <div class="images-section-block"><h3>My Creations</h3><div id="img-creations" class="images-gallery"></div></div>
`;
chatArea.parentNode.insertBefore(imagesSection, chatArea.nextSibling);

const getBackendBaseUrl = () =>
  (localStorage.getItem("nebra_api_base_url") || "https://nebra-pwa-backend-production.up.railway.app").replace(/\/$/, "");
const getAuthHeaders = () => {
  const t = localStorage.getItem("nebra_auth_token") || localStorage.getItem("token");
  return t ? { Authorization: "Bearer " + t } : {};
};
function setActiveView(view) {
  const isImages = view === "images";
  imagesSection.classList.toggle("hidden", !isImages);
  chatArea.classList.toggle("hidden", isImages);
  navImagesRow?.classList.toggle("is-active", isImages);
  sidebarViewButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.view === view));
  if (isImages) loadMyCreations();
  if (!sidebar.classList.contains("hidden")) toggleSidebar();
}
navImagesBtn?.addEventListener("click", () => setActiveView("images"));
drawerChatBtn?.addEventListener("click", () => setActiveView("chat"));
newChatBtn?.addEventListener("click", () => setActiveView("chat"));
sidebarViewButtons.forEach((b) => b.addEventListener("click", () => {
  if (b.dataset.view === "chat") return setActiveView("chat");
  setActiveView("images");
  const s = document.getElementById("img-status");
  if (s) s.textContent = b.dataset.view + " view — ready for next module.";
}));
document.querySelectorAll("#img-examples .example-chip").forEach((c) =>
  c.addEventListener("click", () => { document.getElementById("img-prompt").value = c.dataset.prompt || ""; })
);
const imgAspect = document.getElementById("img-aspect");
const imgWidth = document.getElementById("img-width");
const imgHeight = document.getElementById("img-height");
imgAspect?.addEventListener("change", () => {
  const o = imgAspect.selectedOptions[0], custom = imgAspect.value === "custom";
  imgWidth.disabled = imgHeight.disabled = !custom;
  if (!custom && o?.dataset.w) { imgWidth.value = o.dataset.w; imgHeight.value = o.dataset.h; }
});
function renderImageCard(container, img, prepend = false) {
  if (!container || !img) return;
  const card = document.createElement("div");
  card.className = "image-card";
  card.innerHTML = `<img src="${img.url}" alt="" /><p>${img.prompt || ""}</p><div class="image-card-actions"><button type="button" data-act="preview">Preview</button><button type="button" data-act="download">Download</button><button type="button" data-act="regen">Regenerate</button><button type="button" data-act="save">${img.saved ? "Saved" : "Save"}</button></div>`;
  card.querySelector('[data-act="preview"]').onclick = () => window.open(img.url, "_blank", "noopener,noreferrer");
  card.querySelector('[data-act="download"]').onclick = async () => {
    const r = await fetch(`${getBackendBaseUrl()}/api/images/${img.id}/download`, { headers: getAuthHeaders() });
    if (!r.ok) return;
    const u = URL.createObjectURL(await r.blob()), a = document.createElement("a");
    a.href = u; a.download = `nebra-${img.id}.png`; a.click(); URL.revokeObjectURL(u);
  };
  card.querySelector('[data-act="regen"]').onclick = () => {
    document.getElementById("img-prompt").value = img.prompt || "";
    document.getElementById("img-generate-btn").click();
  };
  card.querySelector('[data-act="save"]').onclick = async (e) => {
    const r = await fetch(`${getBackendBaseUrl()}/api/images/${img.id}/save`, { method: "POST", headers: getAuthHeaders() });
    if (r.ok) e.target.textContent = "Saved";
  };
  prepend ? container.prepend(card) : container.appendChild(card);
}
async function loadMyCreations() {
  const el = document.getElementById("img-creations"), st = document.getElementById("img-status");
  if (!el) return;
  try {
    const r = await fetch(`${getBackendBaseUrl()}/api/images`, { headers: getAuthHeaders() });
    if (!r.ok) { if (st) st.textContent = `My Creations: backend ${r.status}`; return; }
    const d = await r.json();
    el.innerHTML = "";
    (d.images || []).forEach((img) => renderImageCard(el, img, false));
  } catch { if (st) st.textContent = "Could not reach Railway backend."; }
}
document.getElementById("img-generate-btn")?.addEventListener("click", async () => {
  const pe = document.getElementById("img-prompt"), st = document.getElementById("img-status"), gb = document.getElementById("img-generate-btn");
  const prompt = (pe?.value || "").trim();
  if (!prompt) { if (st) st.textContent = "Enter a prompt first."; return; }
  gb.disabled = true; if (st) st.textContent = "Generating image...";
  try {
    const fd = new FormData();
    fd.append("prompt", prompt);
    fd.append("style", document.getElementById("img-style").value);
    fd.append("aspectRatio", imgAspect.value);
    fd.append("width", imgWidth.value);
    fd.append("height", imgHeight.value);
    const ref = document.getElementById("img-ref-file")?.files?.[0];
    if (ref) fd.append("referenceImage", ref);
    const r = await fetch(`${getBackendBaseUrl()}/api/images/generate`, { method: "POST", headers: getAuthHeaders(), body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Failed (${r.status})`);
    renderImageCard(document.getElementById("img-results"), d.image, true);
    renderImageCard(document.getElementById("img-creations"), d.image, true);
    if (st) st.textContent = "Image generated.";
  } catch (e) { if (st) st.textContent = e.message || "Generation failed."; }
  finally { gb.disabled = false; }
});
