"use client";
/* eslint-disable @next/next/no-img-element -- private short-lived stock photos */
import {useEffect,useMemo,useState} from "react";
import {buildCustomerDescription,copyShareText,prepareNativeShare,type ShareItem} from "@/domain/share-preparation";
import {downloadShareFiles,loadSharePhotoFiles,loadShareSelection,prepareNativePhotoFiles,prepareShareFiles,printShareCatalogue,type PhotoOutput,type SharePhotoFile} from "@/domain/share-media";
import {Modal} from "./modal";
import {ImageIcon,LoaderCircle} from "./icons";
import {logShareEvent,shareFileSummary} from "@/domain/share-diagnostics";
import {androidShareBridge} from "@/domain/android-share";

export function ShareModal({items,open,onClose}:{items:ShareItem[];open:boolean;onClose:()=>void}){
  return open?<ShareSession key={items.map(item=>item.itemId).join(",")} items={items} onClose={onClose}/>:null;
}
function ShareSession({items,onClose}:{items:ShareItem[];onClose:()=>void}){
  const [selection]=useState(items);
  const [includeSeller,setSeller]=useState(true),[includePrice,setPrice]=useState(true),[includeStock,setStock]=useState(false);
  const [mode,setMode]=useState<PhotoOutput>("separate"),[editedDescriptions,setEditedDescriptions]=useState<Record<string,string>>({});
  const [loadedItems,setLoadedItems]=useState<ShareItem[]>(items),[photos,setPhotos]=useState<SharePhotoFile[]|null>(null);
  const [prepared,setPrepared]=useState<{key:string;files:File[]}|null>(null);
  const [nativeFiles,setNativeFiles]=useState<{key:string;files:File[]}|null>(null);
  const [loading,setLoading]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
  const options=useMemo(()=>({includeSeller,includePrice,includeStock,sellerName:"Mister Clothing"}),[includeSeller,includePrice,includeStock]);
  const outputKey=`${mode}:${includeSeller}:${includePrice}:${includeStock}`;
  const descriptionFor=(item:ShareItem)=>editedDescriptions[item.itemId]??buildCustomerDescription([item],options);
  const customerText=loadedItems.map(descriptionFor).join("\n\n────────────\n\n");
  const ready=!loading&&!error&&prepared?.key===outputKey;
  useEffect(()=>{
    const controller=new AbortController();
    logShareEvent("selection-loading",{stockCount:selection.length,retry});
    loadShareSelection(selection,controller.signal).then(async selection=>{
      if(controller.signal.aborted)return;
      setLoadedItems(selection);
      const files=await loadSharePhotoFiles(selection,controller.signal);
      if(!controller.signal.aborted){logShareEvent("photos-loaded",{stockCount:selection.length,photosPerStock:selection.map((item,index)=>({stockIndex:index+1,photoCount:item.images?.length||0})),...shareFileSummary(files.map(photo=>photo.file))});setPhotos(files);setLoading(false);}
    }).catch(error=>{if(!controller.signal.aborted){logShareEvent("selection-loading-failed",{stockCount:selection.length,errorName:error instanceof Error?error.name:"UnknownError"},"error");setError(error instanceof Error?error.message:"Could not load photos. Please retry.");setLoading(false);}});
    return()=>controller.abort();
  },[selection,retry]);
  useEffect(()=>{
    if(photos===null||loading)return;
    let active=true;
    logShareEvent("preparation-started",{mode,stockCount:loadedItems.length,input:shareFileSummary(photos.map(photo=>photo.file)),optimizationSkipped:photos.every(photo=>photo.file.size<=1_500_000)});
    Promise.all([prepareShareFiles(photos,mode,loadedItems,options),prepareNativePhotoFiles(photos)]).then(([files,shareFiles])=>{if(active){logShareEvent("preparation-completed",{mode,output:shareFileSummary(files),native:shareFileSummary(shareFiles)});setPrepared({key:outputKey,files});setNativeFiles({key:outputKey,files:shareFiles});setError("");}})
      .catch(error=>{if(active){logShareEvent("preparation-failed",{mode,photoCount:photos.length,errorName:error instanceof Error?error.name:"UnknownError"},"error");setError(error instanceof Error?error.message:"Could not prepare photos.");}});
    return()=>{active=false;};
  },[photos,mode,loadedItems,options,outputKey,loading]);
  async function copy(){
    try{await copyShareText(customerText);setMessage("Description copied.");}
    catch{setMessage("Could not access your clipboard. Select and copy the description manually.");}
  }
  function download(){
    if(!ready||!prepared)return;
    if(!prepared.files.length){setMessage("No photos have been uploaded for the selected stock.");return;}
    try{downloadShareFiles(prepared.files);setMessage(`${prepared.files.length} image download${prepared.files.length===1?"":"s"} started. Allow multiple downloads if your browser asks.`);}
    catch{setMessage("Could not download images. Please retry.");}
  }
  async function print(){
    if(!ready||!photos)return;
    setBusy(true);setMessage("");
    try{await printShareCatalogue(loadedItems,photos,options);}
    catch{setMessage("Could not open the print layout. Please retry.");}
    finally{setBusy(false);}
  }
  async function share(){
    if(!ready||!prepared){logShareEvent("click-not-ready",{ready,loading,hasError:Boolean(error),hasPrepared:Boolean(prepared)},"warn");return;}
    setBusy(true);setMessage("");
    try{
      const shareFiles=androidShareBridge()?prepared.files:nativeFiles?.key===outputKey?nativeFiles.files:prepared.files;
      const androidFiles=nativeFiles?.key===outputKey?nativeFiles.files:photos?.map(photo=>photo.file)||[];
      const androidGroups=androidShareBridge()?loadedItems.map(item=>({
        files:androidFiles.filter((_,index)=>photos?.[index]?.itemId===item.itemId),
        text:descriptionFor(item),
        title:`${item.name} | ${item.sku}`,
      })):undefined;
      logShareEvent("share-click",{stockCount:loadedItems.length,mode,fileSource:nativeFiles?.key===outputKey?"native-photos":"prepared-output",textLength:customerText.length,...shareFileSummary(shareFiles)});
      const result=await prepareNativeShare(customerText,"Mister Clothing catalogue",androidGroups?androidGroups.flatMap(group=>group.files):shareFiles,androidGroups);
      if(result==="unsupported")setMessage("This browser cannot share these image files. Download images and copy the description, then attach them in WhatsApp manually.");
      else if(result==="shared")setMessage("Share sheet completed. Check the chosen app to confirm delivery.");
      else if(result==="opened")setMessage(`Multi-share started for ${loadedItems.length} stock${loadedItems.length===1?"":"s"}. Return after each send to continue.`);
    }catch{setMessage("Could not open device sharing. Download the images and attach them manually, or try again.");}
    finally{setBusy(false);}
  }
  return <Modal open title="Prepare your share" eyebrow="READY FOR A CONVERSATION" onClose={onClose} className="customer-share-modal" footer={<>
    <div className="customer-share-actions">
      <button type="button" onClick={copy} disabled={busy}>Copy description</button>
      <button type="button" onClick={print} disabled={!ready||busy}>Print / save PDF</button>
      <button type="button" onClick={download} disabled={!ready||busy||!prepared?.files.length}>Download images</button>
      <button type="button" data-native-share-adapter="0.1" className="button primary" onClick={share} disabled={!ready||busy}><img src="/icons/whatsapp.svg" width={20} height={20} alt="" aria-hidden="true"/> Open device share</button>
    </div>
    <p className="customer-share-disclaimer">Choose WhatsApp and recipients in your device’s share sheet. If file sharing is unavailable, download images and attach them manually. Opening the share sheet does not confirm delivery.</p>
  </>}>
    <textarea id="customer-share-description" className="customer-share-combined-source" value={customerText} readOnly aria-hidden="true" tabIndex={-1}/>
    <div className="customer-share-layout">
      <section className="customer-share-stock-list" aria-label="Stocks prepared for sharing">
        {loadedItems.map((item,itemIndex)=><article className="customer-share-stock" key={item.itemId}>
          <header className="customer-share-stock-header">
            <span aria-hidden="true">{String(itemIndex+1).padStart(2,"0")}</span>
            <div><h3>{item.name}</h3><p>{item.sku} · {item.images?.length||0} photo{item.images?.length===1?"":"s"}</p></div>
          </header>
          <div className="customer-share-photos" aria-label={`${item.name} photos`}>
            {(item.images||[]).map((image,index)=><img key={`${item.itemId}-${image.id}`} src={image.url} alt={image.alt||`${item.name} photo ${index+1}`} title={`${item.name} · ${item.sku}`}/>)}
            {!loading&&!item.images?.length?<div className="share-no-photos"><ImageIcon size={24}/><span>No product photos uploaded</span></div>:null}
          </div>
          <label className="customer-stock-description">Description sent with this stock<textarea value={descriptionFor(item)} onChange={event=>setEditedDescriptions(current=>({...current,[item.itemId]:event.target.value}))}/></label>
          {editedDescriptions[item.itemId]!==undefined?<button type="button" className="share-reset-description" onClick={()=>setEditedDescriptions(current=>{const next={...current};delete next[item.itemId];return next;})}>Reset this stock description</button>:null}
        </article>)}
      </section>
      <section className="customer-share-controls" aria-label="Photo share options">
        <p className="customer-share-section-label">SHARE SETTINGS</p>
        <label className="customer-photo-output">Product details on photo shares<select value={mode} onChange={event=>{setMode(event.target.value as PhotoOutput);setMessage("");setError("");}}><option value="separate">Photos + separate description</option><option value="details">Product details printed on each photo</option><option value="collage">Combined customer sheets</option></select></label>
        <div className="customer-share-toggles">
          <label><input type="checkbox" checked={includePrice} onChange={event=>setPrice(event.target.checked)}/> Include selling prices</label>
          <label><input type="checkbox" checked={includeStock} onChange={event=>setStock(event.target.checked)}/> Include available quantities</label>
          <label><input type="checkbox" checked={includeSeller} onChange={event=>setSeller(event.target.checked)}/> Include seller name</label>
        </div>
        <p className="customer-share-help">Printed pictures use the stored item details and switches above. The editable message is separate. PDF opens a print layout; use your browser’s “Save as PDF”.</p>
        {!loading&&loadedItems.some(item=>!item.images?.length)&&loadedItems.some(item=>item.images?.length)?<p className="customer-share-help">No photos uploaded for: {loadedItems.filter(item=>!item.images?.length).map(item=>item.name).join(", ")}. Their details are included in the description and print layout.</p>:null}
        <p className="customer-share-help">Each numbered section becomes one multi-share step. Review its photos and description before opening WhatsApp.</p>
      </section>
    </div>
    {loading||(!ready&&!error)?<p className="share-loading" role="status"><LoaderCircle size={14} className="share-spinner"/> {loading?"Loading all selected stock photos…":"Optimising photos for device sharing…"}</p>:null}
    {error?<div className="share-feedback" role="alert"><p>{error}</p><button type="button" onClick={()=>{setLoading(true);setError("");setPhotos(null);setPrepared(null);setRetry(value=>value+1);}}>Retry loading photos</button></div>:null}
    {message?<p className="share-feedback" role="status">{message}</p>:null}
  </Modal>;
}
