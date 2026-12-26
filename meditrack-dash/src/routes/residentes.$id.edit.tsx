import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { ResidentForm, emptyResident, type ResidentFormValues } from "@/components/ResidentForm";
import { RequireAction } from "@/components/RequireAction";
import { useResident, useResidentMutations } from "@/lib/queries";
import { initialsOf, mapApiToResidentForm, mapResidentFormToApi } from "@/lib/resident-mapper";

export const Route = createFileRoute("/residentes/$id/edit")({
  head: () => ({
    meta: [
      { title: "Editar residente — MediTrack" },
      { name: "description", content: "Atualize os dados de um residente da instituição." },
    ],
  }),
  component: EditResidentPage,
});

export function EditResidentPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<ResidentFormValues>(emptyResident);
  const { data: resident, isPending: fetching, isError, error, refetch } = useResident(id);
  const { update } = useResidentMutations();
  const [loadedId, setLoadedId] = useState<string | null>(null);

  // Load the server values once; keystrokes after that must not be overwritten by refetches.
  useEffect(() => {
    if (resident) {
      setValues(mapApiToResidentForm(resident));
      setLoadedId(resident.id);
    }
  }, [resident?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const initials = initialsOf(values.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await update.mutateAsync({ id, data: mapResidentFormToApi(values, initials) });
      toast.success("Residente atualizado com sucesso!");
      navigate({ to: "/residentes" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao atualizar residente");
    }
  };

  if (isError) {
    return (
      <AdminShell title="Residentes" subtitle="Edição de residente">
        <p role="alert" className="text-destructive">
          Não foi possível carregar o residente: {error.message}.{" "}
          <button type="button" className="underline font-semibold" onClick={() => refetch()}>
            Tentar novamente
          </button>
        </p>
      </AdminShell>
    );
  }

  if (fetching || !resident || loadedId !== id) {
    return (
      <AdminShell title="Residentes" subtitle="Edição de residente">
        <div
          role="status"
          aria-label="Carregando residente"
          className="flex items-center justify-center p-20"
        >
          <span
            className="material-symbols-outlined animate-spin text-primary"
            style={{ fontSize: 40 }}
          >
            progress_activity
          </span>
        </div>
      </AdminShell>
    );
  }

  return (
    <RequireAction action="resident:write">
      <AdminShell title="Residentes" subtitle="Edição de residente">
        <ResidentForm
          mode="edit"
          values={values}
          onChange={setValues}
          onSubmit={handleSubmit}
          initials={initials}
          loading={update.isPending}
          birthDateRequired={Boolean(resident?.birthDate)}
        />
      </AdminShell>
    </RequireAction>
  );
}
