"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import type {Role} from "@/domain/security";
import {BookOpen,Boxes,KeyRound,LayoutGrid,Settings,Tag,Users} from "lucide-react";
const base=[{href:"/stock",label:"Stock selection",Icon:LayoutGrid},{href:"/catalogues",label:"Saved catalogues",Icon:BookOpen},{href:"/organize",label:"Tags & collections",Icon:Tag}];
export function PortalNav({role}:{role:Role}){
  const path=usePathname();
  const settings=[{href:"/settings/guide",label:"How to use G2W",Icon:BookOpen},...(role==="owner"?[{href:"/settings/system",label:"How the system works",Icon:Boxes},{href:"/settings",label:"Infrastructure & budget",Icon:Settings},{href:"/settings/roles",label:"Roles & access",Icon:KeyRound}]:[])];
  const links=(items:typeof base)=>items.map(({href,label,Icon})=>{const active=path===href||(href!=="/settings"&&path.startsWith(`${href}/`));return <Link key={href} className={active?"nav-item active":"nav-item"} aria-current={active?"page":undefined} href={href}><Icon size={17} strokeWidth={1.7}/><span>{label}</span></Link>;});
  return <nav aria-label="Workspace navigation"><span className="nav-group">WORKSPACE</span>{links(base)}{role!=="salesperson"?<><span className="nav-group">MANAGE</span>{links([{href:"/team",label:"Team",Icon:Users}])}</>:null}<span className="nav-group">SETTINGS</span>{links(settings)}</nav>;
}
