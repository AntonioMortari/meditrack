import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "sonner";
import { ProfessionalForm, emptyProfessional, type ProfessionalFormValues } from "@/components/ProfessionalForm";
import { createProfessional } from "@/lib/api";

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
  const [loading, setLoading] = useState(false);

  const initials = values.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createProfessional({
        ...values,
        initials,
      });
      toast.success("Profissional cadastrado com sucesso!");
      navigate({ to: "/equipe" });
    } catch (err: any) {
      toast.error(err.message || "Falha ao cadastrar profissional");
      setLoading(false);
    }
  };


  return (
    <AdminShell title="Novo profissional" subtitle="Cadastre um membro da equipe">
      <ProfessionalForm
        mode="create"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
      />
    </AdminShell>
  );
}
