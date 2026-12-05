import { useState } from 'react';
import { FiCheck, FiChevronDown, FiCopy, FiMessageCircle } from 'react-icons/fi';
import recruiterMessageTemplate from '../assets/message-recruiter.txt?raw';

export default function RecruiterMessage({
  jobTitle,
  company,
  onJobTitleChange,
  onCompanyChange
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const generateMessage = () => {
    setMessage(
      recruiterMessageTemplate
        .replaceAll('[Job Title]', jobTitle.trim())
        .replaceAll('[Company]', company.trim())
    );
    setCopied(false);
    setCopyError('');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setCopyError('');
    } catch {
      setCopied(false);
      setCopyError('Unable to copy the message. Please select and copy it manually.');
    }
  };

  const handleDetailsChange = (setter) => (event) => {
    setter(event.target.value);
    setMessage('');
    setCopied(false);
    setCopyError('');
  };

  return (
    <section className="mb-6 rounded-3xl border border-indigo-100 bg-indigo-50/60 p-5 sm:p-6">
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls="recruiter-follow-up-content"
        onClick={() => setIsExpanded((expanded) => !expanded)}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <FiMessageCircle aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-slate-900">Follow up with the recruiter</span>
          <span className="block text-sm text-slate-600">Generate a message using details from the job description.</span>
        </span>
        <FiChevronDown
          aria-hidden="true"
          className={`shrink-0 text-slate-600 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
        />
      </button>

      <div id="recruiter-follow-up-content" hidden={!isExpanded} className="mt-4">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold text-slate-700">Job title</span>
            <input
              type="text"
              value={jobTitle}
              onChange={handleDetailsChange(onJobTitleChange)}
              placeholder="Enter the job title"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold text-slate-700">Company</span>
            <input
              type="text"
              value={company}
              onChange={handleDetailsChange(onCompanyChange)}
              placeholder="Enter the company name"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={generateMessage}
          disabled={!jobTitle.trim() || !company.trim()}
          className="rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          Generate recruiter message
        </button>

        {message && (
          <div className="mt-4">
            <label htmlFor="recruiter-message" className="mb-2 block text-sm font-bold text-slate-700">
              Your message
            </label>
            <textarea
              id="recruiter-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={10}
              className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 leading-relaxed text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="mt-3 inline-flex items-center rounded-xl border-2 border-white bg-white px-4 py-2 font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
            >
              {copied ? <FiCheck className="mr-2 text-emerald-600" /> : <FiCopy className="mr-2" />}
              {copied ? 'Copied!' : 'Copy message'}
            </button>
            {copyError && <p role="alert" className="mt-2 text-sm text-red-700">{copyError}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
