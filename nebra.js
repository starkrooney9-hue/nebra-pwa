(() => {
  const BASE_URL =
    (typeof window.API_BASE_URL === "string" && window.API_BASE_URL.trim()) ||
    "https://nebra-pwa-backend-production.up.railway.app/api";

  async function streamMessage({ content, conversationId, onToken }) {
    const response = await fetch(`${BASE_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        conversation_id: conversationId ?? null,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const reply = data.reply ?? "";
    if (typeof onToken === "function") {
      onToken(reply, reply);
    }
    return data;
  }

  async function uploadFile(file) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${BASE_URL}/files/upload`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: HTTP ${response.status}`);
    }
    return response.json();
  }

  window.nebra = { streamMessage, uploadFile };
})();
