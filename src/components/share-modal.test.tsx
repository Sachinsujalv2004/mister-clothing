// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {ShareModal} from "./share-modal";
const item={itemId:"stock-1",name:"Linen kurta",sku:"G2W-KR-001",fabric:"Linen blend",colour:"Sage",sizes:"S, M, L",moq:6,price:890,quantity:84};
describe("customer share popup",()=>{
  beforeEach(()=>{
    vi.stubGlobal("fetch",vi.fn(async (url:string)=>url==="/api/stock/stock-1"?{ok:true,json:async()=>({item:{...item,images:[{id:"photo-1",url:"/photo-1.jpg",alt:"Linen front"},{id:"photo-2",url:"/photo-2.jpg",alt:"Linen back"}]}})}:{ok:true,blob:async()=>new Blob(["image"],{type:"image/jpeg"})}));
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:vi.fn().mockResolvedValue(undefined)}});
  });
  afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});
  it("loads every photo and copies the edited customer description",async()=>{
    render(<ShareModal items={[item]} open onClose={()=>{}}/>);
    await waitFor(()=>expect(screen.getAllByRole("img").filter(image=>image.getAttribute("alt")?.startsWith("Linen"))).toHaveLength(2));
    const description=screen.getByLabelText("Description sent with this stock");
    expect((description as HTMLTextAreaElement).value).toContain("Sizes: S, M, L");
    fireEvent.change(description,{target:{value:"A message for my customer"}});
    fireEvent.click(screen.getByRole("button",{name:"Copy description"}));
    await waitFor(()=>expect(navigator.clipboard.writeText).toHaveBeenCalledWith("A message for my customer"));
  });
  it("shares all prepared image files with the description",async()=>{
    const share=vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator,"share",{configurable:true,value:share});
    Object.defineProperty(navigator,"canShare",{configurable:true,value:()=>true});
    render(<ShareModal items={[item]} open onClose={()=>{}}/>);
    const button=screen.getByRole("button",{name:"Open device share"});
    await waitFor(()=>expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(()=>expect(share).toHaveBeenCalled());
    expect(share.mock.calls[0][0].files).toHaveLength(2);
    expect(share.mock.calls[0][0].text).toContain("Linen kurta");
  });
  it("shows a retryable error instead of sharing an incomplete selection",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:false,json:async()=>({error:"Stock unavailable"})}));
    render(<ShareModal items={[item]} open onClose={()=>{}}/>);
    expect(await screen.findByText(/Could not load.*Linen kurta/)).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Open device share"})).toBeDisabled();
    expect(screen.getByRole("button",{name:"Retry loading photos"})).toBeInTheDocument();
  });
  it("updates generated fields while preserving a manually edited description",async()=>{
    render(<ShareModal items={[item]} open onClose={()=>{}}/>);
    const description=screen.getByLabelText("Description sent with this stock") as HTMLTextAreaElement;
    fireEvent.click(screen.getByLabelText("Include selling prices"));
    expect(description.value).not.toContain("890");
    fireEvent.click(screen.getByLabelText("Include available quantities"));
    expect(description.value).toContain("Available: 84 pcs");
    fireEvent.change(description,{target:{value:"My personal message"}});
    fireEvent.click(screen.getByLabelText("Include seller name"));
    expect(description.value).toBe("My personal message");
    fireEvent.click(screen.getByRole("button",{name:"Reset this stock description"}));
    expect(description.value).toContain("Linen kurta");
    expect(description.value).not.toContain("Mister Clothing");
    await waitFor(()=>expect(screen.getByRole("button",{name:"Open device share"})).toBeEnabled());
  });
  it("separates every selected stock with its own photos and editable description",async()=>{
    const second={...item,itemId:"stock-2",name:"Silk dupatta",sku:"G2W-DP-002",fabric:"Silk",colour:"Maroon"};
    vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
      if(url.startsWith("/api/stock/")&&!url.includes("/images/")){
        const selected=url.endsWith("stock-2")?second:item;
        return{ok:true,json:async()=>({item:{...selected,images:[{id:"photo-1",url:`/${selected.itemId}.jpg`,alt:`${selected.name} front`}]}})};
      }
      return{ok:true,blob:async()=>new Blob(["image"],{type:"image/jpeg"})};
    }));
    render(<ShareModal items={[item,second]} open onClose={()=>{}}/>);
    await screen.findByRole("heading",{name:"Silk dupatta"});
    expect(screen.getByRole("heading",{name:"Linen kurta"})).toBeInTheDocument();
    expect(screen.getAllByLabelText("Description sent with this stock")).toHaveLength(2);
    expect(screen.getByLabelText("Linen kurta photos")).toContainElement(screen.getByAltText("Linen kurta front"));
    expect(screen.getByLabelText("Silk dupatta photos")).toContainElement(screen.getByAltText("Silk dupatta front"));
    expect(document.querySelectorAll(".customer-share-stock")).toHaveLength(2);
  });
});
