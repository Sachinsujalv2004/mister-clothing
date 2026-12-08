import {afterEach,describe,expect,it,vi} from "vitest";
import {loadShareSelection,loadSharePhotoFiles,prepareShareFiles} from "./share-media";
const item={itemId:"i",name:"Kurta",sku:"K-1",fabric:"Linen",moq:6,price:890,quantity:84};
describe("share photo preparation",()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it("keeps all photos in stock selection order",async()=>{
    vi.stubGlobal("fetch",vi.fn(async(url:string)=>({ok:true,json:async()=>({item:{...item,images:url.endsWith("i")?[{id:"front",url:"/front"},{id:"back",url:"/back"}]:[{id:"extra",url:"/extra"}]}})})));
    const selection=await loadShareSelection([item,{...item,itemId:"j"}],new AbortController().signal);
    expect(selection.map(item=>item.images?.map(image=>image.id))).toEqual([["front","back"],["extra"]]);
  });
  it("downloads authenticated image routes and preserves image formats",async()=>{
    const fetch=vi.fn().mockResolvedValue({ok:true,blob:async()=>new Blob(["image"],{type:"image/png"})});vi.stubGlobal("fetch",fetch);
    const photos=await loadSharePhotoFiles([{...item,images:[{id:"front",url:"https://private-url",alt:"Front"}]}],new AbortController().signal);
    expect(fetch.mock.calls[0][0]).toBe("/api/stock/i/images/front");
    expect(photos[0].file.name).toBe("K-1-front.png");
    expect(photos[0].file.type).toBe("image/png");
    expect(photos[0].file.size).toBe(5);
  });
  it("never treats a partial image download as a ready share",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:false}));
    await expect(loadSharePhotoFiles([{...item,images:[{id:"front",url:"/front",alt:"Front"}]}],new AbortController().signal)).rejects.toThrow(/Could not download/);
  });
  it("separate photo output keeps the original file intact",async()=>{
    const file=new File(["original"],"photo.jpg",{type:"image/jpeg"});
    expect(await prepareShareFiles([{itemId:"i",imageId:"front",file}],"separate",[item],{includeSeller:true,includePrice:true,includeStock:false,sellerName:"Mister Clothing"})).toEqual([file]);
  });
});
