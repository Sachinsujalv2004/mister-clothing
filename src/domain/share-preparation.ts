import {logShareEvent,shareErrorSummary,shareFileSummary} from "./share-diagnostics";
import {androidShareBridge,type AndroidShareGroup} from "./android-share";
export type SharePhoto={id:string;url:string;alt:string};
export type ShareItem={itemId:string;name:string;sku:string;description?:string;fabric:string;moq:number;price:number;quantity:number;coverUrl?:string;colour?:string;sizes?:string;images?:SharePhoto[]};
export type ShareOptions={includeSeller:boolean;includePrice:boolean;includeStock:boolean;sellerName:string};
export function buildCustomerDescription(items:ShareItem[],options:ShareOptions){const seller=options.includeSeller?`${options.sellerName}\n\n`:"";return seller+items.map(item=>[`${item.name} | ${item.sku}`,item.description||undefined,[item.fabric,item.colour].filter(Boolean).join(" · ")||undefined,item.sizes?`Sizes: ${item.sizes}`:undefined,`MOQ: ${item.moq} pcs`,options.includePrice?`Price: ₹${item.price.toLocaleString("en-IN")} / piece`:undefined,options.includeStock?`Available: ${item.quantity} pcs`:undefined].filter(Boolean).join("\n")).join("\n\n────────────\n\n");}
export async function copyShareText(text:string){await navigator.clipboard.writeText(text);}
export async function prepareNativeShare(text:string,title="Mister Clothing catalogue",files:File[]=[],groups?:AndroidShareGroup[]):Promise<"shared"|"opened"|"cancelled"|"unsupported">{
  const android=androidShareBridge();
  if(android){
    try{await android.share({text,title,files,groups});return "opened";}
    catch(error){if(error instanceof DOMException&&error.name==="AbortError")return "cancelled";throw error;}
  }
  const attemptId=`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,started=performance.now();
  const summary=shareFileSummary(files),payload=files.length>1?{text,files}:{title,text,...(files.length?{files}:{})};
  let stage="capability-check";
  logShareEvent("native-attempt",{attemptId,...summary,textLength:text.length,titleLength:"title" in payload?title.length:0,payloadFields:Object.keys(payload),secureContext:globalThis.isSecureContext,userAgent:navigator.userAgent,userActivation:{isActive:navigator.userActivation?.isActive,hasBeenActive:navigator.userActivation?.hasBeenActive},visibility:typeof document!=="undefined"?document.visibilityState:undefined,hasFocus:typeof document!=="undefined"?document.hasFocus():undefined,shareAvailable:typeof navigator.share==="function",canShareAvailable:typeof navigator.canShare==="function"});
  // Advisory only: canShare() does not reliably report Chromium's size limits.
  const warnings=[];
  if(files.length>10)warnings.push("Photo count exceeds Chromium's 10-file limit");
  if(summary.totalBytes>50*1024*1024)warnings.push("Total file bytes exceed Chromium's 50 MiB limit");
  if(text.length>120*1024)warnings.push("Description exceeds Chromium Android's 120 Ki character limit");
  if(warnings.length)logShareEvent("limit-warning",{attemptId,warnings,fileCount:files.length,totalBytes:summary.totalBytes,textLength:text.length},"warn");
  try{
    if(!navigator.share){logShareEvent("unsupported",{attemptId,reason:"navigator.share is unavailable"},"warn");return "unsupported";}
    const canShareFiles=!files.length||Boolean(navigator.canShare?.({files}));
    logShareEvent("capability-result",{attemptId,canShareFiles});
    if(!canShareFiles){logShareEvent("unsupported",{attemptId,reason:"navigator.canShare rejected the files"},"warn");return "unsupported";}
    stage="navigator.share";
    // No awaited preparation before this call: retain the button's activation.
    await navigator.share(payload);
    logShareEvent("native-completed",{attemptId,elapsedMs:Math.round(performance.now()-started)});return "shared";
  }catch(error){
    const cancelled=error instanceof DOMException&&error.name==="AbortError";
    logShareEvent(cancelled?"native-cancelled":"native-failed",{attemptId,stage,...shareErrorSummary(error),elapsedMs:Math.round(performance.now()-started),fileCount:files.length,totalBytes:summary.totalBytes,textLength:text.length},cancelled?"info":"error");
    if(cancelled)return "cancelled";throw error;
  }
}
