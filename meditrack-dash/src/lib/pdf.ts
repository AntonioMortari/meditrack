import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

type ExportOptions = {
  title: string;
  subtitle?: string;
  filename: string;
  head: string[];
  body: (string | number)[][];
  meta?: { label: string; value: string }[];
};

export function exportTablePdf({ title, subtitle, filename, head, body, meta }: ExportOptions) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const marginX = 40;
  let y = 48;

  doc.setFontSize(18);
  doc.setTextColor(20, 20, 20);
  doc.text("MediTrack", marginX, y);

  doc.setFontSize(13);
  doc.setTextColor(60, 60, 60);
  y += 22;
  doc.text(title, marginX, y);

  if (subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    y += 16;
    doc.text(subtitle, marginX, y);
  }

  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  y += 16;
  doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, marginX, y);

  if (meta && meta.length) {
    y += 14;
    doc.text(meta.map((m) => `${m.label}: ${m.value}`).join("    |    "), marginX, y);
  }

  autoTable(doc, {
    startY: y + 14,
    head: [head],
    body: body.map((row) => row.map((c) => String(c))),
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { left: marginX, right: marginX },
  });

  doc.save(filename);
}
