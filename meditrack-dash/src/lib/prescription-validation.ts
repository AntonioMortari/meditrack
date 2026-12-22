/** Checks the schedule the form can actually submit; the API remains authoritative. */
export function validatePrescriptionSchedule(
  frequency: string,
  times: string[],
  start: string,
  end: string,
): string | null {
  if (!start) return "Informe a data de início.";
  if (end && end < start) return "A data de fim não pode ser anterior ao início.";
  if (frequency !== "Se necessário" && times.length === 0)
    return "Adicione pelo menos um horário para gerar as doses.";
  const expected: Record<string, number> = {
    "1x ao dia": 1,
    "2x ao dia": 2,
    "3x ao dia": 3,
    "1x por semana": 1,
  };
  if (expected[frequency] !== undefined && times.length !== expected[frequency])
    return `Para ${frequency}, informe ${expected[frequency]} ${expected[frequency] === 1 ? "horário" : "horários"}.`;
  return null;
}
