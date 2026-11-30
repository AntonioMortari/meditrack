import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SKIP_REASONS } from "@/lib/doses";

/** Asks why a dose was not given. A reason is mandatory: it is the audit trail for a missed dose. */
export function SkipDoseDialog({
  open,
  title,
  busy = false,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (reason: string, note?: string) => void;
}) {
  const [choice, setChoice] = useState<string>("");
  const [other, setOther] = useState("");
  const [note, setNote] = useState("");

  const reason = choice === "Outro" ? other.trim() : choice;
  const valid = reason.length >= 3;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md gap-4 sm:rounded-2xl">
        <div>
          <DialogTitle className="text-lg font-bold text-foreground">
            Dose não administrada
          </DialogTitle>
          <DialogDescription className="mt-1">{title}</DialogDescription>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) onSubmit(reason, note.trim() || undefined);
          }}
        >
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Motivo
            </legend>
            <div className="flex flex-wrap gap-2">
              {[...SKIP_REASONS, "Outro"].map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={choice === r}
                  onClick={() => setChoice(r)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                    choice === r
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </fieldset>

          {choice === "Outro" && (
            <input
              autoFocus
              value={other}
              onChange={(e) => setOther(e.target.value)}
              placeholder="Descreva o motivo"
              aria-label="Descreva o motivo"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          )}

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Observação (opcional)"
            aria-label="Observação"
            rows={2}
            className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!valid || busy}
              className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 transition disabled:opacity-50"
            >
              Registrar
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
