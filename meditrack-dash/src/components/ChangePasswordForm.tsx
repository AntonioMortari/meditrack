import { useState } from "react";
import { toast } from "sonner";
import { useChangePassword } from "@/lib/queries";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validatePassword } from "@/lib/password";

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition";

export function ChangePasswordForm({ forced = false }: { forced?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const change = useChangePassword();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem =
      validatePassword(next) ??
      (next !== confirm ? "A confirmação não é igual à nova senha." : null) ??
      (next === current ? "A nova senha deve ser diferente da atual." : null);
    setError(problem ?? "");
    if (problem) return;

    try {
      await change.mutateAsync({ current, next });
      toast.success("Senha alterada com sucesso");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível alterar a senha.");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Alterar senha">
      <label className="block">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          {forced ? "Senha temporária" : "Senha atual"}
        </span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Nova senha
        </span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={inputClass}
        />
        <span className="mt-1 block text-xs text-muted-foreground">
          Mínimo de {MIN_PASSWORD_LENGTH} caracteres.
        </span>
      </label>
      <label className="block">
        <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
          Confirmar nova senha
        </span>
        <input
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={change.isPending}
        className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition disabled:opacity-60"
      >
        Alterar senha
      </button>
    </form>
  );
}
