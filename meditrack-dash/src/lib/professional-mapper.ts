import type { ProfessionalFormValues } from "@/components/ProfessionalForm";
import type { Professional, ProfessionalInput } from "./types";

const nullIfBlank = (v: string) => v.trim() || null;

/** Form → API body. Blank optional fields are sent as null (the API rejects "" for e-mail). */
export function mapProfessionalFormToApi(
  values: ProfessionalFormValues,
  initials: string,
): ProfessionalInput {
  return {
    name: values.name.trim(),
    role: values.role,
    initials,
    registry: nullIfBlank(values.registry),
    email: nullIfBlank(values.email),
    phone: nullIfBlank(values.phone),
    bio: nullIfBlank(values.bio),
    active: values.active,
  };
}

export function mapApiToProfessionalForm(p: Professional): ProfessionalFormValues {
  return {
    name: p.name,
    role: p.role,
    registry: p.registry ?? "",
    email: p.email ?? "",
    phone: p.phone ?? "",
    bio: p.bio ?? "",
    active: p.active,
  };
}
