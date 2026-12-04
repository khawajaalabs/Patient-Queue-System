import { GoogleButton } from "@/components/google-button";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, FileText, Loader2, LockKeyhole, ShieldCheck, Activity } from "lucide-react";
import { toast } from "sonner";
import { register } from "@/services/auth";
import { friendlyError } from "@/services/errors";
import { Btn, Field, Logo } from "@/components/qc";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Create an account — Neuro Spine Care Center" }] }),
  component: Register,
});

const highlights = [
  { icon: ShieldCheck, label: "Private by design", detail: "Records stay encrypted." },
  { icon: Activity, label: "Live queue", detail: "Know your turn instantly." },
  { icon: FileText, label: "Digital reports", detail: "Scans and visits together." },
];

function Register() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (data.get("password") !== data.get("confirm")) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await register(
        String(data.get("name")),
        String(data.get("email")),
        String(data.get("phone")),
        String(data.get("password")),
      );
      toast.success("Account created. Welcome to Neuro Spine Care Center.");
      await navigate({ to: "/patient/dashboard" });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-display p-12 lg:flex lg:flex-col">
        <div className="login-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -right-32 -top-32 size-[420px] rounded-full bg-display-accent/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 text-display-foreground">
          <Logo />
          <p className="ml-[42px] mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-display-accent">
            Patient Portal
          </p>
        </div>
        <div className="relative z-10 mt-auto max-w-lg">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-display-accent">
            Neuro Spine Care Center
          </p>
          <h1 className="text-[44px] font-semibold leading-[1.08] tracking-tight text-display-foreground">
            Less waiting. Better patient flow.
          </h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-display-muted">
            Join the clinic queue remotely and arrive closer to your turn.
          </p>
          <div className="mt-10 grid gap-3 sm:grid-cols-3">
            {highlights.map(({ icon: Icon, label, detail }) => (
              <div
                className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
                key={label}
              >
                <Icon className="size-5 text-display-accent" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-display-foreground">{label}</p>
                <p className="mt-1 text-xs leading-relaxed text-display-muted">{detail}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative z-10 mt-10 text-xs text-display-muted">
          Neuro Spine Care Center · Patient portal
        </p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[430px]">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <div className="surface p-7 sm:p-9">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="size-4" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                Patient registration
              </span>
            </div>
            <h2 className="mt-4 text-[28px] font-semibold tracking-tight">Create your account</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Your next visit, with less waiting.
            </p>
            <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              Patient registration only. Clinic staff accounts are created by your clinic
              administrator and cannot be created here.
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <Field label="Full name" name="name" autoComplete="name" required />
              <Field label="Email" name="email" type="email" autoComplete="email" required />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" required />
              <Field
                label="Password"
                name="password"
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
              />
              <Field
                label="Confirm password"
                name="confirm"
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
              />
              {error && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{error}</p>
                </div>
              )}
              <Btn size="lg" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Creating account…
                  </>
                ) : (
                  <>
                    Create account <ArrowRight className="size-4" />
                  </>
                )}
              </Btn>
            </form>

            <GoogleButton label="Continue with Google — patient account" />
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Already registered?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              This account is for patients only and is used to manage your clinic visits.
            </p>
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <LockKeyhole className="size-3.5" aria-hidden="true" />
            Encrypted and private · Patient access only
          </p>
        </div>
      </main>
    </div>
  );
}
