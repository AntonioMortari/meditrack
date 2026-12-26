import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getInstitution, saveInstitution } from "@/lib/api";
import { useMe } from "@/lib/queries";

const input =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-70";
export function InstitutionSettings() {
  const qc = useQueryClient();
  const { can } = useMe();
  const query = useQuery({ queryKey: ["institution"], queryFn: getInstitution });
  const mutation = useMutation({
    mutationFn: saveInstitution,
    onSuccess: (data) => qc.setQueryData(["institution"], data),
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (query.data) {
      setName(query.data.name);
      setEmail(query.data.email ?? "");
      setPhone(query.data.phone ?? "");
      setAddress(query.data.address ?? "");
    }
  }, [query.data]);
  if (query.isPending) return <p>Carregando dados da instituição…</p>;
  if (query.isError)
    return (
      <p role="alert">
        Não foi possível carregar os dados.{" "}
        <button type="button" onClick={() => query.refetch()} className="underline">
          Tentar novamente
        </button>
      </p>
    );
  const writable = can("institution:write");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError("Informe o nome da instituição.");
      return;
    }
    try {
      await mutation.mutateAsync({
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      });
      setError("");
      toast.success("Dados da instituição salvos");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  };
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <h2 className="text-base font-bold">Dados da instituição</h2>
      <p className="mt-1 text-sm text-muted-foreground">Informações de contato da instituição.</p>
      <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold">
          Nome{" "}
          <input
            className={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            disabled={!writable || mutation.isPending}
          />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          E-mail{" "}
          <input
            className={input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            disabled={!writable || mutation.isPending}
          />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          Telefone{" "}
          <input
            className={input}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={40}
            disabled={!writable || mutation.isPending}
          />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          Endereço{" "}
          <input
            className={input}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={240}
            disabled={!writable || mutation.isPending}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive md:col-span-2">
            {error}
          </p>
        )}
        {writable ? (
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            >
              {mutation.isPending ? "Salvando…" : "Salvar dados"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground md:col-span-2">
            Somente administradores podem alterar esses dados.
          </p>
        )}
      </form>
    </section>
  );
}
