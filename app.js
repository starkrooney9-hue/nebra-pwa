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

// Toggle Sidebar Drawer
function toggleSidebar() {
  sidebar.classList.toggle("hidden");
  sidebarBackdrop.classList.toggle("hidden");
}

menuToggleBtn.addEventListener("click", toggleSidebar);
sidebarBackdrop.addEventListener("click", toggleSidebar);

newChatBtn.addEventListener("click", () => {
  messagesContainer.innerHTML = "";
  toggleSidebar();
});

// Append Message Bubble
function appendMessage(text, sender) {
  const div = document.createElement("div");
  div.className = `message ${sender}`;
  div.textContent = text;
  messagesContainer.appendChild(div);
  chatArea.scrollTop = chatArea.scrollHeight;
}

// Send Message Handler
async function handleSend() {
  const text = messageInput.value.trim();
  if (!text) return;

  appendMessage(text, "user");
  messageInput.value = "";

  // Temporary local test response until Step 2 Backend is running
  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text })
    });

    if (!response.ok) throw new Error("Backend offline");
    const data = await response.json();
    appendMessage(data.reply, "ai");
  } catch (err) {
    // Fallback test message while testing frontend standalone
    setTimeout(() => {
      appendMessage(`[Frontend Test] Nebra received: "${text}"`, "ai");
    }, 300);
  }
}

sendBtn.addEventListener("click", handleSend);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSend();
});

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) appendMessage(`Attached: ${file.name}`, "user");
});

// Register PWA Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

