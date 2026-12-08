import {afterEach,describe,expect,it,vi} from "vitest";import {buildCustomerDescription,prepareNativeShare} from "./share-preparation";
const item={itemId:"1",name:"Linen Shirt",sku:"L-1",description:"Soft linen",fabric:"Linen",moq:2,price:1200,quantity:6};
describe("customer share description",()=>{it("uses rupees and optional commercial fields",()=>{const text=buildCustomerDescription([item],{includeSeller:true,includePrice:true,includeStock:false,sellerName:"Mister Clothing"});expect(text).toContain("Mister Clothing");expect(text).toContain("₹1,200");expect(text).not.toContain("Available:");});it("omits seller and price when disabled",()=>{const text=buildCustomerDescription([item],{includeSeller:false,includePrice:false,includeStock:true,sellerName:"Hidden"});expect(text).not.toContain("Hidden");expect(text).not.toContain("₹");expect(text).toContain("Available: 6 pcs");});});
describe("device sharing",()=>{
  afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
  it("uses the APK bridge for 59 files without invoking browser sharing",async()=>{
    const android=vi.fn().mockResolvedValue("opened"),browser=vi.fn();
    vi.stubGlobal("window",{G2WAndroidShare:{version:"0.1",share:android}});
    vi.stubGlobal("navigator",{share:browser,canShare:()=>false});
    const files=Array.from({length:59},(_,i)=>new File(["photo"],`${i}.jpg`,{type:"image/jpeg"}));
    expect(await prepareNativeShare("Full edited description","Catalogue",files)).toBe("opened");
    expect(android).toHaveBeenCalledWith({text:"Full edited description",title:"Catalogue",files});
    expect(browser).not.toHaveBeenCalled();
  });
  it("logs count limits and native failures even when canShare accepts the files, without logging customer text",async()=>{
    const info=vi.spyOn(console,"info").mockImplementation(()=>{}),warn=vi.spyOn(console,"warn").mockImplementation(()=>{}),errorLog=vi.spyOn(console,"error").mockImplementation(()=>{});
    const error=new DOMException("Permission denied","NotAllowedError"),share=vi.fn().mockRejectedValue(error);
    vi.stubGlobal("navigator",{share,canShare:()=>true,userActivation:{isActive:true}});
    const files=Array.from({length:11},()=>new File(["photo"],"private-product.jpg",{type:"image/jpeg"}));
    await expect(prepareNativeShare("private customer description","private title",files)).rejects.toBe(error);
    expect(warn).toHaveBeenCalledWith("[G2W share] limit-warning",expect.objectContaining({fileCount:11,totalBytes:55}));
    expect(errorLog).toHaveBeenCalledWith("[G2W share] native-failed",expect.objectContaining({stage:"navigator.share",name:"NotAllowedError",message:"Permission denied",fileCount:11}));
    const logs=JSON.stringify([info.mock.calls,warn.mock.calls,errorLog.mock.calls]);
    expect(logs).not.toContain("private customer description");expect(logs).not.toContain("private-product");expect(logs).not.toContain("private title");
    expect(share).toHaveBeenCalledTimes(1);
  });
  it("passes image files to the native share sheet",async()=>{
    const share=vi.fn().mockResolvedValue(undefined),files=[new File(["image"],"kurta.jpg",{type:"image/jpeg"})];
    vi.stubGlobal("navigator",{share,canShare:()=>true});
    expect(await prepareNativeShare("Customer text","Catalogue",files)).toBe("shared");
    expect(share).toHaveBeenCalledWith({title:"Catalogue",text:"Customer text",files});
  });
  it("keeps cancelled sharing distinct from an unsupported device",async()=>{
    vi.stubGlobal("navigator",{share:vi.fn().mockRejectedValue(new DOMException("Cancelled","AbortError"))});
    expect(await prepareNativeShare("Text")).toBe("cancelled");
  });
  it("does not silently drop photos on devices without file sharing",async()=>{
    const share=vi.fn();vi.stubGlobal("navigator",{share,canShare:()=>false});
    expect(await prepareNativeShare("Text","Catalogue",[new File(["image"],"photo.jpg",{type:"image/jpeg"})])).toBe("unsupported");
    expect(share).not.toHaveBeenCalled();
  });
  it("does not open partial share sheets when the whole selection is unsupported",async()=>{
    const share=vi.fn().mockResolvedValue(undefined),files=Array.from({length:5},(_,index)=>new File(["image"],`${index}.jpg`,{type:"image/jpeg"}));
    vi.stubGlobal("navigator",{share,canShare:({files}:{files:File[]})=>files.length<=2});
    expect(await prepareNativeShare("Text","Catalogue",files)).toBe("unsupported");
    expect(share).not.toHaveBeenCalled();
  });
});
