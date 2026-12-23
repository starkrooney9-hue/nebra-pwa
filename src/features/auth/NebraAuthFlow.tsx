Build the frontend for the **NEBRA** phone number verification flow as a responsive mobile-first web/PWA screen (matching the dark-mode mockup with no browser chrome, status bar, or OS navigation bar) connected to the sign-up screen.

### 1. Visual Design & Layout
- **Background & Branding:** Deep near-black background (`#07050c` / `#090611`) with curved purple/violet abstract ribbon waves in the top corners and bottom-right corner. Center the purple-gradient `N` logo mark above the bold white `NEBRA` wordmark.
- **Header Copy:**
  - Heading: `Verify your phone number` (bold white, centered).
  - Subcopy: `We sent a 6-digit code via SMS to ` followed by the user's phone number in bold (e.g., `+256 7XX XXX XXX` fallback if opened directly), then `Enter it below to continue.`
- **Center Illustration:** Circular dark-purple badge containing a violet outline smartphone icon with a chat bubble (`...`) and subtle sparkle accents.
- **OTP Input:** Six equal-width rounded dark-bordered boxes in a single horizontal row for a 6-digit verification code.
- **Primary CTA:** Full-width rounded pill button with a vibrant purple gradient (`Verify`), subtle glow, and white label.
- **Resend Section:** Centered text `Didn't receive the code?` with a `Resend code` action, a small clock icon, and `You can resend in <N> seconds`.
- **Secondary Action:** Centered `< Change phone number` link/button at the bottom.

### 2. State & Flow Between Sign-Up and Verification
- Pass the phone number (and country code, defaulting to `+256`) from the **Create your account** sign-up screen into the verification screen via router state, URL/query params, or a shared store/context.
- Display the user's actual entered phone number (formatted cleanly, or masked if desired while keeping the country code and digits clear) in the subcopy so the verification screen reflects what was typed on sign-up.
- **Change phone number:** Tapping `< Change phone number` navigates back to the sign-up screen with the `Phone` tab active and pre-fills the existing number so the user can edit it and trigger a new SMS to the updated number.

### 3. Interactive Behavior & Timers
- **6-Digit Box UX:** Auto-focus the next box on digit entry, support `Backspace` moving to the previous box, allow pasting a full 6-digit code across all boxes, and restrict input to numeric digits (`0-9`).
- **Verify & Countdown:**
  - Tapping **Verify** validates that all 6 digits are entered (showing an inline error if incomplete/invalid), triggers verification state (loading spinner/disabled state during check), and **starts a countdown timer at 50 seconds** (configurable via a constant `RESEND_COOLDOWN_SECONDS = 50`).
  - Keep the countdown ticking every second (`49`, `48`, ... `0`) using a clean interval/timestamp calculation so it doesn't drift.
- **Resend SMS:**
  - While the timer is above `0`, `Resend code` is disabled/muted and displays `You can resend in <N> seconds`.
  - Once the timer reaches `0` and the user still has not verified, enable/highlight `Resend code` and prompt that they can resend. Tapping it simulates/calls the SMS resend API, clears/resets feedback, and restarts the 50-second countdown.

### 4. Deliverables
- Provide clean, working component code (React + TypeScript + Tailwind CSS, or specify your stack) including:
  - Sign-up phone input handoff
  - Verification screen component
  - Countdown/resend hook or state logic
  - Clear mock `verifyOtp(phone, code)` and `resendOtp(phone)` functions ready to wire to a real backend.

