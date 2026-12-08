// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {CatalogueModal} from "./catalogue-modal";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("edits catalogue details and stock membership while retaining existing image selections",async()=>{
 const fetch=vi.fn(async(url:string,options?:RequestInit)=>options?.method==="PATCH"?{ok:true,json:async()=>({})}:url==="/api/catalogues/c"?{ok:true,json:async()=>({catalogue:{title:"Summer",introduction:"Old intro",revision:3,entries:[{itemId:"a",imageIds:["photo-1"]}]}})}:{ok:true,json:async()=>({items:[{itemId:"a",name:"Kurta",sku:"K1"},{itemId:"b",name:"Shirt",sku:"S1"}]})});vi.stubGlobal("fetch",fetch);
 const saved=vi.fn();render(<CatalogueModal open catalogueId="c" selection={[]} role="manager" onClose={()=>{}} onSaved={saved}/>);
 await screen.findByRole("checkbox",{name:/Shirt/});
 fireEvent.change(screen.getByLabelText("Catalogue name"),{target:{value:"Updated Summer"}});
 fireEvent.click(screen.getByRole("checkbox",{name:/Shirt/}));
 fireEvent.click(screen.getByRole("button",{name:"Save changes"}));
 await waitFor(()=>expect(saved).toHaveBeenCalled());
 const call=fetch.mock.calls.find(call=>call[1]?.method==="PATCH")!;
 expect(JSON.parse(String(call[1]?.body))).toMatchObject({title:"Updated Summer",expectedRevision:3,entries:[{itemId:"a",imageIds:["photo-1"]},{itemId:"b",imageIds:[]}]});
});
