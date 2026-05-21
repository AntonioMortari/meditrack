import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { ResidentForm, emptyResident, type ResidentFormValues } from "@/components/ResidentForm";
import { getResident, updateResident } from "@/lib/api";
import { mapApiToResidentForm, mapResidentFormToApi } from "@/lib/resident-mapper";

export const Route = createFileRoute("/residentes/$id/edit")({
  head: () => ({
    meta: [
      { title: "Editar residente — MediTrack" },
      { name: "description", content: "Atualize os dados de um residente da instituição." },
    ],
  }),
  component: EditResidentPage,
});

function EditResidentPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<ResidentFormValues>(emptyResident);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    getResident(id)
      .then((r) => setValues(mapApiToResidentForm(r)))
      .catch((err) => toast.error(err.message || "Falha ao carregar residente"))
      .finally(() => setFetching(false));
  }, [id]);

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
      await updateResident(id, mapResidentFormToApi(values, initials));
      toast.success("Residente atualizado com sucesso!");
      navigate({ to: "/residentes" });
    } catch (err: any) {
      toast.error(err.message || "Falha ao atualizar residente");
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <AdminShell title="Residentes" subtitle="Edição de residente">
        <div className="flex items-center justify-center p-20">
          <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: 40 }}>
            progress_activity
          </span>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell title="Residentes" subtitle="Edição de residente">
      <ResidentForm
        mode="edit"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
        loading={loading}
      />
    </AdminShell>
  );
}
