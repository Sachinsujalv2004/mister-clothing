"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import type {Role} from "@/domain/security";
import {StockModal} from "./stock-modal";
export function StockDialogLauncher({role,itemId}:{role:Role;itemId?:string}){
  const [open,setOpen]=useState(!itemId),router=useRouter();
  if(role==="salesperson")return null;
  return <>{itemId?<button className="button" onClick={()=>setOpen(true)}>Edit / delete stock</button>:null}{open?<StockModal open mode={itemId?"edit":"add"} role={role} itemId={itemId} onClose={()=>{setOpen(false);if(!itemId)router.push("/stock");}} onSaved={item=>{if(item.archived)router.push("/stock");router.refresh();}}/>:null}</>;
}
