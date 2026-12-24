import React,{useEffect,useRef,useState} from 'react';
import {PenLine,UploadCloud,Download,AlertCircle,CheckCircle2,RotateCcw,ShieldCheck,Eraser,Type,ImagePlus} from 'lucide-react';
import {SEOHead} from '../components/SEOHead';import {AdSlot} from '../components/AdSlot';import {formatBytes} from '../utils/pdf';
import {inspectPdfForSign,renderSignPreview,signPdfFile} from '../utils/signPdf';

export const SignPdfView:React.FC=()=>{
 const [file,setFile]=useState<{name:string;bytes:Uint8Array;pageCount:number}|null>(null);
 const [page,setPage]=useState(1);const [preview,setPreview]=useState('');
 const [mode,setMode]=useState<'draw'|'type'|'upload'>('draw');
 const [typed,setTyped]=useState('');const [sigUrl,setSigUrl]=useState('');
 const [name,setName]=useState('');const [date,setDate]=useState('');
 const [pos,setPos]=useState({x:.55,y:.78});const [width,setWidth]=useState(32);
 const [result,setResult]=useState<{name:string;data:Uint8Array;pageCount:number;signedPage:number}|null>(null);
 const [error,setError]=useState<string|null>(null);const [busy,setBusy]=useState(false);
 const fileRef=useRef<HTMLInputElement|null>(null);const sigFileRef=useRef<HTMLInputElement|null>(null);
 const canvasRef=useRef<HTMLCanvasElement|null>(null);const drawing=useRef(false);const last=useRef<{x:number;y:number}|null>(null);
 const previewRef=useRef<HTMLDivElement|null>(null);const drag=useRef<{dx:number;dy:number}|null>(null);

 const addFile=async(f:File)=>{setError(null);setResult(null);setBusy(true);try{const bytes=new Uint8Array(await f.arrayBuffer());const info=await inspectPdfForSign(f.name,bytes);setFile({name:f.name,bytes,pageCount:info.pageCount});setPage(info.pageCount)}catch(e){setError(e instanceof Error?e.message:`${f.name}: could not be opened.`)}finally{setBusy(false)}};
 useEffect(()=>{if(!file)return;let live=true;renderSignPreview(file.bytes,page).then(u=>{if(live)setPreview(u)}).catch(()=>setPreview(''));return()=>{live=false}},[file,page]);
 const canvasPos=(e:React.PointerEvent)=>{const c=canvasRef.current!;const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}};
 const startDraw=(e:React.PointerEvent)=>{drawing.current=true;last.current=canvasPos(e);(e.target as Element).setPointerCapture(e.pointerId)};
 const moveDraw=(e:React.PointerEvent)=>{if(!drawing.current||!last.current)return;const c=canvasRef.current!;const ctx=c.getContext('2d')!;const p=canvasPos(e);ctx.strokeStyle='#1e3a5f';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(last.current.x,last.current.y);ctx.lineTo(p.x,p.y);ctx.stroke();last.current=p};
 const endDraw=()=>{drawing.current=false;const c=canvasRef.current;if(c)setSigUrl(c.toDataURL('image/png'))};
 const clearDraw=()=>{const c=canvasRef.current;if(c)c.getContext('2d')!.clearRect(0,0,c.width,c.height);setSigUrl('')};
 const makeTyped=()=>{const c=document.createElement('canvas');c.width=800;c.height=220;const ctx=c.getContext('2d')!;ctx.clearRect(0,0,800,220);ctx.fillStyle='#1e3a5f';ctx.font='italic 92px "Segoe Script", "Brush Script MT", cursive';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(typed.trim(),400,115,760);setSigUrl(c.toDataURL('image/png'))};
 const uploadSig=async(f:File)=>{const url=URL.createObjectURL(f);const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d')!.drawImage(img,0,0);setSigUrl(c.toDataURL('image/png'));URL.revokeObjectURL(url)};img.onerror=()=>setError('Signature image could not be read. Use a PNG or JPG image.');img.src=url};
 const sign=async()=>{if(!file)return;setError(null);setBusy(true);try{
   let url=sigUrl;if(mode==='type'&&typed.trim()&&!url){makeTyped();url=''}
   if(!url)throw new Error(mode==='type'?'Type your name and press "Use typed signature" first.':'Draw or upload a signature first.');
   const png=new Uint8Array(await (await fetch(url)).arrayBuffer());
   const out=await signPdfFile(file.name,file.bytes,{signaturePng:png,placement:{page,xRatio:pos.x,yRatio:pos.y,widthRatio:width/100},name,date});
   setResult(out)}catch(e){setError(e instanceof Error?e.message:'Could not sign this PDF.')}finally{setBusy(false)}};
 const download=()=>{if(!result)return;const url=URL.createObjectURL(new Blob([result.data as unknown as BlobPart],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=result.name;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)};
 const dragStart=(e:React.PointerEvent)=>{const box=previewRef.current!.getBoundingClientRect();drag.current={dx:e.clientX-(box.left+pos.x*box.width*(1-width/100)),dy:e.clientY-(box.top+pos.y*box.height*0.85)};(e.target as Element).setPointerCapture(e.pointerId)};
 const dragMove=(e:React.PointerEvent)=>{if(!drag.current||!previewRef.current)return;const box=previewRef.current.getBoundingClientRect();const x=(e.clientX-drag.current.dx-box.left)/Math.max(box.width*(1-width/100),1);const y=(e.clientY-drag.current.dy-box.top)/Math.max(box.height*0.85,1);setPos({x:Math.min(1,Math.max(0,x)),y:Math.min(1,Math.max(0,y))})};

 return(<>
  <SEOHead title="Sign PDF Online Free – Add Signature to PDF | ToolsCresta" description="Sign PDF online free: draw, type or upload your signature and place it on any page in your browser. No sign up, file never uploaded." canonicalPath="/sign-pdf" jsonLd={{'@context':'https://schema.org','@type':'SoftwareApplication',name:'ToolsCresta Sign PDF Online Free',applicationCategory:'UtilityApplication',operatingSystem:'Any',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}}/>
  <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
   <div className="text-center max-w-2xl mx-auto mb-10">
    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3"><PenLine className="h-3.5 w-3.5"/><span>Draw, Type or Upload • Files Stay on Your Device</span></div>
    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Sign PDF Online Free</h1>
    <p className="mt-3 text-sm sm:text-base text-slate-600">Add your signature to a PDF — draw it, type it, or upload a signature image, then place it exactly where it belongs. No sign up, no watermark, and your file is never uploaded.</p>
   </div>
   <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
    <div onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)addFile(f)}} onDragOver={e=>e.preventDefault()} onClick={()=>fileRef.current?.click()} className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
     <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" aria-label="Select a PDF file to sign" onChange={e=>{const f=e.target.files?.[0];if(f)addFile(f);e.target.value=''}}/>
     <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition"><UploadCloud className="h-8 w-8"/></div>
     <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF file</h2>
     <p className="mt-1 text-xs text-slate-500">One PDF up to 25 MB and 200 pages. Signed in your browser — nothing is uploaded.</p>
    </div>
    {file&&<p className="text-xs font-medium text-slate-700">{file.name} — {file.pageCount} {file.pageCount===1?'page':'pages'}, {formatBytes(file.bytes.byteLength)}</p>}
    <div className="space-y-3">
     <div className="flex flex-wrap gap-2" role="group" aria-label="Signature type">
      {(['draw','type','upload'] as const).map(m=><button key={m} type="button" onClick={()=>{setMode(m);setSigUrl('')}} aria-pressed={mode===m} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${mode===m?'bg-emerald-600 text-white':'border border-slate-300 bg-white text-slate-700'}`}>{m==='draw'?'Draw signature':m==='type'?'Type signature':'Upload image'}</button>)}
     </div>
     {mode==='draw'&&<div className="space-y-2"><canvas ref={canvasRef} width={800} height={220} aria-label="Draw your signature" className="w-full h-36 rounded-xl border border-slate-300 bg-white touch-none cursor-crosshair" onPointerDown={startDraw} onPointerMove={moveDraw} onPointerUp={endDraw}/><button type="button" onClick={clearDraw} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700"><Eraser className="h-3.5 w-3.5"/>Clear</button></div>}
     {mode==='type'&&<div className="flex flex-col sm:flex-row gap-2"><input value={typed} onChange={e=>setTyped(e.target.value)} placeholder="Type your name" aria-label="Type your name for signature" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"/><button type="button" onClick={makeTyped} className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"><Type className="h-3.5 w-3.5"/>Use typed signature</button></div>}
     {mode==='upload'&&<div><input ref={sigFileRef} type="file" accept="image/png,image/jpeg" className="hidden" aria-label="Upload signature image" onChange={e=>{const f=e.target.files?.[0];if(f)uploadSig(f);e.target.value=''}}/><button type="button" onClick={()=>sigFileRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"><ImagePlus className="h-3.5 w-3.5"/>Choose signature image</button></div>}
     {sigUrl&&mode!=='draw'&&<img src={sigUrl} alt="Your signature preview" className="h-16 object-contain rounded-lg border border-slate-200 bg-white px-3"/>}
    </div>
    {file&&<div className="space-y-4">
     <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
      <label>Page <input type="number" min={1} max={file.pageCount} value={page} onChange={e=>setPage(Math.min(file.pageCount,Math.max(1,Number(e.target.value)||1)))} className="w-16 rounded-lg border border-slate-300 px-2 py-1.5" aria-label="Page to sign"/></label>
      <label className="flex items-center gap-2">Signature size <input type="range" min={12} max={60} value={width} onChange={e=>setWidth(Number(e.target.value))} aria-label="Signature size"/></label>
      <label>Name (optional) <input value={name} onChange={e=>setName(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5" aria-label="Name under signature"/></label>
      <label>Date (optional) <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5" aria-label="Date under signature"/></label>
     </div>
     <div ref={previewRef} className="relative mx-auto max-w-xl rounded-xl border border-slate-200 bg-slate-50 overflow-hidden select-none">
      {preview?<img src={preview} alt={`Preview of page ${page}`} className="w-full block" draggable={false}/>:<p className="p-10 text-center text-xs text-slate-500">Loading page preview…</p>}
      {sigUrl&&<img src={sigUrl} alt="Signature placement — drag to move" draggable={false} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={()=>{drag.current=null}} className="absolute cursor-move touch-none border border-dashed border-emerald-500/70 bg-white/20" style={{width:`${width}%`,left:`${pos.x*(100-width)}%`,top:`${pos.y*82}%`}}/>}
     </div>
     <p className="text-xs text-slate-500">Drag the signature on the preview to place it. This adds a visible signature image; it is not a certified digital signature.</p>
     <button type="button" disabled={busy} onClick={sign} className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"><PenLine className="h-4 w-4"/><span>{busy?'Signing…':'Sign PDF'}</span></button>
    </div>}
    <p className="flex items-center gap-2 text-xs text-slate-700 font-medium"><ShieldCheck className="h-4 w-4 text-emerald-600"/><span>On-device signing — your document and signature never leave this device. This is a visible signature, not a certified digital signature.</span></p>
    {error&&<div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5"><AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5"/><div><p className="font-semibold">Sign PDF Notice</p><p className="mt-0.5">{error}</p></div></div>}
    {result&&<div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-4">
     <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold"><CheckCircle2 className="h-5 w-5 text-emerald-600"/><span>Signed PDF ready — signature on page {result.signedPage} of {result.pageCount}, {formatBytes(result.data.byteLength)}</span></div>
     <div className="flex flex-col sm:flex-row gap-3">
      <button type="button" onClick={download} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700"><Download className="h-4 w-4"/><span>Download Signed PDF</span></button>
      <button type="button" onClick={()=>{setResult(null);setFile(null);setPreview('')}} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 flex items-center justify-center gap-1.5"><RotateCcw className="h-3.5 w-3.5"/><span>Sign Another File</span></button>
     </div></div>}
   </div>
   <div className="mt-12"><AdSlot slotId="sign-pdf-page-bottom" format="horizontal"/></div>
   <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
    <div><h2 className="text-2xl font-bold text-slate-900">How to Sign a PDF</h2>
    <p className="mt-2 text-sm text-slate-600 leading-relaxed">Select your PDF, then draw your signature with a mouse or finger, type your name in a handwriting style, or upload a photo of your signature. Choose the page, drag the signature to the right spot on the preview, adjust its size, and download the signed PDF. You can add your printed name and the date under the signature. Everything runs in your browser, so neither the document nor your signature is uploaded. This adds a visible signature image like signing a printed page and scanning it — it is not a certified, certificate-based digital signature, so for contracts that legally require one, use a certified signing service.</p></div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
     <div><h3 className="font-semibold text-slate-900 text-sm">Forms &amp; Applications</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">Sign admission, job and bank forms without printing and scanning them.</p></div>
     <div><h3 className="font-semibold text-slate-900 text-sm">Letters &amp; Agreements</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">Add your signature, name and date to letters and everyday agreements in a minute.</p></div>
     <div><h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">Your signature is sensitive. It is created and placed on your own device and never sent anywhere.</p></div>
    </div>
   </div>
  </div></div>
 </>);
};
