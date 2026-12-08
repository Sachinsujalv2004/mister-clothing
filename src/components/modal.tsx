"use client";
import {useCallback,useEffect,useId,useRef} from "react";
import {createPortal} from "react-dom";
import {X} from "./icons";

export function Modal({open,title,eyebrow,onClose,children,footer,wide=false,dirty=false,className=""}:{open:boolean;title:string;eyebrow?:string;onClose:()=>void;children:React.ReactNode;footer?:React.ReactNode;wide?:boolean;dirty?:boolean;className?:string}){
  const titleId=useId(),closeRef=useRef<HTMLButtonElement>(null),returnFocus=useRef<HTMLElement|null>(null);
  const requestClose=useCallback(()=>{if(dirty&&!window.confirm("Discard your unsaved changes?"))return;onClose();},[dirty,onClose]);
  useEffect(()=>{if(!open)return;returnFocus.current=document.activeElement as HTMLElement;const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();requestClose();}};document.addEventListener("keydown",key);document.body.classList.add("modal-open");queueMicrotask(()=>closeRef.current?.focus());return()=>{document.removeEventListener("keydown",key);document.body.classList.remove("modal-open");returnFocus.current?.focus();};},[open,requestClose]);
  if(!open||typeof document==="undefined")return null;
  return createPortal(<div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)requestClose();}}><section className={`form-modal ${wide?"wide":""} ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId}><header className="modal-header"><div>{eyebrow?<span className="eyebrow">{eyebrow}</span>:null}<h2 id={titleId}>{title}</h2></div><button ref={closeRef} className="icon-button modal-close" type="button" aria-label={`Close ${title}`} onClick={requestClose}><X size={20}/></button></header><div className="modal-body">{children}</div>{footer?<footer className="modal-actions">{footer}</footer>:null}</section></div>,document.body);
}
