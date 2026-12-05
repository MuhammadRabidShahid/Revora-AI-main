import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../src/demo/engine.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const engine = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const icp = { industry: "SaaS", country: "United States", minSize: 1, maxSize: 1000, signals: [], offer: "help teams", senderName: "Demo" };
test("sample leads are deterministic and unique", () => {
 const leads = engine.findCompanies(icp, 12);
 assert.equal(leads.length, 12);
 assert.equal(new Set(leads.map(c => c.id)).size, 12);
 assert.deepEqual(leads, engine.findCompanies(icp, 12));
 assert.ok(leads.every(c => c.domain.endsWith(".example")));
});
test("perfect fit can reach 100 without optional signals", () => {
 const c = {...engine.findCompanies(icp, 1)[0], industry: icp.industry, country: icp.country, employees: 50};
 assert.equal(engine.scoreCompany(c, icp).score, 100);
});
test("suppression ignores casing and surrounding whitespace", () => {
 assert.equal(engine.isSuppressed("a@sample.example", [" SAMPLE.EXAMPLE "]), true);
 assert.equal(engine.isSuppressed("a@sample.example", ["other.example"]), false);
});
test("oversized searches terminate", () => assert.ok(engine.findCompanies(icp, 10000).length <= 384));
test("draft contains sender and opt-out", () => {
 const draft = engine.draftEmail(engine.scoreCompany(engine.findCompanies(icp, 1)[0], icp), icp);
 assert.match(draft.body, /Demo/);
 assert.match(draft.body, /unsubscribe/);
});

const csvSource = readFileSync(new URL("../src/demo/csv.ts", import.meta.url), "utf8");
const csvJs = ts.transpileModule(csvSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const csv = await import("data:text/javascript;base64," + Buffer.from(csvJs).toString("base64"));
test("CSV import supports quotes and validates rows",()=>{const x=csv.importCompanies(csv.CSV_TEMPLATE.replace("Northwind Labs",'"Northwind, Labs"'));assert.equal(x.companies.length,1);assert.equal(x.companies[0].name,"Northwind, Labs");assert.equal(x.companies[0].source,"sample");assert.equal(csv.importCompanies(csv.CSV_TEMPLATE.replace(",42,",",-2,")).errors.length,1);});
test("CSV exports neutralize spreadsheet formulas",()=>{assert.equal(csv.toCsv([["=1+1"]]),"\"'=1+1\"");});
test("CSV detects malformed quoting",()=>assert.throws(()=>csv.parseRows('"unclosed')));
