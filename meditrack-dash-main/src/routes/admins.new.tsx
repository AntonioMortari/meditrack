import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { AdminForm, type AdminFormValues } from "@/components/AdminForm";

export const Route = createFileRoute("/admins/new")({
  head: () => ({
    meta: [
      { title: "Novo administrador — MediTrack" },
      { name: "description", content: "Cadastre um novo administrador no painel da instituição." },
    ],
  }),
  component: NewAdminPage,
});

function NewAdminPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<AdminFormValues>({
    name: "",
    email: "",
    role: "Admin",
    phone: "",
    sendInvite: true,
  });

  const initials = values.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { createAdmin } = await import("@/lib/api");
      await createAdmin({
        email: values.email,
        password: "changeme123", // A default password
        role: values.role === "Super Admin" ? "SUPER_ADMIN" : "ADMIN",
        name: values.name,
        initials: initials,
        avatarCls: "bg-primary-soft text-primary",
      });
      toast.success("Administrador cadastrado com sucesso!");
      navigate({ to: "/admins" });
    } catch (err: any) {
      setError(err.message || "Failed to create admin");
      toast.error(err.message || "Falha ao cadastrar administrador");
      setLoading(false);
    }
  };

  return (
    <AdminShell title="Painel Administrativo" subtitle="Controle de acessos e permissões">
      {error && <p className="text-destructive mb-4">{error}</p>}
      <AdminForm
        mode="create"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
      />
      {loading && <p className="mt-2 text-sm text-muted-foreground">Salvando...</p>}
    </AdminShell>
  );
}
