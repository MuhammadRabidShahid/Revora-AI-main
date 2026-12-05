import type { Company } from "./engine";

export const CSV_TEMPLATE = "Company,Domain,Industry,Country,Employees,Contact,Role,Email,Signals,About\r\nNorthwind Labs,northwindlabs.example,SaaS,United States,42,Alex,Founder,alex@northwindlabs.example,Hiring sales staff,Illustrative sample only\r\n";

// RFC 4180-style quoted fields, escaped quotes and embedded newlines.
export function parseRows(input: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  const src = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"') {
      if (quoted && src[i + 1] === '"') { field += '"'; i++; }
      else if (quoted || field === "") quoted = !quoted;
      else throw new Error("Unexpected quote in CSV.");
    } else if (!quoted && ch === ",") { row.push(field); field = ""; }
    else if (!quoted && (ch === "\n" || ch === "\r")) {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); if (row.some(x => x.trim())) rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (quoted) throw new Error("Unclosed quoted CSV field.");
  row.push(field); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
export function importCompanies(input: string): { companies: Company[]; errors: string[] } {
  if (input.length > 1000000) throw new Error("CSV must be under 1 MB.");
  const [header, ...rows] = parseRows(input);
  if (!header) throw new Error("CSV is empty.");
  const keys = header.map(x => x.trim().toLowerCase());
  const required = ["company","domain","industry","country","employees","contact","role","email"];
  if (required.some(x => !keys.includes(x))) throw new Error("Required columns: " + required.join(", "));
  if (rows.length > 500) throw new Error("Import at most 500 rows at a time.");
  const companies: Company[] = [], errors: string[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const get = (key: string) => (row[keys.indexOf(key)] || "").trim();
    const name = get("company"), domain = get("domain").toLowerCase(), email = get("email").toLowerCase(), employees = Number(get("employees"));
    const id = "import:" + email;
    if (row.length !== header.length || required.some(k => !get(k)) || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain) || !/^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) || !Number.isSafeInteger(employees) || employees < 1 || seen.has(id)) { errors.push("Row " + (i+2) + ": missing, invalid or duplicate data."); return; }
    seen.add(id);
    companies.push({ id, name, domain, email, employees, industry: get("industry"), country: get("country"), contactName: get("contact"), contactRole: get("role"), signals: get("signals").split(";").map(x => x.trim()).filter(Boolean), about: get("about"), source: domain.endsWith(".example") && email.endsWith(".example") ? "sample" : "imported" });
  });
  return {companies, errors};
}
export function toCsv(rows: (string | number)[][]): string {
  return rows.map(row => row.map(value => {
    let s = String(value);
    if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");
}
export function downloadText(name: string, content: string, type = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
