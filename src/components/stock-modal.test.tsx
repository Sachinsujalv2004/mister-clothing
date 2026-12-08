// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StockModal } from "./stock-modal";
const item = {id:"1",version:1,name:"Linen",sku:"L-1",brand:"Mister",category:"Shirts",fabric:"",description:"",moq:1,price:1200,quantity:5,tags:[],variants:[]};
describe("StockModal", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("shows Brand in the main fields without expanding a section",()=>{
    render(<StockModal open mode="add" role="owner" onClose={()=>{}} onSaved={()=>{}}/>);
    expect(screen.getByLabelText("Brand").closest("details")).toBeNull();
  });
  it("creates stock and stays open for photo upload", async () => {
    const fetch = vi.fn().mockResolvedValue({ok:true,json:async()=>({item:{...item,id:"new-id"}})});
    vi.stubGlobal("fetch", fetch);
    render(<StockModal open mode="add" role="owner" onClose={()=>{}} onSaved={()=>{}}/>);
    fireEvent.change(screen.getByLabelText("Item name"), {target:{value:"Linen"}});
    fireEvent.change(screen.getByLabelText("SKU / style code"), {target:{value:"L-1"}});
    fireEvent.change(screen.getByLabelText("Category"), {target:{value:"Shirts"}});
    fireEvent.change(screen.getByLabelText("Selling price (₹)"), {target:{value:"1200"}});
    fireEvent.change(screen.getByLabelText("Available pieces"), {target:{value:"5"}});
    fireEvent.click(screen.getByRole("button", {name:"Save item"}));
    await waitFor(()=>expect(screen.getByText(/Stock saved/)).toBeInTheDocument());
    expect(screen.getByLabelText("Upload photos")).toBeInTheDocument();
    const saveCall=fetch.mock.calls.find(call=>call[1]?.method==="POST")!;expect(JSON.parse(saveCall[1].body)).toMatchObject({styleQuantity:5,category:"Shirts",price:1200});
  });
  it("keeps sales view read-only", () => {
    render(<StockModal open mode="view" role="salesperson" initialItem={item} onClose={()=>{}} onSaved={()=>{}}/>);
    expect(screen.queryByRole("button",{name:"Save item"})).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Linen")).toBeDisabled();
    expect(screen.queryByRole("button",{name:"Delete stock"})).not.toBeInTheDocument();
  });
  it("lets managers delete stock after confirmation",async()=>{
    vi.spyOn(window,"confirm").mockReturnValue(true);const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ok:true})});vi.stubGlobal("fetch",fetch);const saved=vi.fn(),close=vi.fn();
    render(<StockModal open mode="edit" role="manager" initialItem={item} onClose={close} onSaved={saved}/>);
    fireEvent.click(screen.getByRole("button",{name:"Delete stock"}));
    await waitFor(()=>expect(close).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith("/api/stock/1",expect.objectContaining({method:"DELETE",body:JSON.stringify({expectedVersion:1})}));
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({archived:true}));
  });
  it("lists available categories and lets owners create and assign a new one",async()=>{
    const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({categories:["Shirts","Jackets"]})});vi.stubGlobal("fetch",fetch);
    render(<StockModal open mode="edit" role="owner" initialItem={item} onClose={()=>{}} onSaved={()=>{}}/>);
    await waitFor(()=>expect(screen.getByRole("option",{name:"Jackets"})).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Category"),{target:{value:"__new__"}});
    fireEvent.change(screen.getByLabelText("New category name"),{target:{value:"Outerwear"}});
    expect(screen.getByLabelText("New category name")).toHaveValue("Outerwear");
  });
  it("lets managers persist a new photo order",async()=>{
    const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ok:true})});vi.stubGlobal("fetch",fetch);
    const saved=vi.fn();const images=[{id:"front",url:"/front.jpg",alt:"Front"},{id:"back",url:"/back.jpg",alt:"Back"}];
    render(<StockModal open mode="edit" role="manager" initialItem={{...item,images}} onClose={()=>{}} onSaved={saved}/>);
    const first=screen.getByRole("button",{name:/Show image 1/}),second=screen.getByRole("button",{name:/Show image 2/}),dataTransfer={effectAllowed:"",dropEffect:""};
    fireEvent.dragStart(second,{dataTransfer});fireEvent.dragEnter(first,{dataTransfer});fireEvent.dragOver(first,{dataTransfer});fireEvent.drop(first,{dataTransfer});
    await waitFor(()=>expect(saved).toHaveBeenCalled());
    expect(fetch).toHaveBeenCalledWith("/api/stock/1/images",expect.objectContaining({method:"PATCH",body:JSON.stringify({imageIds:["back","front"]})}));
  });
  it("deletes the clicked thumbnail's photo while another photo is displayed", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const fetch = vi.fn().mockResolvedValue({ok:true,json:async()=>({categories:[]})});
    vi.stubGlobal("fetch", fetch);
    const saved = vi.fn();
    const front = {id:"front",url:"/front.jpg",alt:"Front"};
    const back = {id:"back",url:"/back.jpg",alt:"Back"};
    render(<StockModal open mode="edit" role="manager" initialItem={{...item,images:[front,back]}} onClose={()=>{}} onSaved={saved}/>);
    expect(screen.getByRole("img",{name:"Front"})).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Delete photo 1"})).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Delete photo 2"}));
    expect(fetch).not.toHaveBeenCalledWith("/api/stock/1/images/back", {method:"DELETE"});
    fireEvent.click(screen.getByRole("button",{name:"Delete photo 2"}));
    await waitFor(()=>expect(saved).toHaveBeenCalledWith(expect.objectContaining({images:[front]})));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledWith("/api/stock/1/images/back", {method:"DELETE"});
    expect(fetch.mock.calls.filter(([, options]) => options?.method === "DELETE")).toEqual([
      ["/api/stock/1/images/back", {method:"DELETE"}],
    ]);
    expect(screen.getByRole("img",{name:"Front"})).toBeInTheDocument();
    expect(screen.getByRole("heading",{name:"Product photos"})).toHaveFocus();
  });
  it("preserves existing variants and submits edited quantities", async () => {
    const variant={id:"019a58b6-b000-7000-8000-000000000001",colour:"Sage",size:"M",quantity:5,price:1200};
    const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({item:{...item,version:2,quantity:9}})});
    vi.stubGlobal("fetch",fetch);
    const close=vi.fn();
    render(<StockModal open mode="edit" role="owner" initialItem={{...item,variants:[variant]}} onClose={close} onSaved={()=>{}}/>);
    fireEvent.change(screen.getByLabelText("Colour / size quantities"),{target:{value:"Sage | M | 9"}});
    expect(screen.getByLabelText("Available pieces")).toHaveValue(9);
    fireEvent.click(screen.getByRole("button",{name:"Save item"}));
    await waitFor(()=>expect(close).toHaveBeenCalled());
    const saveCall=fetch.mock.calls.find(call=>call[1]?.method==="PATCH")!;expect(JSON.parse(saveCall[1].body)).toMatchObject({expectedVersion:1,variants:[{...variant,quantity:9}]});
  });
});
