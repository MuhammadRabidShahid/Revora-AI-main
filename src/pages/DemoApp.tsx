import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, RotateCcw, Search, ShieldOff, Sparkles, X, Info, Upload, Download, Star, LayoutDashboard, Target, Mail, ShieldCheck, ArrowRight } from "lucide-react";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  COUNTRIES, INDUSTRIES, SIGNALS, type DemoState, type Draft, type ICP, emptyState,
  draftEmail, findCompanies, isSuppressed, loadState, saveState, scoreCompany, scoreLabel,
} from "@/demo/engine";
import { FollowUpPlanner } from "@/components/revora/FollowUpPlanner";
import { CSV_TEMPLATE, importCompanies, toCsv, downloadText } from "@/demo/csv";

// Demo uses Starter plan limits so people can see how usage limits will work.
const LIMITS = { prospects: 50, drafts: 100 };

const defaultIcp: ICP = {
  industry: "E-commerce",
  country: "United States",
  minSize: 5,
  maxSize: 200,
  signals: ["Hiring sales staff", "Uses Shopify"],
  offer: "help online stores win more wholesale buyers with personalised outreach",
  senderName: "",
};

const selectCls = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

const DemoApp = () => {
  const [state, setState] = useState<DemoState>(() => loadState());
  const [icp, setIcp] = useState<ICP>(state.icp ?? defaultIcp);
  const [tab, setTab] = useState(state.companies.length ? "prospects" : "profile");
  const [newSuppress, setNewSuppress] = useState("");
  const [query, setQuery] = useState("");
  const [minimumScore, setMinimumScore] = useState(0);
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [draftFilter, setDraftFilter] = useState("all");
  const [csvText, setCsvText] = useState("");
  const [importMessage, setImportMessage] = useState("");

  useEffect(() => saveState(state), [state]);
  const update = (fn: (s: DemoState) => DemoState) => setState((s) => fn(s));

  const validProfile = () => Number.isInteger(icp.minSize) && Number.isInteger(icp.maxSize) && icp.minSize >= 1 && icp.maxSize >= icp.minSize;
  const runSearch = (profile: ICP = icp) => {
    if (!Number.isInteger(profile.minSize) || !Number.isInteger(profile.maxSize) || profile.minSize < 1 || profile.maxSize < profile.minSize) return toast.error("Enter a valid employee range.");
    if (state.companies.length && !window.confirm("Replace the current prospect list and drafts with a new sample search?")) return;
    const left = LIMITS.prospects - state.usage.prospects;
    if (left <= 0) return toast.error("Monthly prospect limit reached (Starter plan: 50).");
    const found = findCompanies(profile, Math.min(12, left)).map((c) => scoreCompany(c, profile)).sort((a, b) => b.score - a.score);
    update((s) => ({ ...s, icp: profile, companies: found, drafts: [], shortlisted: [], usage: { ...s.usage, prospects: s.usage.prospects + found.length } }));
    setIcp(profile);
    setQuery("");
    setShortlistOnly(false);
    setMinimumScore(0);
    setTab("prospects");
    toast.success(`Found ${found.length} sample companies and scored them.`);
  };

  const importLeads = () => {
    if (!validProfile()) return toast.error("Enter a valid employee range first.");
    try {
      const result = importCompanies(csvText);
      const existing = new Set(state.companies.map(c => c.email.toLowerCase()));
      const candidates = result.companies.filter(c => !existing.has(c.email));
      const added = candidates.slice(0, Math.max(0, LIMITS.prospects - state.usage.prospects));
      const summary = `${added.length} imported; ${result.companies.length - added.length} duplicate or over limit; ${result.errors.length} invalid. ${result.errors.slice(0, 5).join(" ")}`;
      setImportMessage(summary);
      if (!added.length) return toast.error(summary);
      update(s => ({...s, icp, companies: [...s.companies, ...added].map(c => scoreCompany(c, icp)).sort((a,b) => b.score-a.score), usage: {...s.usage, prospects:s.usage.prospects+added.length}}));
      setCsvText(""); setQuery(""); setMinimumScore(0); setShortlistOnly(false); setTab("prospects");
      toast.success(summary);
    } catch (err) { const message = err instanceof Error ? err.message : "Import failed"; setImportMessage(message); toast.error(message); }
  };
  const toggleShortlist = (id: string) => update(s => ({...s, shortlisted: (s.shortlisted ?? []).includes(id) ? (s.shortlisted ?? []).filter(x => x !== id) : [...(s.shortlisted ?? []), id]}));
  const makeDraft = (id: string) => {
    const c = state.companies.find((x) => x.id === id);
    if (!c || !state.icp) return;
    if (isSuppressed(c.email, state.suppressed)) return toast.error(`${c.email} is on your suppression list. No draft created.`);
    if (state.drafts.some((d) => d.companyId === id)) { setDraftFilter("all"); return setTab("drafts"); }
    if (state.usage.drafts >= LIMITS.drafts) return toast.error("Monthly draft limit reached (Starter plan: 100).");
    const d: Draft = { id: crypto.randomUUID?.() ?? String(Date.now()), companyId: id, status: "pending", createdAt: Date.now(), ...draftEmail(c, state.icp) };
    update((s) => ({ ...s, drafts: [d, ...s.drafts], usage: { ...s.usage, drafts: s.usage.drafts + 1 } }));
    setDraftFilter("all"); setTab("drafts");
    toast.success(`Draft ready for ${c.name}. Review it in Drafts.`);
  };

  const setDraft = (id: string, patch: Partial<Draft>) =>
    update((s) => ({ ...s, drafts: s.drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));

  const addSuppress = (v: string) => {
    const x = v.trim().toLowerCase();
    if (!/^(?:[^\s@]+@)?[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x)) return toast.error("Enter a valid email address or domain.");
    if (!x || state.suppressed.includes(x)) return;
    update((s) => ({ ...s, suppressed: [x, ...s.suppressed] }));
    setNewSuppress("");
    toast.success(`${x} added to the do-not-contact list.`);
  };

  const visibleCompanies = state.companies.filter(c => (!shortlistOnly || (state.shortlisted ?? []).includes(c.id)) && c.score >= minimumScore && [c.name, c.industry, c.country, c.contactRole].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const exportProspects = () => downloadText("revora-prospects.csv", toCsv([["Company","Domain","Industry","Country","Employees","Score","Contact","Role","Email","Signals","Source","Shortlisted","Suppressed"], ...visibleCompanies.map(c => [c.name,c.domain,c.industry,c.country,c.employees,c.score,c.contactName,c.contactRole,c.email,c.signals.join("; "),c.source ?? "sample",(state.shortlisted ?? []).includes(c.id) ? "Yes":"No",isSuppressed(c.email,state.suppressed)?"Yes":"No"])]), "text/csv;charset=utf-8");
  const eligible = visibleCompanies.filter(c => !isSuppressed(c.email,state.suppressed) && !state.drafts.some(d => d.companyId === c.id));
  const batchDraft = () => {
    if (!state.icp) return;
    const profile = state.icp;
    const targets = eligible.slice(0, Math.max(0,LIMITS.drafts-state.usage.drafts));
    if (!targets.length) return toast.error("No eligible prospects or draft allowance.");
    const drafts: Draft[] = targets.map(c => ({id: crypto.randomUUID?.() ?? `${Date.now()}-${c.id}`,companyId:c.id,status:"pending",createdAt:Date.now(),...draftEmail(c,profile)}));
    update(s => ({...s,drafts:[...drafts,...s.drafts],usage:{...s.usage,drafts:s.usage.drafts+drafts.length}}));
    setDraftFilter("all");setTab("drafts");toast.success(`${drafts.length} drafts created for review.`);
  };
  const exportApproved = () => {
    const rows: (string|number)[][] = [["Company","Email","Subject","Body","Source"]];
    state.drafts.forEach(d => { const c=state.companies.find(x=>x.id===d.companyId); if(c && d.status==="approved" && !isSuppressed(c.email,state.suppressed)) rows.push([c.name,c.email,d.subject,d.body,c.source??"sample"]); });
    if(rows.length===1) return toast.error("No eligible approved drafts.");
    downloadText("revora-approved-drafts.csv",toCsv(rows),"text/csv;charset=utf-8");
  };
  const pending = state.drafts.filter(d => d.status === "pending" && !isSuppressed(state.companies.find(c => c.id===d.companyId)?.email ?? "",state.suppressed)).length;
  const byId = useMemo(() => Object.fromEntries(state.companies.map((c) => [c.id, c])), [state.companies]);

  return (
    <main className="container max-w-7xl py-8 md:py-12">
      <SEO title="Revora demo: try the workflow" description="Try Revora's prospecting workflow with sample data: ideal customer profile, lead scoring with reasons, drafts with human approval and a suppression list." />

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-sm text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Working demo with sample data.</strong> Sample companies use fictional <code>.example</code> addresses. You can also import your own leads. Imported facts are not independently verified. Scoring and drafts are rule-based; nothing is sent. Data stays in this browser.{" "}
          <Link to="/roadmap" className="underline">See what's still needed for the full product →</Link>
        </p>
      </div>

      <div className="mb-8 flex flex-wrap items-end justify-between gap-6 rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-6 md:p-8">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><LayoutDashboard className="h-4 w-4"/> Revenue workspace · MVP</div>
          <h1 className="text-3xl font-bold md:text-5xl">Revora <span className="font-serif italic text-primary">workspace</span></h1>
          <p className="mt-2 max-w-xl text-muted-foreground">Build a qualified pipeline, prepare targeted outreach and review every message in one workspace.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Button variant="hero" onClick={() => runSearch({...defaultIcp, industry:"SaaS", senderName:"Revora team", offer:"help growing software teams improve their sales pipeline", signals:["Hiring sales staff","Recently raised funding"]})}>Load presentation scenario <ArrowRight className="ml-2 h-4 w-4"/></Button><Button variant="outline" onClick={() => setTab("profile")}>Configure campaign</Button></div>
        </div>
        <div className="w-full max-w-xs space-y-2 text-xs text-muted-foreground">
          <div className="flex justify-between"><span>Prospects (Starter)</span><span>{state.usage.prospects}/{LIMITS.prospects}</span></div>
          <Progress value={(state.usage.prospects / LIMITS.prospects) * 100} className="h-1.5" />
          <div className="flex justify-between"><span>Drafts (Starter)</span><span>{state.usage.drafts}/{LIMITS.drafts}</span></div>
          <Progress value={(state.usage.drafts / LIMITS.drafts) * 100} className="h-1.5" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          {label:"Prospects",value:state.companies.length,icon:Search,tone:"bg-primary/10 text-primary",action:()=>{setMinimumScore(0);setQuery("");setShortlistOnly(false);setTab("prospects")}},
          {label:"Strong matches",value:state.companies.filter(c=>c.score>=70).length,icon:Target,tone:"bg-success/10 text-success",action:()=>{setMinimumScore(70);setQuery("");setShortlistOnly(false);setTab("prospects")}},
          {label:"Awaiting review",value:pending,icon:Mail,tone:"bg-warning/10 text-warning",action:()=>{setDraftFilter("pending");setTab("drafts")}},
          {label:"Approved drafts",value:state.drafts.filter(d=>d.status==="approved"&&!isSuppressed(byId[d.companyId]?.email??"",state.suppressed)).length,icon:ShieldCheck,tone:"bg-accent/10 text-accent",action:()=>{setDraftFilter("approved");setTab("drafts")}},
        ].map(({label,value,icon:Icon,tone,action})=><button type="button" key={label} onClick={action} className="group rounded-2xl border bg-card p-4 text-left shadow-sm transition hover:border-primary/60 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring md:p-5"><div className="flex items-center justify-between gap-2"><span className={`rounded-xl p-2 ${tone}`}><Icon className="h-5 w-5"/></span><ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary"/></div><p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-bold tabular-nums">{value}</p></button>)}
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6 grid h-auto grid-cols-2 gap-1 rounded-xl border bg-muted/50 p-1.5 md:grid-cols-5">
          <TabsTrigger value="profile"><Target className="mr-2 h-4 w-4"/> Ideal customer</TabsTrigger>
          <TabsTrigger value="prospects"><Search className="mr-2 h-4 w-4"/> Prospects {state.companies.length ? `(${state.companies.length})` : ""}</TabsTrigger>
          <TabsTrigger value="drafts"><Mail className="mr-2 h-4 w-4"/> Drafts {pending ? `(${pending} to review)` : ""}</TabsTrigger>
          <TabsTrigger value="followups"><LayoutDashboard className="mr-2 h-4 w-4"/> Follow-ups</TabsTrigger>
          <TabsTrigger value="suppression"><ShieldCheck className="mr-2 h-4 w-4"/> Do-not-contact ({state.suppressed.length})</TabsTrigger>
        </TabsList>

        {/* 1. ICP */}
        <TabsContent value="profile">
          <div className="grid gap-5 rounded-3xl border bg-card p-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ind">Industry</Label>
              <select id="ind" className={selectCls} value={icp.industry} onChange={(e) => setIcp({ ...icp, industry: e.target.value })}>
                {INDUSTRIES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cty">Country</Label>
              <select id="cty" className={selectCls} value={icp.country} onChange={(e) => setIcp({ ...icp, country: e.target.value })}>
                {COUNTRIES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Company size (employees)</Label>
              <div className="flex items-center gap-2">
                <Input type="number" min={1} value={icp.minSize} onChange={(e) => setIcp({ ...icp, minSize: +e.target.value || 1 })} aria-label="Minimum employees" />
                <span>to</span>
                <Input type="number" min={1} value={icp.maxSize} onChange={(e) => setIcp({ ...icp, maxSize: +e.target.value || 1 })} aria-label="Maximum employees" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sender">Your name (signs the emails)</Label>
              <Input id="sender" placeholder="e.g. Farrukh" value={icp.senderName} onChange={(e) => setIcp({ ...icp, senderName: e.target.value })} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Buying signals to look for</Label>
              <div className="flex flex-wrap gap-2">
                {SIGNALS.map((s) => {
                  const on = icp.signals.includes(s);
                  return (
                    <button key={s} type="button" aria-pressed={on}
                      onClick={() => setIcp({ ...icp, signals: on ? icp.signals.filter((x) => x !== s) : [...icp.signals, s] })}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary"}`}>
                      {on && <Check className="mr-1 inline h-3 w-3" />}{s}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="offer">What do you offer? (one line)</Label>
              <Input id="offer" value={icp.offer} onChange={(e) => setIcp({ ...icp, offer: e.target.value })} />
            </div>
            <div className="flex flex-wrap gap-3 md:col-span-2">
              <Button variant="hero" onClick={() => runSearch()}><Search className="mr-2 h-4 w-4" />Find sample prospects</Button>
              <Button variant="outline" onClick={() => {if(!validProfile()) return toast.error("Enter a valid employee range."); update(s=>({...s,icp,companies:s.companies.map(c=>scoreCompany(c,icp)).sort((a,b)=>b.score-a.score)}));toast.success("Profile saved and scores updated. Existing drafts are unchanged.");}}>Save & rescore</Button>
              <Button variant="outline" onClick={() => { if (!window.confirm("Clear all demo data, drafts and usage?")) return; localStorage.removeItem("revora-follow-up-tasks-v1"); setState(emptyState); setIcp(defaultIcp); setCsvText(""); setImportMessage(""); setQuery(""); setMinimumScore(0); setShortlistOnly(false); setDraftFilter("all"); setTab("profile"); }}>
                <RotateCcw className="mr-2 h-4 w-4" />Reset demo
              </Button>
            </div>
          </div>
          <section className="mt-5 rounded-2xl border bg-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold flex items-center gap-2"><Upload className="h-5 w-5 text-primary"/> Bring your own leads</h2><p className="mt-1 text-sm text-muted-foreground">Import known company details, score them and draft outreach locally. No contact enrichment or verification is performed.</p></div><Button variant="outline" onClick={()=>downloadText("revora-import-template.csv",CSV_TEMPLATE,"text/csv;charset=utf-8")}><Download className="mr-2 h-4 w-4"/> CSV template</Button></div>
            <div className="mt-4 space-y-3"><Label htmlFor="csv-file">Choose CSV file (up to 1 MB)</Label><Input id="csv-file" type="file" accept=".csv,text/csv" onChange={async e=>{const file=e.target.files?.[0];if(!file)return; if(file.size>1000000)return toast.error("File exceeds 1 MB.");try{setCsvText(await file.text());setImportMessage("");}catch{toast.error("Unable to read file.");}}}/><Textarea aria-label="Paste CSV" placeholder="Or paste CSV contents here" rows={4} value={csvText} onChange={e=>setCsvText(e.target.value)}/><Button onClick={importLeads} disabled={!csvText.trim()}>Import & score leads</Button>{importMessage && <p role="status" className="text-sm text-muted-foreground">{importMessage}</p>}</div>
          </section>
        </TabsContent>

        {/* 2. Prospects */}
        <TabsContent value="prospects">
          {state.companies.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-3"><Input className="max-w-xs" placeholder="Search prospects..." aria-label="Search prospects" value={query} onChange={e => setQuery(e.target.value)} /><select className="h-10 rounded-md border bg-background px-3 text-sm" aria-label="Minimum fit score" value={minimumScore} onChange={e => setMinimumScore(Number(e.target.value))}><option value={0}>All scores</option><option value={45}>Possible fit and above</option><option value={70}>Strong fit only</option></select><Button variant={shortlistOnly?"default":"outline"} onClick={()=>setShortlistOnly(!shortlistOnly)} aria-pressed={shortlistOnly}><Star className="mr-1 h-4 w-4"/> Shortlist ({(state.shortlisted??[]).length})</Button><Button variant="outline" onClick={exportProspects} disabled={!visibleCompanies.length}><Download className="mr-1 h-4 w-4"/> Export CSV</Button><Button onClick={batchDraft} disabled={!eligible.length}>Draft filtered ({eligible.length})</Button><span className="text-sm text-muted-foreground">{visibleCompanies.length} of {state.companies.length} prospects</span></div>}
          {state.companies.length > 0 && visibleCompanies.length === 0 && <p className="mb-4 text-sm text-muted-foreground">No matches. Try changing the filters.</p>}
          {!state.companies.length ? (
            <Empty text="No prospects yet. Fill in your ideal customer first." action={() => setTab("profile")} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleCompanies.map((c) => {
                const l = scoreLabel(c.score);
                const blocked = isSuppressed(c.email, state.suppressed);
                const drafted = state.drafts.some((d) => d.companyId === c.id);
                return (
                  <article key={c.id} className={`rounded-2xl border bg-card p-5 shadow-sm transition hover:shadow-md ${blocked ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{c.name} <Badge variant="outline" className="ml-1 text-[10px]">{c.source==="imported"?"Imported":"Sample"}</Badge></h3>
                        <p className="text-xs text-muted-foreground">{c.domain} · {c.industry} · {c.country} · {c.employees} staff</p>
                        <p className="mt-1 text-xs">{c.contactName}, {c.contactRole}</p>
                      </div>
                      <div className="text-right">
                        <div className={`text-2xl font-bold ${l.tone === "good" ? "text-success" : l.tone === "ok" ? "text-warning" : "text-muted-foreground"}`}>{c.score}</div>
                        <div className="text-[11px] text-muted-foreground">{l.label}</div>
                      </div>
                    </div>
                    <div className="mt-4"><Progress value={c.score} className="h-2"/><p className="mt-3 text-sm text-muted-foreground">{c.about || "No company summary provided."}</p><div className="mt-2 flex flex-wrap gap-1">{c.signals.map((s,i)=><Badge key={i} variant="secondary">{s}</Badge>)}</div><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Score breakdown</p></div>
                    <ul className="mt-2 space-y-1 text-sm">
                      {c.reasons.map((r, i) => (
                        <li key={i} className="flex gap-2">
                          <span className={`w-9 shrink-0 text-right font-mono text-xs ${r.points ? "text-primary" : "text-muted-foreground"}`}>+{r.points}</span>
                          <span className={r.points ? "" : "text-muted-foreground"}>{r.text}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" aria-pressed={(state.shortlisted??[]).includes(c.id)} onClick={()=>toggleShortlist(c.id)}><Star className={`mr-1 h-4 w-4 ${(state.shortlisted??[]).includes(c.id)?"fill-current text-warning":""}`}/>{(state.shortlisted??[]).includes(c.id)?"Shortlisted":"Shortlist"}</Button>
                      {blocked ? (
                        <Badge variant="secondary"><ShieldOff className="mr-1 h-3 w-3" />On do-not-contact list</Badge>
                      ) : (
                        <>
                          <Button size="sm" onClick={() => makeDraft(c.id)}>
                            <Sparkles className="mr-1 h-4 w-4" />{drafted ? "View draft" : "Draft email"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => addSuppress(c.email)}>Don't contact</Button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* 3. Drafts */}
        <TabsContent value="drafts">
          {state.drafts.length>0 && <div className="mb-4 flex flex-wrap items-center gap-2"><select aria-label="Draft status filter" className={selectCls+" max-w-xs"} value={draftFilter} onChange={e=>setDraftFilter(e.target.value)}><option value="all">All drafts</option><option value="pending">Pending review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select><Button variant="outline" onClick={exportApproved}><Download className="mr-2 h-4 w-4"/> Export approved drafts</Button></div>}
          {state.drafts.length>0 && !state.drafts.some(d=>draftFilter==="all" || d.status===draftFilter) && <p className="text-sm text-muted-foreground">No drafts with this status.</p>}
          {!state.drafts.length ? (
            <Empty text="No drafts yet. Pick a prospect and click “Draft email”." action={() => setTab("prospects")} />
          ) : (
            <div className="space-y-4">
              {state.drafts.filter(d=>draftFilter==="all" || d.status===draftFilter).map((d) => {
                const c = byId[d.companyId];
                if (!c) return null;
                const blocked = isSuppressed(c.email, state.suppressed);
                
                return (
                  <article key={d.id} className="rounded-3xl border bg-card p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm">To <strong>{c.contactName}</strong> &lt;{c.email}&gt; · {c.name} · score {c.score}</p>
                      <StatusBadge s={d.status} />
                    </div>
                    <Input className="mb-2 font-medium" value={d.subject} disabled={d.status !== "pending"} onChange={(e) => setDraft(d.id, { subject: e.target.value })} aria-label="Subject" />
                    <Textarea rows={11} value={d.body} disabled={d.status !== "pending"} onChange={(e) => setDraft(d.id, { body: e.target.value })} aria-label="Email body" />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {d.status === "pending" && !blocked && (
                        <>
                          <Button size="sm" disabled={!d.subject.trim() || !d.body.trim()} onClick={() => setDraft(d.id, { status: "approved" })}><Check className="mr-1 h-4 w-4" />Approve</Button>
                          <Button size="sm" variant="outline" onClick={() => setDraft(d.id, { status: "rejected" })}><X className="mr-1 h-4 w-4" />Reject</Button>
                        </>
                      )}
                      {d.status === "approved" && !blocked && (
                        <>
                          <Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`${d.subject}\n\n${d.body}`); toast.success("Copied."); } catch { toast.error("Clipboard unavailable. Select and copy the text manually."); } }}>
                            <Copy className="mr-1 h-4 w-4" />Copy
                          </Button>

                          <span className="self-center text-xs text-muted-foreground">{c.source==="imported"?"Imported address; verify before sending.":"Sample address. No real sending."}</span>
                        </>
                      )}
                      {blocked && <Badge variant="secondary"><ShieldOff className="mr-1 h-3 w-3" />Blocked: on do-not-contact list</Badge>}
                      {d.status !== "pending" && (
                        <Button size="sm" variant="ghost" onClick={() => setDraft(d.id, { status: "pending" })}>Back to review</Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="followups"><FollowUpPlanner companies={state.companies} /></TabsContent>

        {/* 4. Suppression */}
        <TabsContent value="suppression">
          <div className="rounded-3xl border bg-card p-6">
            <p className="mb-4 text-sm text-muted-foreground">
              Contacts on this list cannot be drafted, approved, or exported for outreach from this demo. Add an email (<code>name@company.com</code>) or a whole domain (<code>company.com</code>).
              In the full product, unsubscribe replies and links are added here automatically.
            </p>
            <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); addSuppress(newSuppress); }}>
              <Input placeholder="email or domain" value={newSuppress} onChange={(e) => setNewSuppress(e.target.value)} aria-label="Email or domain to block" />
              <Button type="submit">Add</Button>
            </form>
            {!state.suppressed.length ? <p className="text-sm text-muted-foreground">The list is empty.</p> : (
              <ul className="divide-y">
                {state.suppressed.map((x) => (
                  <li key={x} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-mono">{x}</span>
                    <Button size="sm" variant="ghost" onClick={() => update((s) => ({ ...s, suppressed: s.suppressed.filter((y) => y !== x) }))}>Remove</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
};

const Empty = ({ text, action }: { text: string; action: () => void }) => (
  <div className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
    <p>{text}</p>
    <Button variant="link" onClick={action}>Go there →</Button>
  </div>
);

const StatusBadge = ({ s }: { s: Draft["status"] }) =>
  s === "approved" ? <Badge className="border-success/20 bg-success/10 text-success hover:bg-success/15">Approved</Badge> : s === "rejected" ? <Badge variant="secondary">Rejected</Badge> : <Badge variant="outline">Needs your review</Badge>;

export default DemoApp;
