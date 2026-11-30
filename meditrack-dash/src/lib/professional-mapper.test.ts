import { describe, expect, it } from "vitest";
import { mapApiToProfessionalForm, mapProfessionalFormToApi } from "./professional-mapper";

describe("professional mapper", () => {
  it("sends blank e-mail and phone as null (the API rejects an empty e-mail)", () => {
    const body = mapProfessionalFormToApi(
      {
        name: " Ana ",
        role: "Enfermeira",
        registry: "",
        email: "",
        phone: " ",
        bio: "",
        active: true,
      },
      "A",
    );
    expect(body).toMatchObject({
      name: "Ana",
      email: null,
      phone: null,
      registry: null,
      initials: "A",
    });
  });

  it("loads only form fields from the API record", () => {
    const form = mapApiToProfessionalForm({
      id: "p1",
      name: "Ana",
      role: "Enfermeira",
      initials: "A",
      registry: null,
      email: "a@b.com",
      phone: null,
      bio: null,
      active: false,
    });
    expect(form).toEqual({
      name: "Ana",
      role: "Enfermeira",
      registry: "",
      email: "a@b.com",
      phone: "",
      bio: "",
      active: false,
    });
  });
});
