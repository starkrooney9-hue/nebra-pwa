
/**
 * NEBRA PWA Frontend -> FastAPI Backend Integration Layer
 * Covers: auth, chat, conversations, files, user, and voice.
 */

const STORAGE_KEYS = {
  accessToken: "nebra_access_token",
  refreshToken: "nebra_refresh_token",
  baseUrl: "nebra_api_base_url",
};

const DEFAULT_ENDPOINTS = {
  login: "/api/auth/login",
  register: "/api/auth/register",
  logout: "/api/auth/logout",
  refresh: "/api/auth/refresh",
  me: "/api/user/me",
  updateUser: "/api/user/me",
  conversations: "/api/conversations",
  chat: "/api/chat",
  chatStream: "/api/chat/stream",
  uploadFile: "/api/files/upload",
  files: "/api/files",
  voiceTranscribe: "/api/voice/transcribe",
  voiceSynthesize: "/api/voice/synthesize",
};

export class NebraClient {
  /**
   * @param {Object} options
   * @param {string} [options.baseUrl] - e.g. "https://nebra-pwa-backend.onrender.com" or "http://127.0.0.1:8000"
   * @param {Object} [options.endpoints] - Override any route path to match your FastAPI router prefixes
   * @param {Function} [options.onUnauthorized] - Optional callback when 401 occurs after refresh attempt
   */
  constructor(options = {}) {
    const savedBaseUrl =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEYS.baseUrl)
        : null;

    this.baseUrl = (
      options.baseUrl ||
      savedBaseUrl ||
      "http://127.0.0.1:8000"
    ).replace(/\/+$/, "");

    this.endpoints = { ...DEFAULT_ENDPOINTS, ...(options.endpoints || {}) };
    this.onUnauthorized = options.onUnauthorized || null;
    this._refreshPromise = null;
  }

  // --- Configuration & Token Helpers ---

  setBaseUrl(url, persist = true) {
    this.baseUrl = String(url || "").trim().replace(/\/+$/, "");
    if (persist && typeof localStorage !== "undefined") {
      if (this.baseUrl) {
        localStorage.setItem(STORAGE_KEYS.baseUrl, this.baseUrl);
      } else {
        localStorage.removeItem(STORAGE_KEYS.baseUrl);
      }
    }
  }

  getAccessToken() {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(STORAGE_KEYS.accessToken);
  }

  getRefreshToken() {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(STORAGE_KEYS.refreshToken);
  }

  setTokens({ accessToken, refreshToken } = {}) {
    if (typeof localStorage === "undefined") return;
    if (typeof accessToken === "string") {
      if (accessToken) {
        localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
      } else {
        localStorage.removeItem(STORAGE_KEYS.accessToken);
      }
    }
    if (typeof refreshToken === "string") {
      if (refreshToken) {
        localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
      } else {
        localStorage.removeItem(STORAGE_KEYS.refreshToken);
      }
    }
  }

  clearTokens() {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(STORAGE_KEYS.accessToken);
    localStorage.removeItem(STORAGE_KEYS.refreshToken);
  }

  isAuthenticated() {
    return Boolean(this.getAccessToken());
  }

  buildUrl(pathOrEndpointKey, queryParams = null) {
    const rawPath = this.endpoints[pathOrEndpointKey] || pathOrEndpointKey;
    const cleanPath = String(rawPath).startsWith("/")
      ? String(rawPath)
      : `/${rawPath}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);

    if (queryParams && typeof queryParams === "object") {
      Object.entries(queryParams).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      });
    }
    return url.toString();
  }

  // --- Core Request Engine ---

  async request(pathOrKey, options = {}) {
    const {
      method = "GET",
      body = undefined,
      headers = {},
      query = null,
      auth = true,
      responseType = "auto", // "auto" | "json" | "text" | "blob" | "response"
      _retry = false,
    } = options;

    const url = this.buildUrl(pathOrKey, query);
    const reqHeaders = new Headers(headers);

    if (auth) {
      const token = this.getAccessToken();
      if (token && !reqHeaders.has("Authorization")) {
        reqHeaders.set("Authorization", `Bearer ${token}`);
      }
    }

    let payload = body;
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;
    const isUrlSearchParams =
      typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams;

    if (body !== undefined && body !== null && !isFormData && !isUrlSearchParams) {
      if (typeof body === "object") {
        if (!reqHeaders.has("Content-Type")) {
          reqHeaders.set("Content-Type", "application/json");
        }
        payload = JSON.stringify(body);
      }
    }

    const res = await fetch(url, {
      method,
      headers: reqHeaders,
      body: method === "GET" || method === "HEAD" ? undefined : payload,
    });

    // Attempt one silent token refresh on 401 if refresh token exists
    if (res.status === 401 && auth && !_retry && this.getRefreshToken()) {
      const refreshed = await this._refreshAccessToken();
      if (refreshed) {
        return this.request(pathOrKey, { ...options, _retry: true });
      }
    }

    if (res.status === 401 && this.onUnauthorized) {
      this.onUnauthorized(res);
    }

    if (!res.ok) {
      let errorDetail = res.statusText;
      let errorData = null;
      try {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          errorData = await res.json();
          errorDetail =
            errorData.detail || errorData.message || JSON.stringify(errorData);
        } else {
          const text = await res.text();
          if (text) errorDetail = text;
        }
      } catch (_) {
        // Ignore parse errors on error bodies
      }

      const err = new Error(`NEBRA API Error (${res.status}): ${errorDetail}`);
      err.status = res.status;
      err.data = errorData;
      throw err;
    }

    if (responseType === "response") return res;
    if (responseType === "blob") return res.blob();
    if (responseType === "text") return res.text();

    if (res.status === 204) return null;

    const contentType = res.headers.get("content-type") || "";
    if (responseType === "json" || contentType.includes("application/json")) {
      return res.json();
    }
    return res.text();
  }

  async _refreshAccessToken() {
    if (this._refreshPromise) return this._refreshPromise;

    this._refreshPromise = (async () => {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) return false;

      try {
        const data = await this.request("refresh", {
          method: "POST",
          body: { refresh_token: refreshToken },
          auth: false,
          _retry: true,
        });

        const newAccess = data?.access_token || data?.accessToken;
        const newRefresh = data?.refresh_token || data?.refreshToken;
        if (!newAccess) return false;

        this.setTokens({
          accessToken: newAccess,
          refreshToken: newRefresh || refreshToken,
        });
        return true;
      } catch (_) {
        this.clearTokens();
        return false;
      } finally {
        this._refreshPromise = null;
      }
    })();

    return this._refreshPromise;
  }

  // --- 1. Auth Routes ---

  async register(payload) {
    const data = await this.request("register", {
      method: "POST",
      body: payload,
      auth: false,
    });
    this._extractAndStoreTokens(data);
    return data;
  }

  async login(credentials) {
    // Supports { email, password } or { username, password }
    const data = await this.request("login", {
      method: "POST",
      body: credentials,
      auth: false,
    });
    this._extractAndStoreTokens(data);
    return data;
  }

  async logout() {
    try {
      await this.request("logout", { method: "POST" });
    } catch (_) {
      // Proceed with local cleanup even if server session already expired
    } finally {
      this.clearTokens();
    }
  }

  _extractAndStoreTokens(data) {
    if (!data || typeof data !== "object") return;
    const accessToken = data.access_token || data.accessToken || data.token;
    const refreshToken = data.refresh_token || data.refreshToken;
    this.setTokens({ accessToken, refreshToken });
  }

  // --- 2. User Routes ---

  async getCurrentUser() {
    return this.request("me", { method: "GET" });
  }

  async updateUser(updates) {
    return this.request("updateUser", { method: "PATCH", body: updates });
  }

  // --- 3. Conversations Routes ---

  async listConversations(params = {}) {
    return this.request("conversations", { method: "GET", query: params });
  }

  async createConversation(payload = {}) {
    return this.request("conversations", { method: "POST", body: payload });
  }

  async getConversation(conversationId) {
    return this.request(`${this.endpoints.conversations}/${conversationId}`, {
      method: "GET",
    });
  }

  async deleteConversation(conversationId) {
    return this.request(`${this.endpoints.conversations}/${conversationId}`, {
      method: "DELETE",
    });
  }

  // --- 4. Chat Routes (Standard + SSE/Chunked Streaming) ---

  async sendMessage({ content, message, conversationId = null, extra = {} }) {
    return this.request("chat", {
      method: "POST",
      body: {
        content: (content ?? message),
        ...(conversationId ? { conversation_id: conversationId } : {}),
        ...extra,
      },
    });
  }

  /**
   * Streams text chunks from a FastAPI StreamingResponse endpoint.
   * @param {Object} params
   * @param {string} params.message
   * @param {string|null} [params.conversationId]
   * @param {Function} [params.onToken] - Called with each decoded text chunk
   * @param {AbortSignal} [params.signal]
   */
  async streamMessage({
    content, message,
    conversationId = null,
    onToken = null,
    signal = undefined,
  }) {
    const url = this.buildUrl("chatStream");
    const headers = new Headers({ "Content-Type": "application/json" });
    const token = this.getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const res = await fetch(url, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        content: (content ?? message),
        ...(conversationId ? { conversation_id: conversationId } : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`NEBRA Stream Error (${res.status}): ${errText}`);
    }

    if (!res.body) {
      const fullText = await res.text();
      if (onToken && fullText) onToken(fullText);
      return fullText;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      fullText += chunk;
      if (onToken) onToken(chunk, fullText);
    }

    return fullText;
  }

  // --- 5. File Routes ---

  async uploadFile(file, extraFields = {}) {
    const formData = new FormData();
    formData.append("file", file);
    Object.entries(extraFields).forEach(([k, v]) => {
      if (v !== undefined && v !== null) formData.append(k, String(v));
    });

    return this.request("uploadFile", {
      method: "POST",
      body: formData,
    });
  }

  async listFiles(params = {}) {
    return this.request("files", { method: "GET", query: params });
  }

  // --- 6. Voice Routes ---

  async transcribeAudio(audioBlob, filename = "recording.webm", extraFields = {}) {
    const formData = new FormData();
    formData.append("file", audioBlob, filename);
    Object.entries(extraFields).forEach(([k, v]) => {
      if (v !== undefined && v !== null) formData.append(k, String(v));
    });

    return this.request("voiceTranscribe", {
      method: "POST",
      body: formData,
    });
  }

  async synthesizeSpeech(payload) {
    // Returns a Blob (e.g. audio/mpeg or audio/wav) for <audio> playback
    return this.request("voiceSynthesize", {
      method: "POST",
      body: typeof payload === "string" ? { text: payload } : payload,
      responseType: "blob",
    });
  }
}

export const nebra = new NebraClient();

if (typeof window !== "undefined") {
  window.NebraClient = NebraClient;
  window.nebra = nebra;
}

