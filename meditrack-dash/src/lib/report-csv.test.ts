import { describe, expect, it } from "vitest";
import { reportCsv } from "./report-csv";

describe("reportCsv", () => {
  it("quotes delimiters and neutralizes spreadsheet formulas", () => {
    const csv = reportCsv(
      [
        {
          id: "1",
          name: '=HYPERLINK("x")',
          initials: "X",
          room: "A;1",
          programmed: 4,
          confirmed: 3,
          skipped: 1,
          delayed: 0,
          rate: 75,
        },
      ],
      { period: "7 dias", resident: "Todos", drug: "Todos" },
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(
      "Finalizadas;No prazo;Não administradas;Com atraso;Adesão no horário (%)",
    );
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');
    expect(csv).toContain('"A;1";4;3;1;0;75');
  });
});
