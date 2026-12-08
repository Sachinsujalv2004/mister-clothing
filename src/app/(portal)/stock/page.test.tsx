import {beforeEach,describe,expect,it,vi} from "vitest";
const {getStock,signImageRead,listStock,listStockByTag,getCatalogue,resolveCollectionItems}=vi.hoisted(()=>({getStock:vi.fn(),signImageRead:vi.fn(),listStock:vi.fn(),listStockByTag:vi.fn(),getCatalogue:vi.fn(),resolveCollectionItems:vi.fn()}));
vi.mock("@/auth/session",()=>({requireSession:async()=>({workspaceId:"w",role:"owner"})}));
vi.mock("@/repositories/inventory",()=>({getStock,listStock,listStockByTag}));
vi.mock("@/repositories/catalogues",()=>({listCatalogues:async()=>[],getCatalogue}));
vi.mock("@/repositories/collections",()=>({resolveCollectionItems}));
vi.mock("@/aws/s3/uploads",()=>({signImageRead}));
vi.mock("@/components/stock-library-client",()=>({StockLibraryClient:()=>null}));
import StockPage from "./page";
describe("stock card photos",()=>{
  beforeEach(()=>{vi.resetAllMocks();signImageRead.mockImplementation(async key=>`signed:${key}`);listStock.mockResolvedValue([{itemId:"i",name:"Linen"}]);});
  it("shows a processed photo even when the card projection has no cover key",async()=>{
    getStock.mockResolvedValue([{entity:"image",status:"ready",displayKey:"private/display.jpg"}]);
    const page=await StockPage();
    expect(page?.props.items[0].coverUrl).toBe("signed:private/display.jpg");
  });
  it("does not display quarantined or unfinished images",async()=>{
    getStock.mockResolvedValue([{entity:"image",status:"processing",displayKey:"quarantine/source"}]);
    const page=await StockPage();
    expect(page?.props.items[0].coverUrl).toBeUndefined();
    expect(signImageRead).not.toHaveBeenCalled();
  });
  it("keeps existing cover images without an extra inventory read",async()=>{
    listStock.mockResolvedValue([{itemId:"i",coverImageKey:"private/cover.jpg"}]);
    const page=await StockPage();
    expect(page?.props.items[0].coverUrl).toBe("signed:private/cover.jpg");
    expect(getStock).not.toHaveBeenCalled();
  });
  it("shows all stock for a clicked tag rather than filtering just the first library page",async()=>{
    listStockByTag.mockResolvedValue(Array.from({length:30},(_,i)=>({itemId:String(i),tags:["Summer"],coverImageKey:`photo-${i}`})));
    const page=await StockPage({searchParams:Promise.resolve({tag:"summer"})});
    const library=page?.props.children[1];
    expect(library.props.items).toHaveLength(30);
    expect(listStockByTag).toHaveBeenCalledWith("w","summer");
    expect(listStock).not.toHaveBeenCalled();
  });
  it("opens collection members and keeps workspace scoping",async()=>{
    resolveCollectionItems.mockResolvedValue({name:"Summer selection",items:["a","b"]});
    getStock.mockImplementation(async(_workspace,id)=>[{entity:"item",name:id,sku:id,tags:[]}]);
    const page=await StockPage({searchParams:Promise.resolve({collection:"summer"})});
    expect(page?.props.children[1].props.items.map(item=>item.itemId)).toEqual(["a","b"]);
    expect(resolveCollectionItems).toHaveBeenCalledWith("w","summer");
  });
  it("preselects a catalogue's stock in the saved order",async()=>{
    getCatalogue.mockResolvedValue({title:"Summer",entries:[{itemId:"b"},{itemId:"a"}]});
    getStock.mockImplementation(async(_workspace,id)=>[{entity:"item",name:id,sku:id,tags:[]}]);
    const page=await StockPage({searchParams:Promise.resolve({catalogue:"summer",select:"1"})});
    expect(page?.props.children[1].props.initialSelectedIds).toEqual(["b","a"]);
    expect(page?.props.children[1].props.items.map(item=>item.itemId)).toEqual(["b","a"]);
  });
});
