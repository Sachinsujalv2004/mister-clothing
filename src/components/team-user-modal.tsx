"use client";
import {useState} from "react";
import type {TeamUser} from "@/domain/team-users";
import type {RoleDefinition} from "@/domain/roles";
import {Modal} from "./modal";
export function TeamUserModal({open,onClose,onCreated,user,roles}:{open:boolean;onClose:()=>void;onCreated:()=>void;user?:TeamUser;roles:RoleDefinition[]}){
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));if(user&&!data.password)delete data.password;
    setBusy(true);setMessage("");
    try{const response=await fetch(user?`/api/users/${user.userId}`:"/api/users",{method:user?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)}),body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not save user");onCreated();onClose();}catch(error){setMessage(error instanceof Error?error.message:"Could not save user");}finally{setBusy(false);}
  }
  return <Modal open={open} title={user?"Edit team account":"Create team account"} eyebrow="TEAM ACCESS" onClose={onClose}><form className="form-grid" onSubmit={submit}>
    <label className="full">Display name<input name="displayName" required minLength={2} maxLength={120} defaultValue={user?.displayName} disabled={busy}/></label>
    <label>Username<input name="username" minLength={3} maxLength={40} pattern="[a-zA-Z0-9._-]+" required autoComplete="off" defaultValue={user?.username} disabled={busy}/></label>
    <label>Role<select name="role" defaultValue={user?.role||"salesperson"} disabled={busy}>{roles.map(role=><option value={role.roleId} key={role.roleId}>{role.name}</option>)}</select></label>
    <label className="full">{user?"New password (optional)":"Temporary password"}<input name="password" type="password" minLength={12} maxLength={128} required={!user} autoComplete="new-password" disabled={busy}/>{user?<small>Leave blank to keep the current password.</small>:null}</label>
    <p className="full muted">The owner account cannot be deleted or demoted. Editing an account signs it out on other devices.</p>
    {message?<p className="full form-message" role="alert">{message}</p>:null}
    <div className="full modal-inline-actions"><button type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="button primary" disabled={busy}>{busy?"Saving…":user?"Save changes":"Create account"}</button></div>
  </form></Modal>;
}
