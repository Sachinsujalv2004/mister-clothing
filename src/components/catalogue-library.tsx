"use client";
/* eslint-disable @next/next/no-img-element -- private S3 photo previews */
import Link from "next/link";
import {useState} from "react";
import {useRouter} from "next/navigation";
import type {Role} from "@/domain/security";
import type {CatalogueCardData} from "@/services/catalogue-library";
import {ShareModal} from "./share-modal";
import {CatalogueModal} from "./catalogue-modal";
import {ArrowUpRight,ImageIcon} from "./icons";
export function CatalogueLibrary({catalogues,role="salesperson"}:{catalogues:CatalogueCardData[];role?:Role}){
  const [sharing,setSharing]=useState<CatalogueCardData|null>(null);
  const [editing,setEditing]=useState<CatalogueCardData|null>(null),[busy,setBusy]=useState(""),[message,setMessage]=useState(""),router=useRouter();
  async function remove(catalogue:CatalogueCardData){
    if(!confirm(`Delete “${catalogue.title}”? Its stock will remain available.`))return;
    setBusy(catalogue.catalogueId);setMessage("");
    try{const response=await fetch(`/api/catalogues/${catalogue.catalogueId}`,{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({expectedRevision:catalogue.revision})}),body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not delete catalogue");router.refresh();}catch(error){setMessage(error instanceof Error?error.message:"Could not delete catalogue");}finally{setBusy("");}
  }
  return <><section className="saved-catalogue-grid">{catalogues.map(catalogue=><article className="saved-catalogue-card" key={catalogue.catalogueId}>
    <div className="saved-catalogue-photos">{catalogue.items.filter(item=>item.coverUrl).slice(0,2).map(item=><div key={item.itemId}><img src={item.coverUrl} alt={`${item.name} catalogue preview`}/></div>)}{!catalogue.items.some(item=>item.coverUrl)?<div className="catalogue-missing-photo"><ImageIcon size={28}/><span>Add product photo</span></div>:null}</div>
    <div className="saved-catalogue-copy"><p className="eyebrow">SAVED COLLECTION · {catalogue.itemCount} {catalogue.itemCount===1?"STYLE":"STYLES"}</p><h2><Link href={`/catalogues/${encodeURIComponent(catalogue.catalogueId)}`}>{catalogue.title}</Link></h2><p>{catalogue.introduction||"Individual photos or a printable catalogue."}</p>
      {catalogue.items.length<catalogue.itemCount?<p className="catalogue-availability">{catalogue.itemCount-catalogue.items.length} styles are no longer available.</p>:null}
      <div className="saved-catalogue-actions"><Link className="catalogue-select-stock" href={`/stock?catalogue=${encodeURIComponent(catalogue.catalogueId)}&select=1`}>Select stock</Link><button type="button" className="button primary" onClick={()=>setSharing(catalogue)} disabled={!catalogue.items.length}><img src="/icons/whatsapp.svg" width={20} height={20} alt="" aria-hidden="true"/> Prepare to share <ArrowUpRight size={12}/></button></div>
      {role!=="salesperson"?<div className="catalogue-manage-actions"><button type="button" onClick={()=>setEditing(catalogue)} disabled={Boolean(busy)}>Edit catalogue</button><button type="button" className="danger-action" onClick={()=>remove(catalogue)} disabled={Boolean(busy)}>{busy===catalogue.catalogueId?"Deleting…":"Delete catalogue"}</button></div>:null}
    </div>
  </article>)}</section>{message?<p role="status" className="form-message">{message}</p>:null}{sharing?<ShareModal open items={sharing.items} onClose={()=>setSharing(null)}/>:null}{editing?<CatalogueModal open catalogueId={editing.catalogueId} selection={[]} role={role} onClose={()=>setEditing(null)} onSaved={()=>router.refresh()}/>:null}</>;
}
