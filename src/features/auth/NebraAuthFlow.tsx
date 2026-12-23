import React, { useEffect, useMemo, useRef, useState } from "react";

const RESEND_COOLDOWN_SECONDS = 50;

type AuthStep = "signup" | "verify" | "verified";
type SignupMethod = "phone" | "email";

export interface NebraAuthFlowProps {
  initialCountryCode?: string;
  initialPhone?: string;
  onVerified?: (payload: { phone: string; code: string }) => void;
}

async function sendVerificationSms(phone: string): Promise<{ ok: boolean }> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return { ok: Boolean(phone.trim()) };
}

async function verifySmsCode(
  phone: string,
  code: string
): Promise<{ ok: boolean; message?: string }> {
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (code.length !== 6) {
    return { ok: false, message: "Enter all 6 digits to verify." };
  }
  return { ok: true };
}

function formatDisplayPhone(countryCode: string, rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^\d]/g, "");
  if (!cleaned) return `${countryCode} 7XX XXX XXX`;
  const grouped = cleaned.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
  return `${countryCode} ${grouped}`;
}

function NebraBackgroundRibbons() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#06040a]">
      <svg
        className="absolute -top-10 -left-16 h-72 w-[130%] opacity-90"
        viewBox="0 0 800 360"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nebraRibbonTop" x1="0" y1="0" x2="800" y2="260">
            <stop offset="0%" stopColor="#8b2cf5" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#5a189a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#1b0933" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-40 240 C120 110, 260 220, 440 70 C580 -40, 710 30, 840 120 L840 0 L-40 0 Z"
          fill="url(#nebraRibbonTop)"
        />
        <path
          d="M-40 185 C140 50, 320 170, 520 20"
          stroke="#b56bff"
          strokeOpacity="0.45"
          strokeWidth="3"
        />
      </svg>
      <svg
        className="absolute -right-20 -bottom-16 h-64 w-96 opacity-85"
        viewBox="0 0 420 280"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nebraRibbonBottom" x1="420" y1="280" x2="40" y2="20">
            <stop offset="0%" stopColor="#9d4edd" stopOpacity="0.75" />
            <stop offset="65%" stopColor="#3c096c" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#06040a" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M440 290 C280 230, 210 120, 60 290 L440 290 Z"
          fill="url(#nebraRibbonBottom)"
        />
      </svg>
    </div>
  );
}

function NebraLogo() {
  return (
    <div className="flex flex-col items-center">
      <svg
        className="h-16 w-20 drop-shadow-[0_0_24px_rgba(157,78,221,0.55)]"
        viewBox="0 0 120 90"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nebraMarkGrad" x1="15" y1="75" x2="105" y2="15">
            <stop offset="0%" stopColor="#7b2cbf" />
            <stop offset="55%" stopColor="#c77dff" />
            <stop offset="100%" stopColor="#9d4edd" />
          </linearGradient>
        </defs>
        <path
          d="M22 72 V38 C22 18 54 18 62 42 L70 60 C77 75 98 68 98 48 V20"
          stroke="url(#nebraMarkGrad)"
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="mt-1 text-3xl font-extrabold tracking-[0.14em] text-white">
        NEBRA
      </span>
    </div>
  );
}

function UgandaFlag() {
  return (
    <svg className="h-4 w-6 rounded-[2px]" viewBox="0 0 24 16" aria-hidden="true">
      <rect y="0" width="24" height="2.66" fill="#000" />
      <rect y="2.66" width="24" height="2.66" fill="#FCDC04" />
      <rect y="5.33" width="24" height="2.66" fill="#D90000" />
      <rect y="8" width="24" height="2.66" fill="#000" />
      <rect y="10.66" width="24" height="2.66" fill="#FCDC04" />
      <rect y="13.33" width="24" height="2.66" fill="#D90000" />
      <circle cx="12" cy="8" r="3.4" fill="#fff" />
      <circle cx="12" cy="8" r="2.1" fill="#D90000" />
    </svg>
  );
}

export function NebraAuthFlow({
  initialCountryCode = "+256",
  initialPhone = "",
  onVerified,
}: NebraAuthFlowProps) {
  const [step, setStep] = useState<AuthStep>("signup");
  const [method, setMethod] = useState<SignupMethod>("phone");
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [countdownActive, setCountdownActive] = useState<boolean>(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const formattedPhone = useMemo(
    () => formatDisplayPhone(countryCode, phone),
    [countryCode, phone]
  );

  useEffect(() => {
    if (!countdownActive || secondsLeft <= 0) {
      if (secondsLeft <= 0) setCountdownActive(false);
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setCountdownActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [countdownActive, secondsLeft]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);

    if (method === "phone" && phone.replace(/\D/g, "").length < 7) {
      setSignupError("Enter a valid phone number to receive the SMS code.");
      return;
    }
    if (method === "email" && !email.includes("@")) {
      setSignupError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setSignupError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setSignupError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setSignupError("Please agree to the Terms and Conditions and Privacy Policy.");
      return;
    }

    setIsSubmitting(true);
    try {
      await sendVerificationSms(formattedPhone);
      setDigits(["", "", "", "", "", ""]);
      setVerifyError(null);
      setStatusMessage(null);
      setSecondsLeft(0);
      setCountdownActive(false);
      setStep("verify");
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const numeric = value.replace(/\D/g, "");
    setVerifyError(null);

    if (!numeric) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (numeric.length > 1) {
      const pasted = numeric.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      pasted.forEach((char, idx) => {
        next[idx] = char;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = numeric;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const code = digits.join("");
    setVerifyError(null);
    setStatusMessage(null);

    setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    setCountdownActive(true);

    setIsSubmitting(true);
    try {
      const result = await verifySmsCode(formattedPhone, code);
      if (!result.ok) {
        setVerifyError(result.message ?? "Verification failed. Try again.");
        return;
      }
      setCountdownActive(false);
      setStep("verified");
      onVerified?.({ phone: formattedPhone, code });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    if (countdownActive && secondsLeft > 0) return;
    setVerifyError(null);
    setIsSubmitting(true);
    try {
      await sendVerificationSms(formattedPhone);
      setDigits(["", "", "", "", "", ""]);
      setStatusMessage(`A new 6-digit code was sent to ${formattedPhone}.`);
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      setCountdownActive(true);
      inputRefs.current[0]?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePhoneNumber = () => {
    setMethod("phone");
    setCountdownActive(false);
    setSecondsLeft(0);
    setVerifyError(null);
    setStatusMessage(null);
    setStep("signup");
  };

  return (
    <div className="relative min-h-screen w-full text-white">
      <NebraBackgroundRibbons />

      <main className="relative z-10 mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-5 py-8">
        <div className="flex flex-col items-center">
          <NebraLogo />

          {step === "signup" && (
            <form onSubmit={handleCreateAccount} className="mt-6 w-full space-y-4">
              <div className="text-center">
                <h1 className="text-3xl font-bold tracking-tight">
                  Create your account
                </h1>
                <p className="mt-1 text-sm text-white/75">
                  Join Nebra to get started
                </p>
              </div>

              <div className="grid grid-cols-2 rounded-full bg-[#191226] p-1">
                <button
                  type="button"
                  onClick={() => setMethod("phone")}
                  className={`rounded-full py-2.5 text-sm font-semibold transition ${
                    method === "phone"
                      ? "bg-gradient-to-r from-[#7b2cbf] to-[#9d4edd] text-white shadow-[0_0_20px_rgba(157,78,221,0.45)]"
                      : "text-white/75"
                  }`}
                >
                  Phone
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("email")}
                  className={`rounded-full py-2.5 text-sm font-semibold transition ${
                    method === "email"
                      ? "bg-gradient-to-r from-[#7b2cbf] to-[#9d4edd] text-white shadow-[0_0_20px_rgba(157,78,221,0.45)]"
                      : "text-white/75"
                  }`}
                >
                  Email
                </button>
              </div>

              {method === "phone" ? (
                <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#120d1d]/90 px-4 py-3.5">
                  <UgandaFlag />
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="bg-transparent text-sm font-semibold text-white outline-none"
                  >
                    <option value="+256" className="bg-[#120d1d]">
                      +256
                    </option>
                    <option value="+254" className="bg-[#120d1d]">
                      +254
                    </option>
                    <option value="+255" className="bg-[#120d1d]">
                      +255
                    </option>
                  </select>
                  <span className="h-5 w-px bg-white/15" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="Phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-transparent text-sm text-white placeholder-white/45 outline-none"
                  />
                </div>
              ) : (
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-white/15 bg-[#120d1d]/90 px-4 py-3.5 text-sm text-white placeholder-white/45 outline-none"
                />
              )}

              <div className="flex items-center rounded-2xl border border-white/15 bg-[#120d1d]/90 px-4 py-3.5">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder-white/45 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="ml-2 text-xs text-white/70"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div className="flex items-center rounded-2xl border border-white/15 bg-[#120d1d]/90 px-4 py-3.5">
                <input
                  type={showConfirm ? "text" : "password"}
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder-white/45 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="ml-2 text-xs text-white/70"
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-white/15 bg-[#120d1d]/75 p-4 text-xs leading-5 text-white/80">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#9d4edd]"
                />
                <span>
                  I have read and agree to the{" "}
                  <span className="underline">Terms and Conditions</span> and{" "}
                  <span className="underline">Privacy Policy</span>.
                </span>
              </label>

              {signupError && (
                <p className="text-center text-sm text-rose-300">{signupError}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-full bg-gradient-to-r from-[#7b2cbf] via-[#9d4edd] to-[#7b2cbf] py-4 text-base font-semibold text-white shadow-[0_0_28px_rgba(157,78,221,0.55)] transition active:scale-[0.99] disabled:opacity-60"
              >
                {isSubmitting ? "Sending code..." : "Create account"}
              </button>
            </form>
          )}

          {step === "verify" && (
            <section className="mt-7 flex w-full flex-col items-center text-center">
              <h1 className="text-3xl font-bold leading-tight">
                Verify your phone
                <br />
                number
              </h1>

              <p className="mt-3 max-w-xs text-sm leading-6 text-white/80">
                We sent a 6-digit code via SMS to{" "}
                <strong className="font-semibold text-white">
                  {formattedPhone}
                </strong>
                . Enter it below to continue.
              </p>

              <div className="my-7 flex h-28 w-28 items-center justify-center rounded-full bg-[#191029] shadow-[0_0_32px_rgba(157,78,221,0.22)]">
                <svg
                  className="h-16 w-16 text-[#a855f7]"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="14"
                    y="7"
                    width="30"
                    height="50"
                    rx="6"
                    stroke="currentColor"
                    strokeWidth="3.2"
                  />
                  <rect
                    x="28"
                    y="20"
                    width="26"
                    height="18"
                    rx="5"
                    fill="#191029"
                    stroke="#c084fc"
                    strokeWidth="3"
                  />
                  <circle cx="35" cy="29" r="1.8" fill="#e9d5ff" />
                  <circle cx="41" cy="29" r="1.8" fill="#e9d5ff" />
                  <circle cx="47" cy="29" r="1.8" fill="#e9d5ff" />
                </svg>
              </div>

              <div className="grid w-full grid-cols-6 gap-2">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    aria-label={`Digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(index, e)}
                    className="h-14 w-full rounded-xl border border-white/20 bg-[#140e22]/90 text-center text-xl font-bold text-white outline-none transition focus:border-[#c084fc] focus:shadow-[0_0_14px_rgba(168,85,247,0.45)]"
                  />
                ))}
              </div>

              {verifyError && (
                <p className="mt-3 text-sm text-rose-300">{verifyError}</p>
              )}
              {statusMessage && (
                <p className="mt-3 text-sm text-purple-200">{statusMessage}</p>
              )}

              <button
                type="button"
                onClick={handleVerify}
                disabled={isSubmitting}
                className="mt-6 w-full rounded-full bg-gradient-to-r from-[#7b2cbf] via-[#9d4edd] to-[#7b2cbf] py-4 text-base font-semibold text-white shadow-[0_0_28px_rgba(157,78,221,0.55)] transition active:scale-[0.99] disabled:opacity-60"
              >
                {isSubmitting ? "Verifying..." : "Verify"}
              </button>

              <div className="mt-6 space-y-1.5 text-sm">
                <p className="text-white/80">
                  Didn&apos;t receive the code?{" "}
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={countdownActive && secondsLeft > 0}
                    className={`font-semibold underline-offset-2 ${
                      countdownActive && secondsLeft > 0
                        ? "cursor-not-allowed text-white/45"
                        : "text-[#c084fc] underline hover:text-white"
                    }`}
                  >
                    Resend code
                  </button>
                </p>

                <p className="text-xs text-white/60">
                  {countdownActive && secondsLeft > 0 ? (
                    <>
                      You can resend in{" "}
                      <strong className="text-white">{secondsLeft}</strong> seconds
                    </>
                  ) : (
                    <>
                      You can resend in{" "}
                      <strong className="text-white">
                        {RESEND_COOLDOWN_SECONDS}
                      </strong>{" "}
                      seconds once you tap Verify, or resend now.
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={handleChangePhoneNumber}
                className="mt-8 text-sm font-medium text-white/85 underline underline-offset-4 hover:text-white"
              >
                &lt; Change phone number
              </button>
            </section>
          )}

          {step === "verified" && (
            <section className="mt-10 flex w-full flex-col items-center text-center">
              <h1 className="text-3xl font-bold">Phone verified</h1>
              <p className="mt-3 text-sm text-white/80">
                Your number <strong className="text-white">{formattedPhone}</strong>{" "}
                is confirmed.
              </p>
              <button
                type="button"
                onClick={handleChangePhoneNumber}
                className="mt-8 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white"
              >
                Back to sign up
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default NebraAuthFlow;
