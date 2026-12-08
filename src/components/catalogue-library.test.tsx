// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
import {CatalogueLibrary} from "./catalogue-library";
const first={itemId:"a",name:"Linen kurta",sku:"K-1",brand:"Mister",category:"Kurtas",fabric:"Linen",moq:6,price:890,quantity:84,tags:[],coverUrl:"/kurta.jpg"};
const second={...first,itemId:"b",name:"Indigo shirt",sku:"S-1",coverUrl:"/shirt.jpg"};
const catalogue={catalogueId:"summer",title:"The summer edit",introduction:"",itemCount:2,revision:1,items:[first,second]};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("shows real catalogue photos and links to its preselected stock",()=>{
 render(<CatalogueLibrary catalogues={[catalogue]}/>);
 expect(screen.getByAltText("Linen kurta catalogue preview")).toHaveAttribute("src","/kurta.jpg");
 expect(screen.getByAltText("Indigo shirt catalogue preview")).toHaveAttribute("src","/shirt.jpg");
 expect(screen.getByRole("link",{name:"Select stock"})).toHaveAttribute("href","/stock?catalogue=summer&select=1");
});
it("opens the same multi-stock share popup from the catalogue card",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>({ok:true,json:async()=>({item:{...(url.endsWith("a")?first:second),images:[]}})})));
 render(<CatalogueLibrary catalogues={[catalogue]}/>);
 fireEvent.click(screen.getByRole("button",{name:/Prepare to share/}));
 expect(screen.getByRole("dialog",{name:"Prepare your share"})).toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole("button",{name:"Open device share"})).toBeEnabled());
 const description=screen.getByLabelText("Customer-facing description") as HTMLTextAreaElement;
 expect(description.value).toContain("Linen kurta");expect(description.value).toContain("Indigo shirt");
});
