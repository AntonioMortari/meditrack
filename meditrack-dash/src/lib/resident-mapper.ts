import type { ResidentFormValues } from "@/components/ResidentForm";

function ageFromBirthDate(birthDate: string): number {
  if (!birthDate) return 0;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return Math.max(0, age);
}

// Form has more fields than the API model; only persisted fields are sent.
export function mapResidentFormToApi(values: ResidentFormValues, initials: string) {
  return {
    name: values.name.trim(),
    initials: initials || "?",
    condition: values.condition.trim() || null,
    room: values.room.trim(),
    age: ageFromBirthDate(values.birthDate),
    status: values.status,
    avatarCls: "bg-gradient-to-br from-primary to-info text-primary-foreground",
  };
}

type ApiResident = {
  name: string;
  condition?: string | null;
  room: string;
  age: number;
  status: string;
};

export function mapApiToResidentForm(r: ApiResident): ResidentFormValues {
  const birthYear = new Date().getFullYear() - (r.age || 0);
  return {
    name: r.name ?? "",
    birthDate: r.age ? `${birthYear}-01-01` : "",
    gender: "Feminino",
    room: r.room ?? "",
    condition: r.condition ?? "",
    allergies: "",
    caregiver: "",
    emergencyContact: "",
    emergencyPhone: "",
    status: (r.status as ResidentFormValues["status"]) ?? "Em dia",
    notes: "",
  };
}
