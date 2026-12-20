import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ShieldCheck, ClipboardList, Truck, Lock, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { Btn, Card, Field, Input } from "@/components/kit";
import type { Role } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — Amman Distributors" },
      {
        name: "description",
        content:
          "Sign in as owner, supervisor or salesman to manage dairy stock, routes, sales, payments and closing stock.",
      },
      { property: "og:title", content: "Sign in — Amman Distributors" },
      {
        property: "og:description",
        content: "Role based login for the Amman Distributors dairy distribution management system.",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const { state, login, enterDemoMode } = useStore();
  const navigate = useNavigate();

  // Real credential login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dev-only demo role picker state
  const [role, setRole] = useState<Role>("salesman");
  const [salesmanId, setSalesmanId] = useState("s1");

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setError("Please enter your email/phone and password.");
      return;
    }

    setSubmitting(true);
    try {
      const base = (import.meta.env["VITE_API_URL"] as string | undefined) || "";
      const res = await fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ identifier: trimmedId, password }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        user?: { id: string; role: Role; name: string };
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.message || "Invalid credentials. Please try again.");
        return;
      }

      if (data.user.role === "salesman") {
        login("salesman", data.user.id);
        navigate({ to: "/field" });
      } else {
        login(data.user.role);
        navigate({ to: "/admin" });
      }
    } catch {
      setError("Unable to reach authentication server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const goDevDemo = () => {
    if (role === "salesman") {
      login("salesman", salesmanId);
      navigate({ to: "/field" });
    } else {
      login(role);
      navigate({ to: "/admin" });
    }
  };

  const goClientDemo = () => {
    enterDemoMode("admin");
    navigate({ to: "/admin" });
  };

  const roles: { value: Role; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      value: "salesman",
      label: "Salesman",
      desc: "Route, sales & collection",
      icon: <Truck className="size-5" />,
    },
    {
      value: "supervisor",
      label: "Supervisor",
      desc: "Stock & allocation",
      icon: <ClipboardList className="size-5" />,
    },
    {
      value: "admin",
      label: "Owner / Admin",
      desc: "Full control & reports",
      icon: <ShieldCheck className="size-5" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-primary/10 via-background to-background px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="mb-4 text-center flex flex-col items-center">
          <div className="flex h-20 w-32 items-center justify-center rounded-2xl bg-white p-2 shadow-card border border-border">
            <img src="/logo.png" alt="AK Foods Products" className="h-full w-full object-contain" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground">
            Amman Distributors
          </h1>
          <p className="text-sm text-muted-foreground">Dairy Distribution Management System</p>
        </div>

        <Card className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            <Lock className="size-3.5 text-primary" />
            <span>Sign in to your account</span>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <Field label="Email, Phone, or User ID">
              <Input
                type="text"
                autoComplete="username"
                placeholder="Enter email, phone, or user ID"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={submitting}
              />
            </Field>

            <Field label="Password">
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
            </Field>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Btn type="submit" size="lg" className="w-full gap-2" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </Btn>
          </form>
        </Card>

        <Card className="space-y-3 border-amber-300 bg-amber-50 shadow-sm dark:border-amber-700 dark:bg-amber-950/30">
          <div>
            <p className="text-sm font-bold text-amber-950 dark:text-amber-100">Want to explore the app?</p>
            <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80">
              Browse a sample workspace without signing in. Demo changes stay on this device.
            </p>
          </div>
          <Btn
            type="button"
            className="w-full gap-2 bg-amber-500 text-white hover:bg-amber-600"
            onClick={goClientDemo}
          >
            <Sparkles className="size-4" />
            Explore Client Demo
          </Btn>
        </Card>

        {import.meta.env.DEV && (
          <Card className="space-y-3 border-dashed">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Development Only — Quick Role Switch
            </p>
            {roles.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRole(r.value)}
                className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                  role === r.value
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:bg-muted"
                }`}
              >
                <span
                  className={`grid size-9 place-items-center rounded-xl ${
                    role === r.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {r.icon}
                </span>
                <span className="flex-1">
                  <span className="block text-xs font-bold text-foreground">{r.label}</span>
                  <span className="block text-[11px] text-muted-foreground">{r.desc}</span>
                </span>
              </button>
            ))}

            {role === "salesman" && (
              <div className="rounded-xl bg-muted p-2.5">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Select salesman
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {state.salesmen.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSalesmanId(s.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        salesmanId === s.id
                          ? "border-primary bg-card text-primary"
                          : "border-transparent bg-card/60 text-muted-foreground"
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Btn size="sm" variant="soft" className="w-full" onClick={goDevDemo}>
              Enter Dev Workspace
            </Btn>
          </Card>
        )}
      </div>
    </div>
  );
}
