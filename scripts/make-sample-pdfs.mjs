// Renders the synthetic patient records in data/patients/*.txt as simple
// clinical-letter PDFs in public/samples/, ready to drag into the app.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const SRC = new URL("../data/patients/", import.meta.url);
const OUT = new URL("../public/samples/", import.meta.url);

for (const name of (await readdir(SRC)).filter((f) => f.endsWith(".txt"))) {
  const text = await readFile(new URL(name, SRC), "utf8");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = 10;
  const margin = 56;
  const width = 595 - margin * 2;
  let page = doc.addPage([595, 842]);
  let y = 842 - margin;

  const newPage = () => { page = doc.addPage([595, 842]); y = 842 - margin; };
  const wrap = (line, f) => {
    const indent = line.match(/^\s*/)[0];
    const words = line.trim().split(/\s+/);
    const out = [];
    let cur = indent;
    for (const w of words) {
      const next = cur.trim() ? `${cur} ${w}` : `${indent}${w}`;
      if (f.widthOfTextAtSize(next, size) > width) { out.push(cur); cur = `${indent}  ${w}`; }
      else cur = next;
    }
    out.push(cur);
    return out;
  };

  for (const raw of text.split("\n")) {
    const isBanner = raw.startsWith("SYNTHETIC");
    const isHeading = !isBanner && raw.trim() && raw === raw.toUpperCase() && /[A-Z]/.test(raw) && raw.length < 60;
    const f = isHeading || isBanner ? bold : font;
    if (!raw.trim()) { y -= size * 0.8; continue; }
    if (isHeading) y -= 4;
    for (const line of wrap(raw, f)) {
      if (y < margin) newPage();
      page.drawText(line, { x: margin, y, size: isBanner ? 8.5 : size, font: f, color: isBanner ? rgb(0.75, 0.1, 0.1) : rgb(0.1, 0.1, 0.12) });
      y -= size * 1.45;
    }
  }
  const pdfName = name.replace(/\.txt$/, ".pdf");
  await writeFile(new URL(pdfName, OUT), await doc.save());
  console.log(`Wrote public/samples/${pdfName}`);
}
