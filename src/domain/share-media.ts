import {buildCustomerDescription,type ShareItem,type ShareOptions} from "./share-preparation";
export type PhotoOutput="separate"|"details"|"collage";
export type SharePhotoFile={itemId:string;imageId:string;file:File};
const safeName=(value:string)=>value.replace(/[^a-zA-Z0-9_-]/g,"_").slice(0,80)||"stock";

async function mapLimited<T,R>(values:T[],operation:(value:T)=>Promise<R>):Promise<R[]>{
  const results=new Array<R>(values.length);let next=0;
  await Promise.all(Array.from({length:Math.min(4,values.length)},async()=>{while(next<values.length){const index=next++;results[index]=await operation(values[index]);}}));
  return results;
}
export async function loadShareSelection(items:ShareItem[],signal:AbortSignal){
  return mapLimited(items,async item=>{
    const response=await fetch(`/api/stock/${encodeURIComponent(item.itemId)}`,{signal,cache:"no-store"});
    if(!response.ok)throw new Error(`Could not load ${item.name}. Please retry loading photos.`);
    const body=await response.json();
    if(!body.item)throw new Error(`Could not load ${item.name}. Please retry loading photos.`);
    return {...item,...body.item,itemId:item.itemId,images:body.item.images||[]} as ShareItem;
  });
}
export async function loadSharePhotoFiles(items:ShareItem[],signal:AbortSignal){
  return mapLimited(items.flatMap(item=>(item.images||[]).map(image=>({item,image}))),async({item,image})=>{
    const response=await fetch(`/api/stock/${encodeURIComponent(item.itemId)}/images/${encodeURIComponent(image.id)}`,{signal,cache:"no-store"});
    if(!response.ok)throw new Error(`Could not download a photo of ${item.name}. Please retry loading photos.`);
    const blob=await response.blob();
    if(!["image/jpeg","image/png","image/webp"].includes(blob.type))throw new Error(`A photo of ${item.name} has an unsupported format.`);
    const extension=blob.type==="image/png"?"png":blob.type==="image/webp"?"webp":"jpg";
    return{itemId:item.itemId,imageId:image.id,file:new File([blob],`${safeName(item.sku)}-${safeName(image.id)}.${extension}`,{type:blob.type})};
  });
}
async function decodePhoto(file:File){
  const url=URL.createObjectURL(file),image=new Image();
  try{image.src=url;await image.decode();return image;}finally{URL.revokeObjectURL(url);}
}
function wrapText(context:CanvasRenderingContext2D,text:string,width:number){
  const lines:string[]=[];
  for(const paragraph of text.split("\n")){
    let line="";
    for(const character of paragraph){if(context.measureText(line+character).width>width&&line){lines.push(line);line="";}line+=character;}
    lines.push(line);
  }
  return lines;
}
function canvasFile(canvas:HTMLCanvasElement,name:string):Promise<File>{
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],name,{type:"image/jpeg"})):reject(new Error("Could not prepare the image output.")),"image/jpeg",.92));
}
export async function prepareShareFiles(photos:SharePhotoFile[],mode:PhotoOutput,items:ShareItem[],options:ShareOptions):Promise<File[]>{
  if(mode==="separate")return photos.map(photo=>photo.file);
  const decorated:File[]=[];
  for(const photo of photos){
    const item=items.find(item=>item.itemId===photo.itemId)!;
    const image=await decodePhoto(photo.file),canvas=document.createElement("canvas"),context=canvas.getContext("2d");
    if(!context)throw new Error("This browser cannot prepare detailed photo shares. Choose separate photos.");
    context.font="24px sans-serif";
    const lines=wrapText(context,buildCustomerDescription([item],options),1080);
    canvas.width=1200;canvas.height=1040+lines.length*34+50;
    context.fillStyle="#fdfcf9";context.fillRect(0,0,canvas.width,canvas.height);
    const scale=Math.min(1080/image.naturalWidth,940/image.naturalHeight);
    context.drawImage(image,(1200-image.naturalWidth*scale)/2,40+(940-image.naturalHeight*scale)/2,image.naturalWidth*scale,image.naturalHeight*scale);
    context.fillStyle="#273a36";context.font="24px sans-serif";
    lines.forEach((line,index)=>context.fillText(line,60,1040+index*34));
    decorated.push(await canvasFile(canvas,`${safeName(item.sku)}-${safeName(photo.imageId)}-details.jpg`));
    canvas.width=canvas.height=1;
  }
  if(mode==="details")return decorated;
  const sheets:File[]=[];
  for(let offset=0;offset<decorated.length;offset+=4){
    const group=await Promise.all(decorated.slice(offset,offset+4).map(decodePhoto));
    const canvas=document.createElement("canvas"),context=canvas.getContext("2d");
    if(!context)throw new Error("This browser cannot prepare a combined sheet. Choose separate photos.");
    const cellHeight=Math.max(...group.map(image=>Math.ceil(image.naturalHeight/2)));
    canvas.width=1240;canvas.height=40+Math.ceil(group.length/2)*(cellHeight+20);
    context.fillStyle="#fdfcf9";context.fillRect(0,0,canvas.width,canvas.height);
    group.forEach((image,index)=>context.drawImage(image,20+(index%2)*610,20+Math.floor(index/2)*(cellHeight+20),600,image.naturalHeight/2));
    sheets.push(await canvasFile(canvas,`mister-customer-sheet-${sheets.length+1}.jpg`));canvas.width=canvas.height=1;
  }
  return sheets;
}
export async function prepareNativePhotoFiles(photos:SharePhotoFile[]):Promise<File[]>{
  if(photos.every(photo=>photo.file.size<=1_500_000))return photos.map(photo=>photo.file);
  return mapLimited(photos,async photo=>{const image=await decodePhoto(photo.file),scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const context=canvas.getContext("2d");if(!context)throw new Error("This browser cannot optimise photos for sharing.");context.fillStyle="#fff";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);const file=await new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],`${photo.file.name.replace(/\.[^.]+$/,"")}.jpg`,{type:"image/jpeg"})):reject(new Error("Could not optimise a photo for sharing.")),"image/jpeg",.82));canvas.width=canvas.height=1;return file;});
}
async function textCard(name:string,text:string,kind:"description"|"separator"){
  const canvas=document.createElement("canvas"),context=canvas.getContext("2d");
  if(!context)throw new Error("This browser cannot prepare stock separators.");
  canvas.width=1200;canvas.height=kind==="description"?1200:600;
  context.fillStyle="#f8f4e8";context.fillRect(0,0,canvas.width,canvas.height);
  context.strokeStyle="#c9a45c";context.lineWidth=8;context.strokeRect(28,28,canvas.width-56,canvas.height-56);
  context.fillStyle="#1f5537";context.textAlign="center";context.font="700 46px sans-serif";
  context.fillText(kind==="description"?"MISTER CLOTHING":"NEXT STOCK",canvas.width/2,100);
  context.textAlign="left";context.font=kind==="description"?"32px sans-serif":"700 48px sans-serif";
  const lines=wrapText(context,text,canvas.width-160),lineHeight=kind==="description"?48:68;
  const blockHeight=lines.length*lineHeight,start=Math.max(170,(canvas.height-blockHeight)/2);
  lines.forEach((line,index)=>context.fillText(line,80,start+index*lineHeight));
  const file=await canvasFile(canvas,name);canvas.width=canvas.height=1;return file;
}
export async function prepareNativeAlbumFiles(photos:SharePhotoFile[],files:File[],items:ShareItem[],options:ShareOptions){
  const output:File[]=[];
  for(let itemIndex=0;itemIndex<items.length;itemIndex++){
    const item=items[itemIndex],indexes=photos.map((photo,index)=>photo.itemId===item.itemId?index:-1).filter(index=>index>=0);
    if(!indexes.length)continue;
    output.push(await textCard(`${safeName(item.sku)}-description.jpg`,buildCustomerDescription([item],options),"description"));
    output.push(...indexes.map(index=>files[index]));
    const next=items.slice(itemIndex+1).find(candidate=>photos.some(photo=>photo.itemId===candidate.itemId));
    if(next)output.push(await textCard(`${safeName(item.sku)}-separator.jpg`,`End of ${item.sku}\nNext: ${next.name} | ${next.sku}`,"separator"));
  }
  return output;
}
export function downloadShareFiles(files:File[]){
  for(const file of files){const url=URL.createObjectURL(file),link=document.createElement("a");link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
export async function printShareCatalogue(items:ShareItem[],photos:SharePhotoFile[],options:ShareOptions){
  document.querySelector(".share-print-document")?.remove();
  const output=document.createElement("main");output.className="share-print-document";
  const urls:string[]=[];
  for(const item of items){
    const section=document.createElement("section"),description=document.createElement("p");
    description.textContent=buildCustomerDescription([item],options);section.append(description);
    const gallery=document.createElement("div");gallery.className="share-print-photos";
    for(const photo of photos.filter(photo=>photo.itemId===item.itemId)){const image=document.createElement("img");image.src=URL.createObjectURL(photo.file);urls.push(image.src);image.alt=item.name;gallery.append(image);}
    section.append(gallery);output.append(section);
  }
  const cleanup=()=>{output.remove();urls.forEach(url=>URL.revokeObjectURL(url));document.body.classList.remove("share-printing");};
  document.body.append(output);
  try{await Promise.all(Array.from(output.querySelectorAll("img"),image=>image.decode()));document.body.classList.add("share-printing");window.addEventListener("afterprint",cleanup,{once:true});window.print();}
  catch(error){window.removeEventListener("afterprint",cleanup);cleanup();throw error;}
}
