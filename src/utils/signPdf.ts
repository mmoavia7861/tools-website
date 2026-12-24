import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { validatePdfBytes } from './pdf';
export const SIGN_MAX_FILE_BYTES=25*1024*1024;
export const SIGN_MAX_PAGES=200;
export interface SignPlacement{page:number;xRatio:number;yRatio:number;widthRatio:number}
export interface SignOptions{signaturePng:Uint8Array;placement:SignPlacement;name?:string;date?:string}
async function load(name:string,bytes:Uint8Array){const v=validatePdfBytes(bytes,SIGN_MAX_FILE_BYTES);if(!v.valid)throw new Error(`${name}: ${v.error||'Not a valid PDF file.'}`);let doc;try{doc=await PDFDocument.load(bytes,{ignoreEncryption:false})}catch{throw new Error(`${name}: this PDF is damaged or password-protected and cannot be signed. Remove the password first, then try again.`)}if(doc.isEncrypted)throw new Error(`${name}: this PDF is password-protected. Remove the password first, then sign it.`);if(!doc.getPageCount())throw new Error(`${name}: this PDF has no pages to sign.`);if(doc.getPageCount()>SIGN_MAX_PAGES)throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. Sign supports up to ${SIGN_MAX_PAGES} pages.`);return doc}
export async function inspectPdfForSign(name:string,bytes:Uint8Array){const d=await load(name,bytes);return{pageCount:d.getPageCount(),sizes:d.getPages().map(p=>p.getSize())}}
export async function renderSignPreview(bytes:Uint8Array,pageNumber:number):Promise<string>{const pdfjs=await import('pdfjs-dist');const{default:workerUrl}=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;const task=pdfjs.getDocument({data:bytes.slice(),useSystemFonts:true});try{const doc=await task.promise;const page=await doc.getPage(pageNumber);const base=page.getViewport({scale:1});const scale=Math.min(1.6,900/Math.max(base.width,1));const viewport=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.width=Math.floor(viewport.width);canvas.height=Math.floor(viewport.height);const ctx=canvas.getContext('2d');if(!ctx)throw new Error('no canvas');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);await page.render({canvas,canvasContext:ctx,viewport}).promise;return canvas.toDataURL('image/jpeg',0.82)}finally{await task.destroy()}}
const baseName=(n:string)=>n.replace(/\.pdf$/i,'').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')||'document';
export async function signPdfFile(name:string,bytes:Uint8Array,opts:SignOptions,onProgress?:(d:number,t:number)=>void){
 if(!opts.signaturePng.length)throw new Error('Draw, type or upload a signature first.');
 const doc=await load(name,bytes);const count=doc.getPageCount();const p=opts.placement;
 if(!Number.isInteger(p.page)||p.page<1||p.page>count)throw new Error(`Page ${p.page} is outside this PDF, which has ${count} pages.`);
 let image;try{image=await doc.embedPng(opts.signaturePng)}catch{throw new Error('The signature image could not be read. Please draw it again or upload a PNG/JPG signature.')}
 const page=doc.getPage(p.page-1);const{width,height}=page.getSize();
 const w=Math.min(Math.max(p.widthRatio,0.08),0.8)*width;const h=w*(image.height/Math.max(image.width,1));
 const x=Math.min(Math.max(p.xRatio,0),1)*Math.max(width-w,0);
 const top=Math.min(Math.max(p.yRatio,0),1)*Math.max(height-h,0);const y=height-top-h;
 page.drawImage(image,{x,y,width:w,height:h});
 const label=[opts.name?.trim(),opts.date?.trim()].filter(Boolean).join('  •  ');
 if(label){const font=await doc.embedFont(StandardFonts.Helvetica);const safe=label.replace(/[^\x20-\x7E]/g,'');if(safe)page.drawText(safe,{x,y:Math.max(8,y-14),size:9,font,color:rgb(0.2,0.25,0.35)})}
 onProgress?.(1,1);doc.setProducer('ToolsCresta Sign PDF');const data=await doc.save({useObjectStreams:true});
 const check=await PDFDocument.load(data);if(check.getPageCount()!==count)throw new Error('The signed PDF could not be verified. Please try again.');
 return{name:`${baseName(name)}-signed.pdf`,data,pageCount:count,signedPage:p.page};
}
