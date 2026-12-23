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
