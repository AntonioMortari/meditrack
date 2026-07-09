import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ProfessionalForm, emptyProfessional, type ProfessionalFormValues } from "@/components/ProfessionalForm";
import { getProfessional, updateProfessional, deleteProfessional } from "@/lib/api";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/equipe/$id/edit")({
  head: () => ({
    meta: [
      { title: "Editar profissional — MediTrack" },
      { name: "description", content: "Atualize os dados de um profissional da equipe." },
    ],
  }),
  component: EditProfessionalPage,
});



function EditProfessionalPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<ProfessionalFormValues>(emptyProfessional);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const fetchProf = async () => {
      try {
        const data = await getProfessional(id);
        setValues(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProf();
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
    try {
      await updateProfessional(id, {
        ...values,
        initials,
      });
      navigate({ to: "/equipe" });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteProfessional(id);
      setConfirmOpen(false);
      navigate({ to: "/equipe" });
    } catch (err) {
      console.error(err);
    }
  };


  return (
    <AdminShell title="Editar profissional" subtitle={values.name || "Edição de profissional"}>
      <ProfessionalForm
        mode="edit"
        values={values}
        onChange={setValues}
        onSubmit={handleSubmit}
        onDelete={() => setConfirmOpen(true)}
        initials={initials}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full bg-destructive-soft text-destructive flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                  warning
                </span>
              </div>
              <div className="flex-1">
                <AlertDialogTitle>Remover profissional?</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  Tem certeza que deseja remover <span className="font-semibold text-foreground">{values.name || "este profissional"}</span> da equipe?
                  Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>delete</span>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>

        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
