import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "sonner";
import { AdminForm, type AdminFormValues } from "@/components/AdminForm";
import { useAdmin, useAdminMutations } from "@/lib/queries";
import { initialsOf } from "@/lib/resident-mapper";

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
  const [values, setValues] = useState<AdminFormValues>({
    name: "",
    email: "",
    role: "Admin",
    password: "",
  });
  const { data: admin, error: loadError } = useAdmin(id);
  const { update } = useAdminMutations();
  const [error, setError] = useState("");

  // Load the server values once; later refetches must not overwrite what the user is typing.
  useEffect(() => {
    if (admin) {
      setValues({
        name: admin.profile?.name || "",
        email: admin.email || "",
        role: admin.role === "SUPER_ADMIN" ? "Super Admin" : "Admin",
        password: "",
      });
    }
  }, [admin?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const initials = initialsOf(values.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await update.mutateAsync({
        id,
        data: {
          role: values.role === "Super Admin" ? "SUPER_ADMIN" : "ADMIN",
          name: values.name,
          initials,
          avatarCls: "bg-accent text-accent-foreground",
          ...(values.password ? { password: values.password } : {}),
        },
      });
      toast.success("Administrador atualizado com sucesso!");
      navigate({ to: "/admins" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar administrador");
    }
  };

  return (
    <AdminShell title="Painel Administrativo" subtitle="Controle de acessos e permissões">
      {(error || loadError) && (
        <p className="text-destructive mb-4">{error || loadError?.message}</p>
      )}
      <AdminForm
        mode="edit"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        initials={initials}
      />
      {update.isPending && <p className="mt-2 text-sm text-muted-foreground">Salvando...</p>}
    </AdminShell>
  );
}
