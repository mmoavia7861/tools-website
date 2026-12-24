import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  convertExcelToPdf,
  type ExcelToPdfResult,
  type PdfOrientation
} from '../utils/excelToPdf';

export const ExcelToPdfView: React.FC = () => {
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [orientation, setOrientation] = useState<PdfOrientation>('auto');
  const [result, setResult] = useState<ExcelToPdfResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addFile = async (file: File) => {
    setErrorMessage(null);
    setResult(null);
    setIsConverting(true);
    setProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const converted = await convertExcelToPdf(file.name, bytes, orientation, (done, total) =>
        setProgress(Math.round((done / total) * 100)));
      setResult(converted);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : `${file.name}: could not be converted.`);
    } finally {
      setIsConverting(false);
    }
  };

  const download = () => {
    if (!result) return;
    const blob = new Blob([result.pdfData as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.pdfName;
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
        title="Excel to PDF Converter Online Free | ToolsCresta"
        description="Excel to PDF converter online free: convert XLSX or CSV spreadsheets to a clean PDF table in your browser. No sign up, file never uploaded."
        canonicalPath="/excel-to-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Excel to PDF Converter Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>XLSX &amp; CSV to PDF • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Excel to PDF Converter Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Convert an Excel spreadsheet into a clean, shareable PDF table — every sheet,
              fitted to the page. No sign up, no watermark, and your file is never uploaded.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Page orientation">
              <span className="text-xs font-semibold text-slate-700">Orientation:</span>
              {(['auto', 'landscape', 'portrait'] as PdfOrientation[]).map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setOrientation(option)}
                  aria-pressed={orientation === option}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    orientation === option
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {option === 'auto' ? 'Auto (fit columns)' : option}
                </button>
              ))}
            </div>

            <div
              onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) addFile(file); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                className="hidden"
                aria-label="Select an Excel or CSV file to convert to PDF"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) addFile(file);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Click to select or drag &amp; drop your Excel file
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                One .xlsx or .csv file up to 25 MB. Converted in your browser — nothing is uploaded.
              </p>
            </div>

            {isConverting && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">Converting Excel to PDF ({progress}%)...</p>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                  aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Conversion progress">
                  <div className="h-full bg-emerald-600 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>On-device browser conversion — your spreadsheet never leaves this device. Formulas show their last calculated value; charts are not reproduced.</span>
            </p>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Excel to PDF Notice</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    PDF ready — {result.sheetCount} {result.sheetCount === 1 ? 'sheet' : 'sheets'},{' '}
                    {result.rowCount} rows, {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'},{' '}
                    {formatBytes(result.pdfData.byteLength)}
                  </span>
                </div>

                {result.preview.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="min-w-full text-xs text-slate-700">
                      <caption className="px-3 py-2 text-left font-semibold text-slate-900">
                        Preview — first rows of the first sheet
                      </caption>
                      <tbody>
                        {result.preview.map((row, r) => (
                          <tr key={r} className={r % 2 ? 'bg-slate-50' : ''}>
                            {row.map((cell, c) => (
                              <td key={c} className="border-t border-slate-100 px-3 py-1.5 whitespace-nowrap">
                                {cell}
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
                    onClick={download}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Convert Another File</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="excel-to-pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Convert Excel to PDF</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your .xlsx or .csv file and the converter reads every sheet, fits the
                columns to an A4 page — landscape automatically for wide tables — and builds a
                PDF with a shaded header row repeated on each page and page numbers in the
                footer. Dates stored in Excel come out as real dates, and formulas show their
                last calculated value. Everything runs in your browser, so nothing is uploaded.
                Charts, images and exact Excel styling are not reproduced, and old .xls files
                must be saved as .xlsx first.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Invoices &amp; Price Lists</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Turn an invoice or price-list sheet into a PDF you can send on WhatsApp or
                  email, with the layout fixed exactly as you see it.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Reports &amp; Records</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Share marks sheets, attendance and sales reports as PDF so numbers cannot be
                  edited by mistake after sending.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Spreadsheets hold salaries, accounts and customer lists. Conversion happens on
                  your device, so the data never leaves it.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
