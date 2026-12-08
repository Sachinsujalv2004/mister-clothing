// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {useState} from "react";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {TagInput} from "./tag-input";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function Harness({save=()=>{}}:{save?:(tags:string[])=>void}){const [tags,setTags]=useState<string[]>(["Ready"]);return <form onSubmit={event=>{event.preventDefault();save(tags);}}><TagInput value={tags} onChange={setTags}/><button>Save</button></form>;}
it("suggests existing tags, adds chips, prevents duplicates and removes chips",async()=>{
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>({tags:[{displayName:"Summer Edit"},{displayName:"Ready"}]})}));
 render(<Harness/>);const input=screen.getByRole("combobox",{name:"Tags"});fireEvent.focus(input);fireEvent.change(input,{target:{value:"summer"}});
 fireEvent.click(await screen.findByRole("option",{name:"Summer Edit"}));
 expect(screen.getByRole("button",{name:"Remove tag Summer Edit"})).toBeInTheDocument();
 fireEvent.change(input,{target:{value:"Cotton"}});fireEvent.keyDown(input,{key:"Enter"});
 expect(screen.getByRole("button",{name:"Remove tag Cotton"})).toBeInTheDocument();
 fireEvent.change(input,{target:{value:"summer edit"}});fireEvent.keyDown(input,{key:"Enter"});
 expect(screen.getAllByRole("button",{name:"Remove tag Summer Edit"})).toHaveLength(1);
 fireEvent.click(screen.getByRole("button",{name:"Remove tag Ready"}));expect(screen.queryByRole("button",{name:"Remove tag Ready"})).not.toBeInTheDocument();
});
it("commits a typed tag before saving the form",()=>{
 const save=vi.fn();render(<Harness save={save}/>);const input=screen.getByRole("combobox",{name:"Tags"}),button=screen.getByRole("button",{name:"Save"});
 fireEvent.change(input,{target:{value:"Festive"}});fireEvent.blur(input,{relatedTarget:button});fireEvent.click(button);
 expect(save).toHaveBeenCalledWith(["Ready","Festive"]);
});
