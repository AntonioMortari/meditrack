import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { ResidentForm, emptyResident, type ResidentFormValues } from "@/components/ResidentForm";
import { createResident } from "@/lib/api";
import { mapResidentFormToApi } from "@/lib/resident-mapper";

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
      await createResident(mapResidentFormToApi(values, initials));
      toast.success("Residente cadastrado com sucesso!");
      navigate({ to: "/residentes" });
    } catch (err: any) {
      toast.error(err.message || "Falha ao cadastrar residente");
      setLoading(false);
    }
  };

  return (
    <AdminShell title="Residentes" subtitle="Cadastro de novo residente">
      <ResidentForm
        mode="create"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
        loading={loading}
      />
    </AdminShell>
  );
}
