import type { ResidentFormValues } from "@/components/ResidentForm";
import type { Resident, ResidentInput } from "./types";

const nullIfBlank = (v: string) => v.trim() || null;

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Form → API body. Every form field is persisted; age is derived server-side from `birthDate`. */
export function mapResidentFormToApi(values: ResidentFormValues, initials: string): ResidentInput {
  return {
    name: values.name.trim(),
    initials: initials || "?",
    room: values.room.trim(),
    condition: nullIfBlank(values.condition),
    birthDate: values.birthDate || null,
    gender: values.gender,
    allergies: nullIfBlank(values.allergies),
    caregiver: nullIfBlank(values.caregiver),
    emergencyContact: nullIfBlank(values.emergencyContact),
    emergencyPhone: nullIfBlank(values.emergencyPhone),
    notes: nullIfBlank(values.notes),
    status: values.status,
    avatarCls: "bg-gradient-to-br from-primary to-info text-primary-foreground",
  };
}

/** API → form. Missing optional values become empty strings; nothing is invented. */
export function mapApiToResidentForm(r: Resident): ResidentFormValues {
  return {
    name: r.name ?? "",
    birthDate: r.birthDate ? r.birthDate.slice(0, 10) : "",
    gender: r.gender ?? "Feminino",
    room: r.room ?? "",
    condition: r.condition ?? "",
    allergies: r.allergies ?? "",
    caregiver: r.caregiver ?? "",
    emergencyContact: r.emergencyContact ?? "",
    emergencyPhone: r.emergencyPhone ?? "",
    status: r.status ?? "Em dia",
    notes: r.notes ?? "",
  };
}
