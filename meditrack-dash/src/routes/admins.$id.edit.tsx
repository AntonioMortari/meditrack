import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "sonner";
import { AdminForm, type AdminFormValues } from "@/components/AdminForm";
import { RequireAction } from "@/components/RequireAction";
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

export function EditAdminPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<AdminFormValues>({
    name: "",
    email: "",
    role: "Admin",
    password: "",
  });
  const { data: admin, error: loadError, isPending, isError, refetch } = useAdmin(id);
  const { update } = useAdminMutations();
  const [error, setError] = useState("");
  const [loadedId, setLoadedId] = useState<string | null>(null);

  // Load the server values once; later refetches must not overwrite what the user is typing.
  useEffect(() => {
    if (admin) {
      setValues({
        name: admin.profile?.name || "",
        email: admin.email || "",
        role: admin.role === "SUPER_ADMIN" ? "Super Admin" : "Admin",
        password: "",
      });
      setLoadedId(admin.id);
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
    <RequireAction action="admin:manage">
      <AdminShell title="Painel Administrativo" subtitle="Controle de acessos e permissões">
        {isError ? (
          <div role="alert" className="text-destructive">
            Não foi possível carregar o administrador: {loadError.message}.{" "}
            <button type="button" onClick={() => refetch()} className="underline font-semibold">
              Tentar novamente
            </button>
          </div>
        ) : isPending || !admin || loadedId !== id ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando administrador…
          </p>
        ) : admin.role === "USER" ? (
          <p role="alert" className="text-destructive">
            Esta conta não é de administrador e não pode ser editada nesta tela.
          </p>
        ) : (
          <>
            {error && (
              <p role="alert" className="text-destructive mb-4">
                {error}
              </p>
            )}
            <AdminForm
              mode="edit"
              values={values}
              onChange={setValues}
              onSubmit={handleSubmit}
              initials={initials}
            />
            {update.isPending && <p className="mt-2 text-sm text-muted-foreground">Salvando...</p>}
          </>
        )}
      </AdminShell>
    </RequireAction>
  );
}
