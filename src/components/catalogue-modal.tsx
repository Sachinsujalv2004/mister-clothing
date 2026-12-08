"use client";
import {useEffect,useState} from "react";
import type {Role} from "@/domain/security";
import {Modal} from "./modal";
type Entry={itemId:string;imageIds:string[]};
type Choice={itemId:string;name:string;sku:string};
type Props={open:boolean;selection:string[];role:Role;onClose:()=>void;onSaved:()=>void;catalogueId?:string};
async function stockChoices(signal:AbortSignal){
  const choices:Choice[]=[];let cursor:string|undefined;
  do{const response=await fetch(`/api/stock?limit=100${cursor?`&cursor=${encodeURIComponent(cursor)}`:""}`,{signal,cache:"no-store"});if(!response.ok)throw new Error("Could not load available stock");const body=await response.json();choices.push(...(body.items||[]));cursor=body.nextCursor;}while(cursor);
  return choices;
}
export function CatalogueModal(props:Props){return props.open?<CatalogueEditor key={props.catalogueId||"new"} {...props}/>:null;}
function CatalogueEditor({selection,role,onClose,onSaved,catalogueId}:Props){
  const [title,setTitle]=useState(""),[introduction,setIntroduction]=useState(""),[selected,setSelected]=useState(selection);
  const [current,setCurrent]=useState<{revision:number;entries:Entry[]}|null>(null),[choices,setChoices]=useState<Choice[]>([]),[loading,setLoading]=useState(Boolean(catalogueId)),[loadError,setLoadError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
  const allowed=role!=="salesperson",disabled=!allowed||loading||busy||Boolean(loadError);
  useEffect(()=>{
    if(!catalogueId)return;
    const controller=new AbortController();
    Promise.all([fetch(`/api/catalogues/${catalogueId}`,{signal:controller.signal,cache:"no-store"}).then(async response=>{if(!response.ok)throw new Error("Could not load catalogue");return (await response.json()).catalogue;}),stockChoices(controller.signal)]).then(([catalogue,available])=>{
      if(controller.signal.aborted)return;
      const entries:Entry[]=(catalogue.entries||[]).map((entry:Entry)=>({itemId:entry.itemId,imageIds:entry.imageIds||[]}));
      setTitle(catalogue.title);setIntroduction(catalogue.introduction||"");setSelected(entries.map(entry=>entry.itemId));setCurrent({revision:catalogue.revision,entries});
      const ids=new Set(available.map(item=>item.itemId));
      setChoices([...available,...entries.filter(entry=>!ids.has(entry.itemId)).map(entry=>({itemId:entry.itemId,name:"Unavailable stock — remove before saving",sku:entry.itemId}))]);setLoading(false);
    }).catch(error=>{if(!controller.signal.aborted){setLoadError(error instanceof Error?error.message:"Could not load catalogue");setLoading(false);}});
    return()=>controller.abort();
  },[catalogueId,attempt]);
  async function save(event:React.FormEvent){
    event.preventDefault();if(disabled)return;setBusy(true);setMessage("");
    const entries=selected.map(itemId=>({itemId,imageIds:current?.entries.find(entry=>entry.itemId===itemId)?.imageIds||[]}));
    try{const response=await fetch(catalogueId?`/api/catalogues/${catalogueId}`:"/api/catalogues",{method:catalogueId?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title,introduction,entries,...(current?{expectedRevision:current.revision}:{})})}),body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not save catalogue");onSaved();onClose();}catch(error){setMessage(error instanceof Error?error.message:"Could not save catalogue");}finally{setBusy(false);}
  }
  return <Modal open title={catalogueId?"Edit catalogue":"Save catalogue"} eyebrow="CURATE FOR CUSTOMERS" onClose={onClose}><form className="form-grid" onSubmit={save}>
    <label className="full">Catalogue name<input value={title} onChange={event=>setTitle(event.target.value)} required maxLength={100} disabled={disabled}/></label>
    <label className="full">Introduction<textarea value={introduction} onChange={event=>setIntroduction(event.target.value)} maxLength={1000} disabled={disabled}/></label>
    {catalogueId?<fieldset className="full catalogue-editor-options"><legend>Stock in this catalogue</legend>{choices.map(item=><label key={item.itemId}><input type="checkbox" checked={selected.includes(item.itemId)} disabled={disabled} onChange={()=>setSelected(ids=>ids.includes(item.itemId)?ids.filter(id=>id!==item.itemId):[...ids,item.itemId])}/><span>{item.name}<small>{item.sku}</small></span></label>)}</fieldset>:null}
    <p className="full muted">{selected.length} selected styles will stay in this order.</p>
    {loading?<p className="full muted" role="status">Loading catalogue and stock…</p>:null}
    {loadError?<div className="full form-message" role="alert">{loadError}<button type="button" onClick={()=>{setLoadError("");setLoading(true);setAttempt(value=>value+1);}}>Retry</button></div>:null}
    {message?<p className="full form-message" role="alert">{message}</p>:null}
    <div className="full modal-inline-actions"><button type="button" onClick={onClose}>Cancel</button>{allowed?<button className="button primary" disabled={disabled||!selected.length}>{busy?"Saving…":catalogueId?"Save changes":"Save catalogue"}</button>:null}</div>
  </form></Modal>;
}
