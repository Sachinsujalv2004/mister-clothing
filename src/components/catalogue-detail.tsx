"use client";
/* eslint-disable @next/next/no-img-element -- private S3 previews */
import {useState} from "react";
import {useRouter} from "next/navigation";
import type {StockView} from "@/domain/stock-view";
import {ShareModal} from "./share-modal";
import {CatalogueModal} from "./catalogue-modal";
export function CatalogueDetail({introduction,items,canManage,revision,catalogueId}:{introduction:string;items:StockView[];canManage:boolean;revision:number;catalogueId:string}){
  const [message,setMessage]=useState(""),[sharing,setSharing]=useState(false),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),router=useRouter();
  async function archive(){
    if(!confirm("Delete this catalogue? Its stock will remain available."))return;setBusy(true);
    try{const response=await fetch(`/api/catalogues/${catalogueId}`,{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({expectedRevision:revision})});if(!response.ok)throw new Error();router.push("/catalogues");router.refresh();}catch{setMessage("Could not delete catalogue. Please retry.");}finally{setBusy(false);}
  }
  return <><section className="panel catalogue-detail"><p>{introduction||"Individual photos or a printable catalogue."}</p><div className="catalogue-stock-preview">{items.map(item=><article key={item.itemId}>{item.coverUrl?<img src={item.coverUrl} alt={item.name}/>:null}<strong>{item.name}</strong><small>{item.sku}</small></article>)}</div><div className="detail-actions"><button className="button" onClick={()=>setSharing(true)} disabled={!items.length}>Prepare to share</button>{canManage?<><button type="button" className="quiet-action" onClick={()=>setEditing(true)} disabled={busy}>Edit catalogue</button><button type="button" className="quiet-action danger-action" onClick={archive} disabled={busy}>{busy?"Deleting…":"Delete catalogue"}</button></>:null}</div></section>{message?<p role="status" className="form-message">{message}</p>:null}{sharing?<ShareModal open items={items} onClose={()=>setSharing(false)}/>:null}{editing?<CatalogueModal open catalogueId={catalogueId} selection={[]} role={canManage?"manager":"salesperson"} onClose={()=>setEditing(false)} onSaved={()=>router.refresh()}/>:null}</>;
}
