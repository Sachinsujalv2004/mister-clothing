// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from "vitest";
import {printShareCatalogue} from "./share-media";
const item={itemId:"i",name:"Linen <script>unsafe()</script>",sku:"K-1",fabric:"Linen",moq:6,price:890,quantity:84};
describe("printable customer catalogue",()=>{
  afterEach(()=>{document.body.innerHTML="";document.body.className="";vi.restoreAllMocks();vi.unstubAllGlobals();});
  it("prints every photo, respects switches, and treats descriptions as text",async()=>{
    Object.defineProperty(HTMLImageElement.prototype,"decode",{configurable:true,value:vi.fn().mockResolvedValue(undefined)});
    vi.stubGlobal("URL",{createObjectURL:vi.fn().mockReturnValue("blob:photo"),revokeObjectURL:vi.fn()});
    const print=vi.spyOn(window,"print").mockImplementation(()=>{
      const output=document.querySelector(".share-print-document")!;
      expect(output.querySelectorAll("img")).toHaveLength(2);
      expect(output.querySelector("script")).toBeNull();
      expect(output.textContent).toContain("<script>unsafe()</script>");
      expect(output.textContent).toContain("Available: 84 pcs");
      expect(output.textContent).not.toContain("890");
      expect(output.textContent).not.toContain("Mister Clothing");
      window.dispatchEvent(new Event("afterprint"));
    });
    await printShareCatalogue([item],["front","back"].map(imageId=>({itemId:"i",imageId,file:new File(["image"],`${imageId}.jpg`,{type:"image/jpeg"})})),{includeSeller:false,includePrice:false,includeStock:true,sellerName:"Mister Clothing"});
    expect(print).toHaveBeenCalledOnce();
    expect(document.querySelector(".share-print-document")).toBeNull();
    expect(document.body.classList.contains("share-printing")).toBe(false);
  });
});
