# ADR-004: Calm Forms & 5-Rule Password Checklist

- **Status:** Accepted
- **Context:** Clinical portal auth forms must be accessible, prevent double submissions, and handle server-side 409 uniqueness conflicts without losing user input.
- **Decision:** Use `noValidate` forms that focus the first invalid field, trim username/email (never passwords), disable submit immediately on click, render `"Sign in instead"` outside `error-email` (K5), and pair Signup with an unlabeled 5-rule `PasswordChecklist` (180ms check pop-in, 120ms reduced motion). Login omits the checklist and always shows `"Invalid username or password"`.
- **Consequences:** Predictable keyboard/screen-reader flow and zero accidental duplicate POST requests.
