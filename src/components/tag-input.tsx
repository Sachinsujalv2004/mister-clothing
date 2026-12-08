"use client";
import {useId,useRef,useState} from "react";
import {X} from "./icons";
const clean=(value:string)=>value.normalize("NFKC").trim().replace(/\s+/g," ");
const key=(value:string)=>clean(value).toLocaleLowerCase("en-IN");
export function TagInput({value,onChange,disabled=false,label="Tags",maxTags=20}:{value:string[];onChange:(tags:string[])=>void;disabled?:boolean;label?:string;maxTags?:number}){
  const id=useId(),input=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState(""),[suggestions,setSuggestions]=useState<string[]>([]),[loaded,setLoaded]=useState(false),[loading,setLoading]=useState(false),[focused,setFocused]=useState(false),[active,setActive]=useState(-1),[message,setMessage]=useState("");
  const selected=new Set(value.map(key)),matches=suggestions.filter(tag=>!selected.has(key(tag))&&key(tag).includes(key(query))).slice(0,8);
  const candidate=clean(query),existing=suggestions.find(tag=>key(tag)===key(candidate));
  const canCreate=Boolean(candidate&&!existing&&!selected.has(key(candidate))),options=[...matches,...(canCreate?[candidate]:[])];
  async function load(){if(loaded||loading||disabled)return;setLoading(true);try{const response=await fetch("/api/tags",{cache:"no-store"});if(!response.ok)throw new Error();const body=await response.json();setSuggestions((body.tags||[]).map((tag:{displayName:string})=>tag.displayName));setLoaded(true);setMessage("");}catch{setMessage("Suggestions unavailable. You can still add a new tag.");}finally{setLoading(false);}}
  function add(raw:string){
    const tag=clean(raw),canonical=suggestions.find(item=>key(item)===key(tag))||tag;
    if(!tag)return;
    if(selected.has(key(tag))){setQuery("");setActive(-1);return;}
    if(tag.length>60){setMessage("Each tag can contain up to 60 characters.");return;}
    if(value.length>=maxTags){setMessage(`You can add up to ${maxTags} tags.`);return;}
    onChange([...value,canonical]);setQuery("");setActive(-1);setMessage("");
  }
  return <div className="tag-input-field"><label htmlFor={id}>{label}</label><div className={`tag-input-shell ${disabled?"disabled":""}`} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null)){add(query);setFocused(false);}}}>
    <div className="tag-input-tokens" onClick={()=>input.current?.focus()}>
      {value.map(tag=><span className="tag-input-chip" key={key(tag)}>{tag}{!disabled?<button type="button" aria-label={`Remove tag ${tag}`} onClick={()=>onChange(value.filter(item=>key(item)!==key(tag)))}><X size={12}/></button>:null}</span>)}
      <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={focused&&options.length>0} aria-controls={`${id}-suggestions`} aria-activedescendant={focused&&active>=0&&options[active]?`${id}-option-${active}`:undefined} value={query} disabled={disabled||value.length>=maxTags} maxLength={60} placeholder={value.length?"Add another tag…":"Search or create a tag…"} onFocus={()=>{setFocused(true);void load();}} onChange={event=>{setQuery(event.target.value);setActive(-1);}} onKeyDown={event=>{
        if(event.key==="Enter"){event.preventDefault();add(active>=0&&options[active]?options[active]:existing||query);}
        else if(event.key==="Tab"&&query.trim())add(existing||query);
        else if(event.key==="ArrowDown"){event.preventDefault();setFocused(true);setActive(index=>Math.min(index+1,options.length-1));}
        else if(event.key==="ArrowUp"){event.preventDefault();setActive(index=>Math.max(index-1,0));}
        else if(event.key==="Escape"){event.preventDefault();event.stopPropagation();setFocused(false);setActive(-1);}
        else if(event.key==="Backspace"&&!query&&value.length)onChange(value.slice(0,-1));
      }}/>
    </div>
    {focused&&!disabled&&options.length?<div id={`${id}-suggestions`} className="tag-input-suggestions" role="listbox" aria-label="Tag suggestions">{options.map((tag,index)=><button type="button" role="option" aria-selected={active===index} id={`${id}-option-${index}`} key={key(tag)} onMouseDown={event=>event.preventDefault()} onClick={()=>{add(tag);input.current?.focus();}}>{canCreate&&index===options.length-1?<>Create “{tag}”</>:tag}</button>)}</div>:null}
  </div><small>{loading?"Loading existing tags…":message||"Choose a suggestion or press Enter to create a tag."}</small></div>;
}
