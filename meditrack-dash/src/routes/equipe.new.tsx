import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "sonner";
import {
  ProfessionalForm,
  emptyProfessional,
  type ProfessionalFormValues,
} from "@/components/ProfessionalForm";
import { RequireAction } from "@/components/RequireAction";
import { mapProfessionalFormToApi } from "@/lib/professional-mapper";
import { useProfessionalMutations } from "@/lib/queries";
import { initialsOf } from "@/lib/resident-mapper";

export const Route = createFileRoute("/equipe/new")({
  head: () => ({
    meta: [
      { title: "Novo profissional — MediTrack" },
      { name: "description", content: "Cadastre um novo profissional na equipe." },
    ],
  }),
  component: NewProfessionalPage,
});

function NewProfessionalPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<ProfessionalFormValues>(emptyProfessional);
  const { create } = useProfessionalMutations();
  const initials = initialsOf(values.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await create.mutateAsync(mapProfessionalFormToApi(values, initials));
      toast.success("Profissional cadastrado com sucesso!");
      navigate({ to: "/equipe" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao cadastrar profissional");
    }
  };

  return (
    <RequireAction action="professional:write">
      <AdminShell title="Novo profissional" subtitle="Cadastre um membro da equipe">
        <ProfessionalForm
          mode="create"
          values={values}
          onChange={setValues}
          onSubmit={handleSubmit}
          initials={initials}
        />
      </AdminShell>
    </RequireAction>
  );
}
