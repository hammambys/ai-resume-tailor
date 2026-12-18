import { useState } from 'react';
import { FiCheck, FiCopy, FiDownload, FiFileText } from 'react-icons/fi';
import { PDFDownloadLink } from '@react-pdf/renderer';
import CoverLetterPDFTemplate from './CoverLetterPDFTemplate';
import sanitizeFileNamePart from '../utils/sanitizeFileNamePart';

export default function CoverLetterResult({
  coverLetter,
  company,
  loading,
  onChange,
  onError
}) {
  const [copied, setCopied] = useState(false);
  const companyFileName = sanitizeFileNamePart(company);
  const fileName = companyFileName
    ? `Cover_Letter_${companyFileName}.pdf`
    : 'Cover_Letter.pdf';

  if (!coverLetter && !loading) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coverLetter);
      setCopied(true);
      onError(null);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onError('Unable to copy the cover letter. Select and copy the text instead.');
    }
  };

  return (
    <section className="mb-8 rounded-[2rem] border border-indigo-100 bg-white p-6 shadow-xl shadow-slate-200/40 sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <FiFileText className="text-xl" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-black text-slate-900">Cover Letter</h2>
          <p className="text-sm text-slate-500">
            {loading ? 'Writing a letter tailored to the job...' : 'Review and personalize before sending.'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-5 text-slate-600" role="status">
          <svg className="h-5 w-5 animate-spin text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Generating your cover letter...
        </div>
      ) : (
        <>
          <textarea
            aria-label="Generated cover letter"
            value={coverLetter}
            onChange={(event) => onChange(event.target.value)}
            rows={12}
            className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 leading-relaxed text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center rounded-xl border-2 border-slate-100 px-5 py-3 font-bold text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600"
            >
              {copied ? <FiCheck className="mr-2 text-emerald-500" /> : <FiCopy className="mr-2" />}
              {copied ? 'Copied!' : 'Copy Letter'}
            </button>
            <PDFDownloadLink
              document={<CoverLetterPDFTemplate coverLetter={coverLetter} />}
              fileName={fileName}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white transition hover:bg-indigo-700"
            >
              {({ loading: preparingPdf }) => (
                <>
                  <FiDownload className="mr-2" />
                  {preparingPdf ? 'Preparing PDF...' : 'Download PDF'}
                </>
              )}
            </PDFDownloadLink>
          </div>
        </>
      )}
    </section>
  );
}
