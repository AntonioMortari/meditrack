import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { AdminForm, type AdminFormValues } from "@/components/AdminForm";
import { useAdminMutations } from "@/lib/queries";
import { initialsOf } from "@/lib/resident-mapper";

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
    password: "",
  });

  const initials = initialsOf(values.name);
  const { create } = useAdminMutations();
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await create.mutateAsync({
        email: values.email,
        password: values.password,
        role: values.role === "Super Admin" ? "SUPER_ADMIN" : "ADMIN",
        name: values.name,
        initials,
        avatarCls: "bg-primary-soft text-primary",
      });
      toast.success("Administrador cadastrado com sucesso!");
      navigate({ to: "/admins" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao cadastrar administrador";
      setError(message);
      toast.error(message);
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
      {create.isPending && <p className="mt-2 text-sm text-muted-foreground">Salvando...</p>}
    </AdminShell>
  );
}
