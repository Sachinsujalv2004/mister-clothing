import {requireSession} from "@/auth/session";
import {redirect} from "next/navigation";
import {listTeam} from "@/repositories/identity";
import type {TeamUser} from "@/domain/team-users";
import {TeamManager} from "@/components/team-manager";
import {listRoles} from "@/repositories/roles";
export default async function TeamPage(){
  const session=await requireSession();if(!session||session.role==="salesperson")redirect("/stock");
  let users:TeamUser[]|null=null;const roles=await listRoles(session.workspaceId);
  try{users=(await listTeam(session.workspaceId)).map(user=>({userId:String(user.userId),username:String(user.username),displayName:String(user.displayName),role:user.role as TeamUser["role"],disabled:Boolean(user.disabled)}));}catch{}
  return <><header className="page-header"><div><p className="eyebrow">TEAM</p><h1>People with the right access.</h1></div></header>{users?<TeamManager users={users} role={session.role} actorId={session.userId} roles={roles}/>:<section className="notice"><h2>Team accounts could not be loaded</h2><p>Check the connection and refresh to try again.</p></section>}</>;
}
