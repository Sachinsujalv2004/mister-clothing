"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {canManageUser,type Role} from "@/domain/security";
import type {TeamUser} from "@/domain/team-users";
import type {RoleDefinition} from "@/domain/roles";
import {TeamUserModal} from "./team-user-modal";
export function TeamManager({users,role,actorId,roles=[]}:{users:TeamUser[];role:Role;actorId:string;roles?:RoleDefinition[]}){
  const [modal,setModal]=useState<{user?:TeamUser}|null>(null),[busy,setBusy]=useState(""),[message,setMessage]=useState(""),router=useRouter();
  async function remove(user:TeamUser){
    if(!confirm(`Delete ${user.displayName}’s account? ${user.userId===actorId?"You will be signed out immediately.":"They will lose access immediately."}`))return;
    setBusy(user.userId);setMessage("");
    try{const response=await fetch(`/api/users/${user.userId}`,{method:"DELETE"}),body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not delete user");router.refresh();setMessage("User deleted and existing sessions revoked.");}catch(error){setMessage(error instanceof Error?error.message:"Could not delete user");}finally{setBusy("");}
  }
  return <><div className="team-toolbar">{role!=="salesperson"?<button className="button" type="button" onClick={()=>setModal({})}>Create user</button>:null}</div>
    {users.map(user => (
      <section className={`team-card ${user.role === "owner" ? "protected" : ""}`} key={user.userId}>
        <div className="team-identity">
          <div className="team-name-row">
            <strong>{user.displayName}</strong>{" "}
            <span className="team-role">{user.role === "owner" ? "Protected owner" : roles.find(role=>role.roleId===user.role)?.name??(user.role==="manager"?"Manager":user.role==="salesperson"?"Salesperson":user.role)}</span>
          </div>
          <p className="team-username">{user.username}</p>
        </div>
        {canManageUser(role, user.role, user.userId, actorId) && (
          <div className="team-actions">
            <button type="button" onClick={() => setModal({user})} disabled={Boolean(busy)}>Edit user</button>
            <button type="button" className="danger-action" onClick={() => remove(user)} disabled={Boolean(busy)}>{busy === user.userId ? "Deleting…" : "Delete user"}</button>
          </div>
        )}
      </section>
    ))}
    {users.length<=1?<section className="empty-state compact"><h2>No additional users yet.</h2><p>Create manager and salesperson accounts here.</p></section>:null}
    {message?<p role="status" className="form-message">{message}</p>:null}
    {modal?<TeamUserModal key={modal.user?.userId||"create"} open user={modal.user} roles={roles.length?roles:[{roleId:"salesperson",name:"Salesperson",description:"",permissions:{} as RoleDefinition["permissions"]},{roleId:"manager",name:"Manager",description:"",permissions:{} as RoleDefinition["permissions"]}]} onClose={()=>setModal(null)} onCreated={()=>router.refresh()}/>:null}
  </>;
}
