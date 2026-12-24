import { validatePdfBytes } from './pdf';
import { createZip } from './splitPdf';
export const PDFTOJPG_MAX_BYTES = 25*1024*1024;
export const PDFTOJPG_MAX_PAGES = 200;
export type ImageFormat='jpg'|'png';
export interface ConvertedImage{name:string;data:Uint8Array;width:number;height:number;page:number}
export interface PdfToJpgResult{images:ConvertedImage[];zipData:Uint8Array|null;zipName:string;format:ImageFormat}
export const baseName=(name:string)=>name.replace(/\.pdf$/i,'').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')||'document';
export function imageName(source:string,page:number,format:ImageFormat){return `${baseName(source)}-page-${page}.${format}`}
export function scaleForDpi(dpi:number){if(![72,150,300].includes(dpi)) throw new Error('Choose 72, 150 or 300 DPI.');return dpi/72}
async function load(name:string,bytes:Uint8Array){
 const v=validatePdfBytes(bytes,PDFTOJPG_MAX_BYTES); if(!v.valid) throw new Error(`${name}: ${v.error||'Not a valid PDF file.'}`);
 const pdfjs=await import('pdfjs-dist'); const {default:workerUrl}=await import('pdfjs-dist/build/pdf.worker.min.mjs?url'); pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
 try{return await pdfjs.getDocument({data:bytes.slice(),useSystemFonts:true}).promise}catch{throw new Error(`${name}: this PDF is damaged or password-protected and cannot be converted. Remove the password first, then try again.`)}
}
export async function inspectPdfForJpg(name:string,bytes:Uint8Array){const doc=await load(name,bytes);const n=doc.numPages;await doc.loadingTask.destroy();if(n===0)throw new Error(`${name}: this PDF has no pages.`);if(n>PDFTOJPG_MAX_PAGES)throw new Error(`${name}: this PDF has ${n} pages. PDF to JPG supports up to ${PDFTOJPG_MAX_PAGES} pages at a time.`);return{pageCount:n}}
export async function convertPdfToImages(name:string,bytes:Uint8Array,format:ImageFormat,dpi:number,quality:number,onProgress?:(done:number,total:number)=>void):Promise<PdfToJpgResult>{
 const scale=scaleForDpi(dpi); if(quality<0.1||quality>1)throw new Error('Choose a JPG quality between 10% and 100%.');
 const doc=await load(name,bytes); const total=doc.numPages;
 if(total>PDFTOJPG_MAX_PAGES){await doc.loadingTask.destroy();throw new Error(`${name}: this PDF has ${total} pages. PDF to JPG supports up to ${PDFTOJPG_MAX_PAGES} pages at a time.`)}
 const images:ConvertedImage[]=[];
 try{
  for(let p=1;p<=total;p++){
   const page=await doc.getPage(p); const viewport=page.getViewport({scale});
   if(viewport.width*viewport.height>64_000_000)throw new Error(`Page ${p} is too large to render at ${dpi} DPI. Choose a lower DPI.`);
   const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Your browser could not create an image canvas.');
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
   await page.render({canvas,canvasContext:ctx,viewport} as never).promise;
   const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,format==='jpg'?'image/jpeg':'image/png',quality));
   if(!blob)throw new Error(`Page ${p} could not be converted to ${format.toUpperCase()}.`);
   const data=new Uint8Array(await blob.arrayBuffer());
   // verify magic bytes
   const ok=format==='jpg'?(data[0]===0xff&&data[1]===0xd8):(data[0]===0x89&&data[1]===0x50);
   if(!ok)throw new Error(`Page ${p} image could not be verified.`);
   images.push({name:imageName(name,p,format),data,width:canvas.width,height:canvas.height,page:p});
   onProgress?.(p,total);
  }
 }finally{await doc.loadingTask.destroy()}
 return{images,zipData:images.length>1?createZip(images):null,zipName:`${baseName(name)}-${format}-pages.zip`,format};
}
