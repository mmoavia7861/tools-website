import React, { useRef, useState } from 'react';
import {
  Table2,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  convertPdfToExcel,
  PDF_TO_EXCEL_MAX_PAGES,
  type PdfToExcelResult
} from '../utils/pdfToExcel';

export const PdfToExcelView: React.FC = () => {
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<PdfToExcelResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addFile = async (file: File) => {
    setErrorMessage(null);
    setResult(null);
    setIsConverting(true);
    setProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const converted = await convertPdfToExcel(file.name, bytes, (done, total) =>
        setProgress(Math.round((done / total) * 100)));
      setResult(converted);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : `${file.name}: could not be converted.`);
    } finally {
      setIsConverting(false);
    }
  };

  const download = (data: Uint8Array, name: string, type: string) => {
    const blob = new Blob([data as unknown as BlobPart], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setResult(null);
    setErrorMessage(null);
    setProgress(0);
  };

  return (
    <>
      <SEOHead
        title="PDF to Excel Converter Online Free | ToolsCresta"
        description="PDF to Excel converter online free: convert PDF tables to Excel XLSX or CSV in your browser, one sheet per page. No sign up, file never uploaded."
        canonicalPath="/pdf-to-excel"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta PDF to Excel Converter Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <Table2 className="h-3.5 w-3.5" />
              <span>PDF Tables to XLSX &amp; CSV • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              PDF to Excel Converter Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Convert a PDF table into an editable Excel spreadsheet — one sheet per page,
              numbers kept as numbers. No sign up, no watermark, and your file is never uploaded.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) addFile(file); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                aria-label="Select a PDF file to convert to Excel"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) addFile(file);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Click to select or drag &amp; drop your PDF file
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                One PDF up to 25 MB and {PDF_TO_EXCEL_MAX_PAGES} pages. Converted in your browser — nothing is uploaded.
              </p>
            </div>

            {isConverting && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">Converting PDF to Excel ({progress}%)...</p>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                  aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Conversion progress">
                  <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>On-device browser conversion — your PDF never leaves this device. Scanned PDFs need OCR and cannot be read.</span>
            </p>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">PDF to Excel Notice</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    Excel file ready — {result.pageCount} {result.pageCount === 1 ? 'sheet' : 'sheets'},{' '}
                    {result.rowCount} rows, {formatBytes(result.xlsxData.byteLength)}
                  </span>
                </div>

                {result.preview.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="min-w-full text-xs text-slate-700">
                      <caption className="px-3 py-2 text-left font-semibold text-slate-900">
                        Preview — first rows of page 1
                      </caption>
                      <tbody>
                        {result.preview.map((row, r) => (
                          <tr key={r} className={r % 2 ? 'bg-slate-50' : ''}>
                            {row.map((cell, c) => (
                              <td key={c} className="border-t border-slate-100 px-3 py-1.5 whitespace-nowrap">
                                {String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => download(result.xlsxData, result.xlsxName,
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Download Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => download(result.csvData, result.csvName, 'text/csv;charset=utf-8')}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Convert Another PDF</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="pdf-to-excel-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Convert PDF to Excel</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your PDF and the converter reads its selectable text, groups it into rows
                and columns by position, and builds an Excel workbook with one sheet per page —
                plus a CSV version. Numbers, including comma-separated amounts and percentages,
                are written as real numbers you can sum and sort. Everything runs in your
                browser, so nothing is uploaded. Scanned or image-only PDFs have no selectable
                text and need OCR; the tool says so plainly instead of returning an empty file.
                Password-protected PDFs must be unlocked first.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Bank Statements &amp; Invoices</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Turn statement and invoice tables into spreadsheet rows you can filter, total
                  and reconcile, without retyping every line.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Price Lists &amp; Reports</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Extract price lists and report tables into XLSX, one sheet per page, ready for
                  sorting and editing in Excel or Google Sheets.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Financial PDFs are sensitive. Conversion happens on your device, so statements
                  and invoices never leave it.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
