import Link from "next/link";
import {redirect} from "next/navigation";
import {requireSession} from "@/auth/session";
import {infrastructureHealth} from "@/services/health";
export default async function SettingsPage(){
  const session=await requireSession();if(!session||session.role!=="owner")redirect("/settings/guide");
  const health=await infrastructureHealth(session.workspaceId);
  return <><header className="page-header"><div><p className="eyebrow">SETTINGS · OWNER ONLY</p><h1>Infrastructure health.</h1></div></header><nav className="settings-shortcuts" aria-label="Settings pages"><Link href="/settings/guide">How to use G2W</Link><Link href="/settings/system">How the system works →</Link></nav>
    <section className="settings-grid">{health.map(service=><article className="health-card" key={service.service}><span className={`health-dot ${service.state.toLowerCase().replace(" ","-")}`}/><div><p>{service.service}</p><h2>{service.state}</h2><small>{service.latency} · checked {new Date(service.checkedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</small>{service.message?<p>{service.message}</p>:null}</div></article>)}</section>
    <section className="budget-card"><p className="eyebrow">MONTHLY COST CONTROL</p><h2>$20 default budget</h2><p>A budget is a spending reminder, not a hard billing cap. Automatic spending-based upload pauses are not wired up by this app. Check actual usage in AWS.</p><form method="post" action="/api/settings/budget"><label>Monthly budget (USD)<input name="budget" type="number" min="5" max="500" step="1" defaultValue="20"/></label><label>Current owner password<input name="password" type="password" autoComplete="current-password"/></label><button className="button" type="submit">Update budget</button></form></section>
  </>;
}
