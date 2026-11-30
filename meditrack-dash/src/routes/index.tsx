import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { login } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import { ApiError } from "@/lib/http";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    // Already signed in → skip the login screen.
    if (isAuthenticated()) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "MediTrack — Entrar" },
      {
        name: "description",
        content: "Acesse sua conta MediTrack para acompanhar doses e residentes.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Digite um e-mail válido.";
    if (password.length < 6) next.password = "A senha deve ter pelo menos 6 caracteres.";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await login(email, password);
      queryClient.clear();
      navigate({ to: "/dashboard" });
    } catch (err) {
      // Wrong credentials come back as 401; rate limiting (429) and network problems keep their own message.
      setFormError(
        err instanceof ApiError && err.status === 401
          ? "E-mail ou senha inválidos."
          : err instanceof Error
            ? err.message
            : "Falha no login",
      );
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-center px-6 py-6 border-b border-border/60">
        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined icon-fill text-primary"
            style={{ fontSize: 28 }}
          >
            pill
          </span>
          <span className="text-xl font-bold tracking-tight text-foreground">MediTrack</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="rounded-2xl bg-card border border-border shadow-sm px-8 py-10">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
                <span
                  className="material-symbols-outlined icon-fill text-primary"
                  style={{ fontSize: 36 }}
                >
                  person
                </span>
              </div>
            </div>

            <h1 className="mt-6 text-center text-2xl font-bold tracking-tight text-foreground">
              Entrar na sua conta
            </h1>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Acompanhe as doses e os residentes da sua instituição.
            </p>

            <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-semibold text-foreground mb-1.5"
                >
                  E-mail
                </label>
                <div
                  className={`relative flex items-center rounded-lg border bg-background transition ${
                    errors.email
                      ? "border-destructive ring-2 ring-destructive/20"
                      : "border-input focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                  }`}
                >
                  <span
                    className="material-symbols-outlined pl-3 text-muted-foreground"
                    style={{ fontSize: 20 }}
                  >
                    mail
                  </span>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@email.com"
                    required
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive">
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                      warning
                    </span>
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-semibold text-foreground">
                    Senha
                  </label>
                </div>
                <div
                  className={`relative flex items-center rounded-lg border bg-background transition ${
                    errors.password
                      ? "border-destructive ring-2 ring-destructive/20"
                      : "border-input focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                  }`}
                >
                  <span
                    className="material-symbols-outlined pl-3 text-muted-foreground"
                    style={{ fontSize: 20 }}
                  >
                    lock
                  </span>
                  <input
                    id="password"
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="px-3 text-muted-foreground hover:text-foreground"
                    aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                      {show ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive">
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                      warning
                    </span>
                    {errors.password}
                  </p>
                )}
              </div>

              {formError && (
                <p
                  role="alert"
                  className="flex items-center gap-1 text-sm font-medium text-destructive"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    warning
                  </span>
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-lg bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition disabled:opacity-70"
              >
                {loading ? (
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: 20 }}>
                    progress_activity
                  </span>
                ) : (
                  "Entrar"
                )}
              </button>
            </form>
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground/80">
            Acesso restrito à equipe autorizada. Esqueceu a senha? Peça a um administrador para
            redefini-la.
          </p>
        </div>
      </main>

      <footer className="border-t border-border/60 bg-card/30">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-6 py-8">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined icon-fill text-primary"
              style={{ fontSize: 22 }}
            >
              pill
            </span>
            <span className="text-base font-bold tracking-tight text-foreground">MediTrack</span>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} MediTrack. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
