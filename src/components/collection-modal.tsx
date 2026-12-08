"use client";
import {useState} from "react";
import type {Role} from "@/domain/security";
import {Modal} from "./modal";
import {TagInput} from "./tag-input";
export function CollectionModal({open,role,onClose,onSaved}:{open:boolean;role:Role;onClose:()=>void;onSaved:()=>void}){
  const [name,setName]=useState(""),[description,setDescription]=useState(""),[tags,setTags]=useState<string[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),allowed=role!=="salesperson";
  async function save(event:React.FormEvent){
    event.preventDefault();setBusy(true);setMessage("");
    try{const response=await fetch("/api/collections",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name,description,entries:tags.map(value=>({type:"tag",value}))})});if(!response.ok)throw new Error((await response.json()).error||"Could not save collection");onSaved();onClose();}catch(error){setMessage(error instanceof Error?error.message:"Could not save collection");}finally{setBusy(false);}
  }
  return <Modal open={open} title="Create collection" eyebrow="REUSABLE GROUPING" onClose={onClose}><form className="form-grid" onSubmit={save}><label className="full">Collection name<input value={name} onChange={event=>setName(event.target.value)} required maxLength={100} disabled={!allowed||busy}/></label><div className="full"><TagInput value={tags} onChange={setTags} disabled={!allowed||busy} maxTags={90}/></div><label className="full">Description<textarea value={description} onChange={event=>setDescription(event.target.value)} maxLength={500} disabled={!allowed||busy}/></label>{message?<p className="full form-message" role="alert">{message}</p>:null}<div className="full modal-inline-actions"><button type="button" onClick={onClose}>Cancel</button>{allowed?<button className="button primary" disabled={busy}>{busy?"Saving…":"Create collection"}</button>:null}</div></form></Modal>;
}
