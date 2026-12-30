import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const fields = {
  name: { label: "Name", placeholder: "Your full name" },
  email: { label: "Email", placeholder: "you@adg.edu" },
  password: { label: "Password", placeholder: "Enter your password" },
};
type Field = keyof typeof fields;
const minimumLength = 15;
const passwordHint = `Use at least ${minimumLength} characters.`;

function validate(input: HTMLInputElement, registering: boolean) {
  if (input.name === "name" && !input.value.trim()) return "Enter your name.";
  if (input.name === "email") {
    if (!input.value) return "Enter your email address.";
    if (input.validity.typeMismatch) return "Enter a valid email address.";
  }
  if (input.name === "password") {
    if (!input.value) return "Enter your password.";
    if (registering && input.value.length < minimumLength) return passwordHint;
  }
  return "";
}

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const registering = mode === "register";
  const order: Field[] = registering
    ? ["name", "email", "password"]
    : ["email", "password"];
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [visible, setVisible] = useState(false);
  const title = registering ? "Create your account" : "Sign in to ADG";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    let firstInvalid: HTMLInputElement | undefined;

    for (const field of order) {
      const input = event.currentTarget.elements.namedItem(
        field,
      ) as HTMLInputElement;
      const message = validate(input, registering);
      if (message) {
        next[field] = message;
        firstInvalid ??= input;
      }
    }
    setErrors(next);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    // Frontend demo only. No credentials are stored or sent.
    navigate("/", { replace: true });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas [background-image:repeating-linear-gradient(transparent_0_83px,var(--ds-outline-subtle)_84px)] px-4 py-8 font-body text-on-canvas">
      <section
        aria-labelledby="auth-title"
        className="w-full max-w-[448px] min-w-0 rounded-[20px] border border-outline bg-surface p-5 text-on-surface shadow-xl shadow-black/10 sm:p-8"
      >
        <div className="flex items-center gap-2.5 font-display text-headline">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6 text-primary"
          >
            <path
              d="M4 7h16M4 12h16M4 17h16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          DocStack
        </div>
        <h1
          id="auth-title"
          className="mt-6 font-display text-[28px] leading-tight tracking-tight"
        >
          {title}
        </h1>
        <p className="mt-1 text-body text-on-surface-muted">
          {registering
            ? "Join ADG to share documents and track changes with your team."
            : "Access your team’s documents, version history, and comparisons."}
        </p>

        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          {order.map((field) => {
            const password = field === "password";
            const error = errors[field];
            const hint = password && registering ? passwordHint : "";
            const autocomplete = password
              ? registering
                ? "new-password"
                : "current-password"
              : field;
            return (
              <div key={field}>
                <label htmlFor={field} className="mb-1.5 block text-label">
                  {fields[field].label}
                </label>
                <div className="relative">
                  <input
                    id={field}
                    name={field}
                    type={
                      password && !visible
                        ? "password"
                        : field === "email"
                          ? "email"
                          : "text"
                    }
                    autoComplete={autocomplete}
                    required
                    minLength={
                      password && registering ? minimumLength : undefined
                    }
                    placeholder={fields[field].placeholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                      error || hint ? field + "-message" : undefined
                    }
                    onChange={(event) => {
                      if (field in errors) {
                        const message = validate(
                          event.currentTarget,
                          registering,
                        );
                        setErrors((previous) => ({
                          ...previous,
                          [field]: message,
                        }));
                      }
                    }}
                    className={`h-12 w-full rounded-md border bg-canvas px-3.5 text-base placeholder:text-on-surface-muted focus:outline-2 focus:outline-offset-1 focus:outline-primary sm:text-body-lg ${password ? "pr-12" : ""} ${error ? "border-danger" : "border-outline"}`}
                  />
                  {password && (
                    <button
                      type="button"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                      className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md text-on-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      >
                        <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                        {visible && <path d="M3 3l18 18" />}
                      </svg>
                    </button>
                  )}
                </div>
                <p
                  id={field + "-message"}
                  aria-live="polite"
                  className={`mt-1.5 text-sm empty:hidden ${error ? "text-danger" : "text-on-surface-muted"}`}
                >
                  {error || hint}
                </p>
              </div>
            );
          })}
          <button
            type="submit"
            className="mt-2 min-h-12 w-full rounded-full bg-primary px-4 text-label text-on-primary transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            {registering ? "Create account" : title}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4 text-body text-on-surface-muted">
          {registering ? "Already have an account?" : "New to DocStack?"}
          <Link
            to={registering ? "/login" : "/register"}
            className="rounded py-1 text-label text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary"
          >
            {registering ? "Sign in" : "Create an account"}
          </Link>
        </div>
      </section>
    </main>
  );
}
