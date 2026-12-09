import { useEffect, useState } from "react";
import { CalendarDays, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { Scored } from "@/demo/engine";

type Task = { id: string; companyId: string; companyName: string; date: string; note: string; done: boolean };
const storageKey = "revora-follow-up-tasks-v1";
const loadTasks = (): Task[] => {
  try { const data = JSON.parse(localStorage.getItem(storageKey) ?? "[]"); return Array.isArray(data) ? data.filter(t => t && typeof t.id === "string" && typeof t.companyId === "string" && typeof t.date === "string") : []; } catch { return []; }
};

export function FollowUpPlanner({ companies }: { companies: Scored[] }) {
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [companyId, setCompanyId] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(tasks)); } catch { toast.error("Couldn't save follow-ups in this browser."); } }, [tasks]);
  const createTask = (e: React.FormEvent) => {
    e.preventDefault();
    const company = companies.find(c => c.id === companyId);
    if (!company || !date || !note.trim()) return toast.error("Choose a prospect, date and note.");
    setTasks(current => [...current, { id: crypto.randomUUID(), companyId, companyName: company.name, date, note: note.trim(), done: false }]);
    setNote(""); setDate(""); toast.success("Follow-up added to your planner.");
  };
  const sorted = [...tasks].sort((a,b) => Number(a.done)-Number(b.done) || a.date.localeCompare(b.date));
  return <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
    <form onSubmit={createTask} className="space-y-4 rounded-3xl border bg-card p-6">
      <div><h2 className="flex items-center gap-2 text-xl"><CalendarDays className="h-5 w-5 text-primary"/> Plan a follow-up</h2><p className="mt-2 text-sm text-muted-foreground">Keep track of your next steps. Tasks stay in this browser; no reminders or emails are sent automatically.</p></div>
      <div className="space-y-2"><Label htmlFor="follow-company">Prospect</Label><select id="follow-company" value={companyId} onChange={e => setCompanyId(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required><option value="">Choose a prospect</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name} {c.source === "imported" ? "(imported)" : "(sample)"}</option>)}</select></div>
      <div className="space-y-2"><Label htmlFor="follow-date">Follow-up date</Label><Input id="follow-date" type="date" value={date} onChange={e=>setDate(e.target.value)} required /></div>
      <div className="space-y-2"><Label htmlFor="follow-note">Next step</Label><Textarea id="follow-note" placeholder="e.g. Check in about their growth plans" value={note} onChange={e=>setNote(e.target.value)} maxLength={500} required /></div>
      <Button type="submit" disabled={!companies.length}>Add follow-up</Button>{!companies.length && <p className="text-xs text-muted-foreground">Add sample or imported prospects first.</p>}
    </form>
    <section className="rounded-3xl border bg-card p-6"><h2 className="text-xl">Your follow-ups</h2><p className="mt-2 text-sm text-muted-foreground">{tasks.filter(t=>!t.done).length} open · {tasks.filter(t=>t.done).length} completed</p>
      {!tasks.length ? <p className="mt-8 rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">Your next steps will appear here.</p> : <ul className="mt-5 space-y-3">{sorted.map(task => <li key={task.id} className="rounded-2xl border bg-background p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{task.companyName} {task.done && <span className="text-xs text-primary">· Completed</span>}</p><p className="mt-1 text-xs text-muted-foreground">Due {task.date}</p><p className="mt-3 whitespace-pre-wrap text-sm">{task.note}</p>{!companies.some(c=>c.id===task.companyId) && <p className="mt-2 text-xs text-muted-foreground">Prospect no longer in the current list.</p>}</div><div className="flex gap-1"><Button type="button" variant="outline" size="sm" onClick={()=>setTasks(current=>current.map(t=>t.id===task.id?{...t,done:!t.done}:t))}><Check className="mr-1 h-4 w-4"/>{task.done?"Reopen":"Done"}</Button><Button type="button" variant="ghost" size="icon" aria-label={`Delete follow-up for ${task.companyName}`} onClick={()=>setTasks(current=>current.filter(t=>t.id!==task.id))}><Trash2 className="h-4 w-4"/></Button></div></div></li>)}</ul>}
    </section>
  </div>;
}
