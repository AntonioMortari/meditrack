import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  ProfessionalForm,
  emptyProfessional,
  type ProfessionalFormValues,
} from "@/components/ProfessionalForm";
import { toast } from "sonner";
import { RequireAction } from "@/components/RequireAction";
import { mapApiToProfessionalForm, mapProfessionalFormToApi } from "@/lib/professional-mapper";
import { initialsOf } from "@/lib/resident-mapper";
import { useProfessional, useProfessionalMutations } from "@/lib/queries";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/equipe/$id/edit")({
  head: () => ({
    meta: [
      { title: "Editar profissional — MediTrack" },
      { name: "description", content: "Atualize os dados de um profissional da equipe." },
    ],
  }),
  component: EditProfessionalPage,
});

export function EditProfessionalPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<ProfessionalFormValues>(emptyProfessional);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { data: professional, isPending, isError, error, refetch } = useProfessional(id);
  const { update, remove } = useProfessionalMutations();
  const [loadedId, setLoadedId] = useState<string | null>(null);

  // Load the server values once; later refetches must not overwrite what the user is typing.
  useEffect(() => {
    if (professional) {
      setValues(mapApiToProfessionalForm(professional));
      setLoadedId(professional.id);
    }
  }, [professional?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const initials = initialsOf(values.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await update.mutateAsync({ id, data: mapProfessionalFormToApi(values, initials) });
      toast.success("Profissional atualizado com sucesso!");
      navigate({ to: "/equipe" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao atualizar profissional");
    }
  };

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(id);
      setConfirmOpen(false);
      toast.success("Profissional removido da equipe");
      navigate({ to: "/equipe" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover profissional");
    }
  };

  if (isError) {
    return (
      <AdminShell title="Editar profissional">
        <p role="alert" className="text-destructive">
          Não foi possível carregar o profissional: {error.message}.{" "}
          <button type="button" className="underline font-semibold" onClick={() => refetch()}>
            Tentar novamente
          </button>
        </p>
      </AdminShell>
    );
  }

  if (isPending || !professional || loadedId !== id) {
    return (
      <AdminShell title="Editar profissional">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando profissional…
        </p>
      </AdminShell>
    );
  }

  return (
    <RequireAction action="professional:write">
      <AdminShell title="Editar profissional" subtitle={values.name || "Edição de profissional"}>
        <ProfessionalForm
          mode="edit"
          values={values}
          onChange={setValues}
          onSubmit={handleSubmit}
          onDelete={() => setConfirmOpen(true)}
          initials={initials}
          emailRequired={!professional || Boolean(professional.email)}
        />

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 shrink-0 rounded-full bg-destructive-soft text-destructive flex items-center justify-center">
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                    warning
                  </span>
                </div>
                <div className="flex-1">
                  <AlertDialogTitle>Remover profissional?</AlertDialogTitle>
                  <AlertDialogDescription className="mt-1">
                    Tem certeza que deseja remover{" "}
                    <span className="font-semibold text-foreground">
                      {values.name || "este profissional"}
                    </span>{" "}
                    da equipe? Esta ação não pode ser desfeita.
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>
                  delete
                </span>
                Remover
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </AdminShell>
    </RequireAction>
  );
}
