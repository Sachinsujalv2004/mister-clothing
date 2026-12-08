import {readFileSync} from "node:fs";
import {JSDOM} from "jsdom";
import {describe,expect,it} from "vitest";

const script=readFileSync(new URL("../../android/app/src/main/assets/native-share.js",import.meta.url),"utf8");
function harness(origin="https://mister-clothing.vercel.app"){
  const dom=new JSDOM("<!doctype html><body></body>",{url:origin,runScripts:"outside-only"});
  const requests:Record<string,unknown>[]=[];
  const transport={onmessage:undefined as undefined|((event:{data:string})=>void),postMessage:(raw:string)=>{
    const request=JSON.parse(raw);requests.push(request);
    queueMicrotask(()=>transport.onmessage?.({data:JSON.stringify({id:request.id,ok:true,result:request.command==="finish"?"opened":"ok"})}));
  }};
  Object.assign(dom.window,{G2WNativeTransport:transport,Blob,File});
  dom.window.HTMLCanvasElement.prototype.getContext=()=>({fillStyle:"",strokeStyle:"",lineWidth:0,textAlign:"",font:"",fillRect(){},strokeRect(){},fillText(){},measureText(value:string){return{width:value.length*16};}} as unknown as CanvasRenderingContext2D);
  dom.window.HTMLCanvasElement.prototype.toDataURL=()=>"data:image/jpeg;base64,Y2FyZA==";
  Object.defineProperty(dom.window.navigator,"userActivation",{value:{isActive:true}});
  dom.window.eval(script);
  const bridge=dom.window.G2WAndroidShare;
  return{dom,bridge,requests};
}
describe("APK native sharing adapter",()=>{
  it.each([1,10,11,59])("transfers all %i photos in order and preserves the full description",async count=>{
    const{dom,bridge,requests}=harness();
    try{
      const files=Array.from({length:count},(_,index)=>new File([new Uint8Array([index,1,2])],`${index}.jpg`,{type:"image/jpeg"}));
      await expect(bridge!.share({files,text:"Full description ₹890"})).resolves.toBe("opened");
      expect(requests.filter(item=>item.command==="file").map(item=>item.index)).toEqual(Array.from({length:count},(_,i)=>i));
      expect(requests.filter(item=>item.command==="endFile")).toHaveLength(count);
      expect(requests[0]).toMatchObject({command:"begin",count,bytes:count*3,text:"Full description ₹890"});
      expect(requests.at(-1)).toMatchObject({command:"finish"});
    }finally{dom.window.close();}
  });
  it("streams large files in acknowledged chunks",async()=>{
    const{dom,bridge,requests}=harness();
    try{
      await bridge!.share({files:[new File([new Uint8Array(192*1024+5)],"large.png",{type:"image/png"})],text:"Text"});
      expect(requests.filter(item=>item.command==="chunk").map(item=>item.offset)).toEqual([0,192*1024]);
    }finally{dom.window.close();}
  });
  it("preserves each stock as a separate Android share",async()=>{
    const{dom,bridge,requests}=harness();
    try{
      const first=[new File(["a"],"a-1.jpg",{type:"image/jpeg"}),new File(["b"],"a-2.jpg",{type:"image/jpeg"})];
      const second=[new File(["c"],"b-1.jpg",{type:"image/jpeg"})];
      await bridge!.share({files:[...first,...second],text:"Combined",groups:[{files:first,text:"Stock A description"},{files:second,text:"Stock B description"}]});
      expect(requests[0]).toMatchObject({command:"begin",count:3,text:"Combined",groups:[
        {start:0,count:2,text:"Stock A description"},
        {start:2,count:1,text:"Stock B description"},
      ]});
    }finally{dom.window.close();}
  });
  it("does not install the bridge on another origin",()=>{
    const{dom,bridge}=harness("https://other.example");expect(bridge).toBeUndefined();dom.window.close();
  });
  it("uses the deployed portal's chosen output without downloading photos",async()=>{
    const{dom,requests}=harness();
    try{
      const w=dom.window,canvasOutput=new File(["rendered-details"],"details.jpg",{type:"image/jpeg"});
      let anchorClicks=0;
      w.URL.createObjectURL=()=>"blob:prepared";w.URL.revokeObjectURL=()=>{};
      w.HTMLAnchorElement.prototype.click=()=>{anchorClicks++;};
      w.document.body.innerHTML='<section class="customer-share-modal"><div class="modal-body"></div><textarea id="customer-share-description">Edited caption</textarea><button id="download">Download images</button><button id="share">Open device share</button></section>';
      w.document.getElementById("download")!.onclick=()=>{
        const anchor=w.document.createElement("a");anchor.href=w.URL.createObjectURL(canvasOutput);anchor.download="details.jpg";anchor.click();
      };
      (w.document.getElementById("share") as HTMLButtonElement).click();
      await new Promise(resolve=>setTimeout(resolve,20));
      expect(anchorClicks).toBe(0);
      expect(requests[0]).toMatchObject({command:"begin",count:1,bytes:canvasOutput.size,text:"Edited caption"});
      expect(requests.at(-1)?.command).toBe("finish");
    }finally{dom.window.close();}
  });
  it("turns deployed portal stock sections into separate shares",async()=>{
    const{dom,requests}=harness();
    try{
      const w=dom.window,outputs=[new File(["a"],"a-1.jpg",{type:"image/jpeg"}),new File(["b"],"a-2.jpg",{type:"image/jpeg"}),new File(["c"],"b-1.jpg",{type:"image/jpeg"})];
      let output=0;
      w.URL.createObjectURL=()=>`blob:${output}`;w.URL.revokeObjectURL=()=>{};
      w.HTMLCanvasElement.prototype.getContext=()=>({fillStyle:"",strokeStyle:"",lineWidth:0,textAlign:"",font:"",fillRect(){},strokeRect(){},fillText(){},measureText(value:string){return{width:value.length*16};}} as unknown as CanvasRenderingContext2D);
      w.HTMLCanvasElement.prototype.toDataURL=()=>"data:image/jpeg;base64,Y2FyZA==";
      w.HTMLAnchorElement.prototype.click=function(){output++;};
      w.document.body.innerHTML='<section class="customer-share-modal"><div class="modal-body"></div><div class="customer-share-photos"><img title="Stock A · A-1"><img title="Stock A · A-1"><img title="Stock B · B-1"></div><label class="customer-photo-output"><select><option value="separate" selected>Separate</option></select></label><textarea id="customer-share-description">Stock A | A-1\nMOQ: 1\n\n────────────\n\nStock B | B-1\nMOQ: 1</textarea><button id="download">Download images</button><button id="share">Open device share</button></section>';
      w.document.getElementById("download")!.onclick=()=>outputs.forEach(file=>{const anchor=w.document.createElement("a");anchor.href=w.URL.createObjectURL(file);anchor.download=file.name;anchor.click();});
      (w.document.getElementById("share") as HTMLButtonElement).click();
      await new Promise(resolve=>setTimeout(resolve,30));
      expect(requests[0]).toMatchObject({command:"begin",count:3,text:"Stock A | A-1\nMOQ: 1\n\n────────────\n\nStock B | B-1\nMOQ: 1",groups:[
        {start:0,count:2,text:"Stock A | A-1\nMOQ: 1"},
        {start:2,count:1,text:"Stock B | B-1\nMOQ: 1"},
      ]});
      expect(requests.filter(item=>item.command==="file")).toHaveLength(3);
    }finally{dom.window.close();}
  });
});
