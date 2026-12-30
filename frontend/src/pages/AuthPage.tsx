import { EyeIcon, EyeOffIcon, LayersIcon } from "lucide-react";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "../components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../components/ui/input-group";

const fields = {
  name: { label: "Name", placeholder: "Your full name" },
  email: { label: "Email", placeholder: "you@adg.edu" },
  password: { label: "Password", placeholder: "Enter your password" },
};
type FieldName = keyof typeof fields;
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
  const order: FieldName[] = registering
    ? ["name", "email", "password"]
    : ["email", "password"];
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [visible, setVisible] = useState(false);
  const title = registering ? "Create your account" : "Sign in to ADG";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Partial<Record<FieldName, string>> = {};
    let firstInvalid: HTMLInputElement | undefined;

    for (const field of order) {
      const input = event.currentTarget.elements.namedItem(
        field,
      ) as HTMLInputElement;
      const message = validate(input, registering);
      next[field] = message;
      if (message) {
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
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <Card className="w-full max-w-md min-w-0">
        <CardHeader>
          <div className="mb-3 flex items-center gap-2 font-display text-xl">
            <LayersIcon className="text-primary" aria-hidden="true" />
            DocStack
          </div>
          <h1 className="font-display text-2xl">{title}</h1>
          <CardDescription>
            {registering
              ? "Join ADG to share documents and track changes with your team."
              : "Access your team’s documents, version history, and comparisons."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={submit}>
            <FieldGroup>
              {order.map((field) => {
                const password = field === "password";
                const error = errors[field];
                const showHint = password && registering && !error;
                const messageId = `${field}-message`;
                const props = {
                  id: field,
                  name: field,
                  placeholder: fields[field].placeholder,
                  required: true,
                  "aria-invalid": Boolean(error),
                  "aria-describedby": error || showHint ? messageId : undefined,
                  onChange: (event: ChangeEvent<HTMLInputElement>) => {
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
                  },
                };
                return (
                  <Field key={field} data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor={field}>
                      {fields[field].label}
                    </FieldLabel>
                    {password ? (
                      <InputGroup>
                        <InputGroupInput
                          {...props}
                          type={visible ? "text" : "password"}
                          autoComplete={
                            registering ? "new-password" : "current-password"
                          }
                          minLength={registering ? minimumLength : undefined}
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupButton
                            type="button"
                            size="icon-sm"
                            aria-label={
                              visible ? "Hide password" : "Show password"
                            }
                            onClick={() => setVisible((v) => !v)}
                          >
                            {visible ? <EyeOffIcon /> : <EyeIcon />}
                          </InputGroupButton>
                        </InputGroupAddon>
                      </InputGroup>
                    ) : (
                      <Input
                        {...props}
                        type={field === "email" ? "email" : "text"}
                        autoComplete={field}
                      />
                    )}
                    {error && <FieldError id={messageId}>{error}</FieldError>}
                    {showHint && (
                      <FieldDescription id={messageId}>
                        {passwordHint}
                      </FieldDescription>
                    )}
                  </Field>
                );
              })}
              <Button type="submit" size="lg">
                {registering ? "Create account" : title}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {registering ? "Already have an account?" : "New to DocStack?"}
          </span>
          <Button
            variant="link"
            nativeButton={false}
            render={<Link to={registering ? "/login" : "/register"} />}
          >
            {registering ? "Sign in" : "Create an account"}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
