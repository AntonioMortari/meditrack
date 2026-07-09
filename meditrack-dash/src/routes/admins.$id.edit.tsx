import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminForm, type AdminFormValues } from "@/components/AdminForm";

export const Route = createFileRoute("/admins/$id/edit")({
  head: () => ({
    meta: [
      { title: "Editar administrador — MediTrack" },
      { name: "description", content: "Atualize as informações de acesso do administrador." },
    ],
  }),
  component: EditAdminPage,
});



function EditAdminPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<AdminFormValues>({ name: "", email: "", role: "Admin", phone: "", sendInvite: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    import("@/lib/api").then(({ getAdmin }) => {
      getAdmin(id).then((data) => {
        setValues({
          name: data.profile?.name || "",
          email: data.email || "",
          role: data.role === "SUPER_ADMIN" ? "Super Admin" : "Admin",
          phone: "",
          sendInvite: false,
        });
      }).catch(err => setError(err.message || "Falha ao carregar"));
    });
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
    setError("");
    try {
      const { updateAdmin } = await import("@/lib/api");
      await updateAdmin(id, {
        role: values.role === "Super Admin" ? "SUPER_ADMIN" : "ADMIN",
        name: values.name,
        initials: initials,
        avatarCls: "bg-accent text-accent-foreground",
      });
      navigate({ to: "/admins" });
    } catch (err: any) {
      setError(err.message || "Failed to update admin");
      setLoading(false);
    }
  };

  return (
    <AdminShell title="Painel Administrativo" subtitle="Controle de acessos e permissões">
      {error && <p className="text-destructive mb-4">{error}</p>}
      <AdminForm
        mode="edit"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
      />
      {loading && <p className="mt-2 text-sm text-muted-foreground">Salvando...</p>}
    </AdminShell>
  );
}
