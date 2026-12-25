const NEBRA_AUTH_BASE = "https://nebra-pwa-backend.onrender.com/api/auth";
const TOKEN_KEY = "nebra_access_token";
const USER_KEY = "nebra_user";

export function normalizeUgPhone(rawPhone, countryCode = "+256") {
  const cleaned = String(rawPhone || "").replace(/[^\d+]/g, "");
  if (cleaned.startsWith("+")) return cleaned;
  if (cleaned.startsWith("256")) return `+${cleaned}`;
  if (cleaned.startsWith("0")) return `${countryCode}${cleaned.slice(1)}`;
  return `${countryCode}${cleaned}`;
}

export async function sendNebraPhoneOtp(rawPhone, countryCode = "+256") {
  const phone = normalizeUgPhone(rawPhone, countryCode);
  const res = await fetch(`${NEBRA_AUTH_BASE}/send-phone-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to send SMS verification code.");
  }
  return {
    phone,
    expiresInSeconds: Number(data.expires_in_seconds) || 600,
  };
}

export async function verifyNebraPhoneOtp(rawPhone, otpCode, countryCode = "+256") {
  const phone = normalizeUgPhone(rawPhone, countryCode);
  const res = await fetch(`${NEBRA_AUTH_BASE}/verify-phone-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      phone,
      otp_code: String(otpCode || "").trim(),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.detail || "Invalid or expired verification code.");
  }

  sessionStorage.setItem(TOKEN_KEY, data.access_token);
  localStorage.setItem(TOKEN_KEY, data.access_token);
  if (data.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }
  return data;
}

export function getNebraAuthHeaders() {
  const token =
    sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

if (typeof window !== "undefined") {
  window.NebraPhoneAuth = {
    normalizeUgPhone,
    sendNebraPhoneOtp,
    verifyNebraPhoneOtp,
    getNebraAuthHeaders,
  };
}
