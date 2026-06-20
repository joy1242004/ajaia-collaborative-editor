import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FileText, Lock, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Log in — DocuFlow" },
      {
        name: "description",
        content: "Log in to DocuFlow to write, share, and edit documents.",
      },
    ],
  }),
  component: AuthPage,
});

const DEMO_ACCOUNTS = [
  { name: "Alice", role: "Owner / Admin", email: "alice@demo.com" },
  { name: "Bob", role: "Editor", email: "bob@demo.com" },
  { name: "Carol", role: "Viewer", email: "carol@demo.com" },
];

function AuthPage() {
  const { signIn, user, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [user, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setSubmitting(true);
    const { error: signInError } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (signInError) {
      setError("Invalid email or password. Try a demo account below.");
      return;
    }
    navigate({ to: "/dashboard" });
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Demo123!");
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <FileText className="size-7" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">DocuFlow</h1>
          <p className="mt-1 text-muted-foreground">Log in to continue</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@demo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Log in
            </Button>
          </form>
        </div>

        <div className="mt-6 rounded-2xl border border-dashed border-border bg-secondary/50 p-5">
          <p className="text-sm font-semibold">Demo accounts</p>
          <p className="mt-1 text-xs text-muted-foreground">
            These are demo accounts. Log in as any of them to test sharing
            between users. Password for all is{" "}
            <span className="font-semibold text-foreground">Demo123!</span>
          </p>
          <div className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => fillDemo(a.email)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:bg-accent/40"
              >
                <div>
                  <span className="text-sm font-medium">{a.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {a.email}
                  </span>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {a.role}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3" />
          Secure internal environment
        </p>
      </div>
    </div>
  );
}