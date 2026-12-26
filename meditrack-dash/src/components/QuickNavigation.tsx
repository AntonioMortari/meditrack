import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type QuickNavItem = {
  label: string;
  to:
    | "/dashboard"
    | "/plantao"
    | "/admins"
    | "/residentes"
    | "/medicamentos"
    | "/equipe"
    | "/auditoria"
    | "/configuracoes"
    | "/relatorios";
  icon: string;
};

export function QuickNavigation({ items }: { items: QuickNavItem[] }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir navegação rápida"
        className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 18 }}>
          search
        </span>
        <span className="hidden sm:inline">Ir para</span>
        <kbd className="hidden rounded border border-border px-1 text-xs md:inline">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0" hideClose>
          <DialogTitle className="sr-only">Navegação rápida</DialogTitle>
          <DialogDescription className="sr-only">
            Busque e abra uma área do MediTrack.
          </DialogDescription>
          <Command>
            <CommandInput placeholder="Buscar área…" aria-label="Buscar área" />
            <CommandList>
              <CommandEmpty>Nenhuma área encontrada.</CommandEmpty>
              <CommandGroup heading="Áreas">
                {items.map((item) => (
                  <CommandItem
                    key={item.to}
                    value={item.label}
                    onSelect={() => {
                      setOpen(false);
                      void navigate({ to: item.to });
                    }}
                    className="gap-3 px-3 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined"
                      style={{ fontSize: 20 }}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
