import { describe, expect, it } from "vitest";
import type { ResidentFormValues } from "@/components/ResidentForm";
import { initialsOf, mapApiToResidentForm, mapResidentFormToApi } from "./resident-mapper";
import type { Resident } from "./types";

const form: ResidentFormValues = {
  name: "  Maria Aparecida Silva ",
  birthDate: "1946-03-12",
  gender: "Masculino",
  room: " 12 ",
  condition: "Hipertensão",
  allergies: "Dipirona",
  caregiver: "Ala A",
  emergencyContact: "Filho",
  emergencyPhone: "(11) 99999-0000",
  status: "Programado",
  notes: "Dieta sem sal",
};

describe("initialsOf", () => {
  it("uses the first two words", () => {
    expect(initialsOf("maria aparecida silva")).toBe("MA");
    expect(initialsOf("  ")).toBe("");
  });
});

describe("resident mapper", () => {
  it("sends every form field to the API (nothing is dropped)", () => {
    const body = mapResidentFormToApi(form, "MA");
    expect(body).toMatchObject({
      name: "Maria Aparecida Silva",
      room: "12",
      birthDate: "1946-03-12",
      gender: "Masculino",
      allergies: "Dipirona",
      caregiver: "Ala A",
      emergencyContact: "Filho",
      emergencyPhone: "(11) 99999-0000",
      notes: "Dieta sem sal",
      status: "Programado",
    });
  });

  it("sends blank optional fields as null so they can be cleared", () => {
    const body = mapResidentFormToApi({ ...form, allergies: "  ", birthDate: "" }, "MA");
    expect(body.allergies).toBeNull();
    expect(body.birthDate).toBeNull();
  });

  it("round-trips through the API shape without altering gender or birth date", () => {
    const apiResident: Resident = {
      id: "r1",
      name: "Maria Aparecida Silva",
      initials: "MA",
      condition: "Hipertensão",
      room: "12",
      age: 80,
      birthDate: "1946-03-12T00:00:00.000Z",
      gender: "Masculino",
      allergies: "Dipirona",
      caregiver: "Ala A",
      emergencyContact: "Filho",
      emergencyPhone: "(11) 99999-0000",
      notes: "Dieta sem sal",
      status: "Programado",
      avatarCls: null,
    };
    const back = mapApiToResidentForm(apiResident);
    expect(back.birthDate).toBe("1946-03-12");
    expect(back.gender).toBe("Masculino");
    expect(back.allergies).toBe("Dipirona");
  });

  it("does not invent a birth date or gender for legacy residents", () => {
    const legacy = {
      id: "r2",
      name: "José",
      initials: "J",
      condition: null,
      room: "3",
      age: 75,
      birthDate: null,
      gender: null,
      allergies: null,
      caregiver: null,
      emergencyContact: null,
      emergencyPhone: null,
      notes: null,
      status: "Em dia",
      avatarCls: null,
    } as Resident;
    const form = mapApiToResidentForm(legacy);
    expect(form.birthDate).toBe("");
    expect(form.gender).toBe("");
    expect(mapResidentFormToApi(form, "J").gender).toBeNull();
    expect(form.allergies).toBe("");
  });
});
