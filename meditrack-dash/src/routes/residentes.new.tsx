import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { ResidentForm, emptyResident, type ResidentFormValues } from "@/components/ResidentForm";
import { RequireAction } from "@/components/RequireAction";
import { useResidentMutations } from "@/lib/queries";
import { initialsOf, mapResidentFormToApi } from "@/lib/resident-mapper";

export const Route = createFileRoute("/residentes/new")({
  head: () => ({
    meta: [
      { title: "Novo residente — MediTrack" },
      { name: "description", content: "Cadastre um novo residente na instituição." },
    ],
  }),
  component: NewResidentPage,
});

function NewResidentPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<ResidentFormValues>(emptyResident);
  const { create } = useResidentMutations();
  const initials = initialsOf(values.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await create.mutateAsync(mapResidentFormToApi(values, initials));
      toast.success("Residente cadastrado com sucesso!");
      navigate({ to: "/residentes" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao cadastrar residente");
    }
  };

  return (
    <RequireAction action="resident:write">
      <AdminShell title="Residentes" subtitle="Cadastro de novo residente">
        <ResidentForm
          mode="create"
          values={values}
          onChange={setValues}
          onSubmit={handleSubmit}
          initials={initials}
          loading={create.isPending}
        />
      </AdminShell>
    </RequireAction>
  );
}
