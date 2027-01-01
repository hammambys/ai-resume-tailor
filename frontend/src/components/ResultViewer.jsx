import { useEffect, useRef, useState } from 'react';
import { FiDownload, FiCopy, FiCheck, FiFileText, FiAlertCircle } from 'react-icons/fi';
import ReactMarkdown from 'react-markdown';
import { PDFDownloadLink } from '@react-pdf/renderer';
import ResumePDFTemplate from './ResumePDFTemplate';
import ResumeWordedPDFTemplate from './ResumeWordedPDFTemplate';
import RecruiterMessage from './RecruiterMessage';
import sanitizeFileNamePart from '../utils/sanitizeFileNamePart';
import { getResumeSectionTitles } from '../constants/resumeSectionTitles';

const resumeTemplates = [
  { id: 'current', name: 'Template 1', description: 'Modern, ATS-friendly single-column layout.' },
  { id: 'resume-worded', name: 'Template 2', description: 'Compact layout inspired by the supplied Word template.' }
];

const TEMPLATE_STORAGE_KEY = 'resume-tailor.selectedTemplate';
const RESUME_PREVIEW_COLLAPSED_HEIGHT = 640;

export default function ResultViewer({
  tailoredResume,
  language = 'en',
  loading,
  jobTitle,
  headerTitle = '',
  company,
  countryEligibility,
  onJobTitleChange,
  onCompanyChange,
  onError,
  coverLetter,
  coverLetterLoading
}) {
  const sectionTitles = getResumeSectionTitles(language);
  const labels = language === 'fr'
    ? {
        ...sectionTitles,
        email: 'Courriel',
        phone: 'Téléphone',
        website: 'Site web',
        editorName: 'Nom complet',
        interestsSuggestionReview: 'Les loisirs suggérés par l’IA sont affichés ci-dessous. Vérifiez leur exactitude avant d’utiliser le CV.',
        seeMore: 'Voir plus',
        seeLess: 'Voir moins'
      }
    : {
        ...sectionTitles,
        email: 'Email',
        phone: 'Phone',
        website: 'Website',
        editorName: 'Full name',
        interestsSuggestionReview: 'AI-suggested hobbies are shown below. Confirm they are accurate before using the resume.',
        seeMore: 'See more',
        seeLess: 'See less'
      };
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftResume, setDraftResume] = useState(tailoredResume);
  const [previousTailoredResume, setPreviousTailoredResume] = useState(tailoredResume);
  const [isResumeExpanded, setIsResumeExpanded] = useState(false);
  const [canExpandResume, setCanExpandResume] = useState(false);
  const resumePreviewRef = useRef(null);
  const [initialTemplateState] = useState(() => {
    try {
      const savedTemplate = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
      return {
        template: resumeTemplates.some(({ id }) => id === savedTemplate) ? savedTemplate : 'current',
        error: null
      };
    } catch {
      return {
        template: 'current',
        error: 'Unable to restore the saved PDF template from this browser.'
      };
    }
  });
  const [selectedTemplate, setSelectedTemplate] = useState(initialTemplateState.template);

  useEffect(() => {
    if (initialTemplateState.error) onError(initialTemplateState.error);
  }, [initialTemplateState.error, onError]);

  useEffect(() => {
    if (isEditing) return undefined;

    const preview = resumePreviewRef.current;
    if (!preview) return undefined;

    const updateExpandableState = () => {
      setCanExpandResume(preview.scrollHeight > RESUME_PREVIEW_COLLAPSED_HEIGHT);
    };
    const measureFrame = window.requestAnimationFrame(updateExpandableState);

    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateExpandableState);
    if (resizeObserver) resizeObserver.observe(preview);
    window.addEventListener('resize', updateExpandableState);

    return () => {
      window.cancelAnimationFrame(measureFrame);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateExpandableState);
    };
  }, [draftResume, isEditing]);

  const ensureString = (val) => {
    if (!val) return '';
    if (typeof val === 'string') return val;

    if (Array.isArray(val)) {
      // If it's a list of strings, just join them
      if (val.length > 0 && typeof val[0] === 'string') {
        return val.join('\n');
      }
      // If it's a list of language/proficiency objects
      if (val.length > 0 && typeof val[0] === 'object' && val[0] !== null && ('proficiency' in val[0] || 'level' in val[0] || !('company' in val[0] || 'institution' in val[0] || 'description' in val[0] || 'responsibilities' in val[0]))) {
        return val.map(item => {
          const name = item.name || item.language || '';
          const prof = item.proficiency || item.level || '';
          return prof ? `**${name}** (${prof})` : `**${name}**`;
        }).join(', ');
      }
      // If it's a list of objects (like experience or education)
      return val.map(item => {
        if (typeof item === 'string') return item;
        if (typeof item === 'object') {
          // Format based on likely keys
          const parts = [];
          if (item.role) {
            parts.push(`### ${item.role}${item.company ? `, ${item.company}` : ''}`);
          } else if (item.name || item.title) {
            parts.push(`### ${item.name || item.title}`);
          }
          if (item.company && !item.role) parts.push(`**${item.company}**`);
          if (item.institution) parts.push(`**${item.institution}**`);
          if (item.degree) parts.push(`*${item.degree}*`);

          let meta = [item.location, item.duration].filter(Boolean).join(' | ');
          if (meta) parts.push(meta);

          if (item.responsibilities && Array.isArray(item.responsibilities)) {
            const bullets = item.responsibilities.map(r => `- ${r}`);
            if (item.skills) {
              const skillsStr = Array.isArray(item.skills) ? item.skills.join(', ') : item.skills;
              bullets.push(`- **Skills:** ${skillsStr}`);
            }
            parts.push(bullets.join('\n'));
          } else if (item.responsibilities) {
            let respStr = String(item.responsibilities);
            if (item.skills) {
              const skillsStr = Array.isArray(item.skills) ? item.skills.join(', ') : item.skills;
              respStr += `\n- **Skills:** ${skillsStr}`;
            }
            parts.push(respStr);
          } else if (item.description && Array.isArray(item.description)) {
            const bullets = item.description.map(d => `- ${d}`);
            const techVal = item.technologies || item.skills;
            if (techVal) {
              const techStr = Array.isArray(techVal) ? techVal.join(', ') : techVal;
              bullets.push(`- **Skills:** ${techStr}`);
            }
            parts.push(bullets.join('\n'));
          } else if (item.description) {
            let descStr = String(item.description);
            const techVal = item.technologies || item.skills;
            if (techVal) {
              const techStr = Array.isArray(techVal) ? techVal.join(', ') : techVal;
              descStr += `\n- **Skills:** ${techStr}`;
            }
            parts.push(descStr);
          }

          return parts.join('\n\n');
        }
        return String(item);
      }).join('\n\n');
    }

    if (typeof val === 'object' && val !== null) {
      return Object.entries(val)
        .map(([key, value]) => `**${key}:** ${value}`)
        .join(' | ');
    }
    return String(val || '');
  };

  if (tailoredResume !== previousTailoredResume) {
    setPreviousTailoredResume(tailoredResume);
    setDraftResume(tailoredResume);
    setIsEditing(false);
    setIsResumeExpanded(false);
  }

  // Helper to join sections into a single markdown string
  const getFullMarkdown = () => {
    if (typeof draftResume === 'string') {
      return [headerTitle ? `# ${headerTitle}` : null, draftResume].filter(Boolean).join('\n\n');
    }

    const { name, email, phone, linkedin, github, website, summary, experience, education, certifications, trainings, skills, projects, languages, interests } = draftResume;
    const contactItems = [
      email ? `${labels.email}: ${email}` : null,
      phone ? `${labels.phone}: ${phone}` : null,
      linkedin ? `LinkedIn: ${linkedin}` : null,
      github ? `GitHub: ${github}` : null,
      website ? `${labels.website}: ${website}` : null
    ].filter(Boolean);
    const contactStr = contactItems.join(' | ');
    return [
      `# ${ensureString(name)}`,
      headerTitle ? `**${headerTitle}**` : null,
      contactStr,
      `## ${labels.summary}\n${ensureString(summary)}`,
      `## ${labels.experience}\n${ensureString(experience)}`,
      `## ${labels.education}\n${ensureString(education)}`,
      `## ${labels.certifications}\n${ensureString(certifications)}`,
      `## ${labels.trainings}\n${ensureString(trainings)}`,
      `## ${labels.projects}\n${ensureString(projects)}`,
      `## ${labels.skills}\n${ensureString(skills)}`,
      `## ${labels.languages}\n${ensureString(languages)}`,
      `## ${labels.interests}\n${ensureString(interests)}`
    ].filter(Boolean).join('\n\n');
  };

  const handleCopy = () => {
    const text = getFullMarkdown();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateDraftField = (field, value) => {
    setDraftResume(current => ({ ...current, [field]: value }));
  };

  const handleTemplateChange = (template) => {
    setSelectedTemplate(template);
    try {
      window.localStorage.setItem(TEMPLATE_STORAGE_KEY, template);
      onError(null);
    } catch {
      onError('Unable to save the PDF template in this browser.');
    }
  };

  const getEditorValue = (value) => ensureString(value);

  if (!draftResume && (coverLetter || coverLetterLoading)) {
    return null;
  }

  if (!draftResume) {
    return (
      <div className="min-w-0 animate-in fade-in duration-500" aria-busy={loading}>
        <div className="mb-6">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Tailored Resume</h2>
          <p className="text-slate-500 font-medium">
            {loading ? 'Your resume is being tailored.' : 'Your tailored resume will appear here.'}
          </p>
        </div>
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed border-slate-200 bg-white/70 p-8 text-center shadow-sm">
          {loading ? (
            <svg className="mb-5 h-10 w-10 animate-spin text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0v-4h4z"></path>
            </svg>
          ) : (
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <FiFileText className="text-3xl" />
            </div>
          )}
          <p className="max-w-sm text-lg font-bold text-slate-800">
            {loading ? 'Generating your resume...' : 'Ready when you are'}
          </p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
            {loading
              ? 'Your tailored resume and PDF download options will show up here.'
              : 'Add a resume and job description on the left, then generate your tailored resume or cover letter here.'}
          </p>
        </div>
      </div>
    );
  }

  const renderSection = (title, content) => {
    if (!content) return null;

    // Ensure content is a string
    const stringContent = ensureString(content);

    return (
      <div className="mb-6 last:mb-0">
        <h3 className="text-xl font-bold text-slate-900 mb-2 pb-1 border-b border-slate-100 flex items-center">
          <span className="w-1.5 h-6 bg-blue-600 rounded-full mr-3"></span>
          {title}
        </h3>
        <div className="prose prose-slate prose-lg max-w-none text-slate-800">
          <ReactMarkdown>{stringContent}</ReactMarkdown>
        </div>
      </div>
    );
  };

  const isObject = typeof draftResume === 'object' && draftResume !== null;
  const fileName = `${sanitizeFileNamePart(draftResume.name) || 'Resume'}_CV_${sanitizeFileNamePart(company) || 'Company'}.pdf`;


  return (
    <div className="min-w-0 animate-in fade-in slide-in-from-bottom-8 duration-1000">
      <div className="mb-6">
        <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Tailored Resume</h2>
        <p className="text-slate-500 font-medium">Your optimized resume is ready for review.</p>
      </div>

      <fieldset className="mb-6">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Choose a PDF template</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {resumeTemplates.map((template) => (
            <button
              key={template.id}
              type="button"
              aria-pressed={selectedTemplate === template.id}
              onClick={() => handleTemplateChange(template.id)}
              className={`rounded-2xl border-2 p-4 text-left transition ${
                selectedTemplate === template.id
                  ? 'border-blue-600 bg-blue-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <span className="block font-bold text-slate-900">{template.name}</span>
              <span className="mt-1 block text-sm text-slate-500">{template.description}</span>
            </button>
          ))}
        </div>
        {countryEligibility && (
          <div role="alert" className="mt-4 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
            <FiAlertCircle className="mt-0.5 shrink-0 text-xl text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-bold">Country eligibility warning</p>
              <p className="mt-1 text-sm">
                The job description explicitly indicates that applicants residing in {countryEligibility.evaluatedCountry} may not be eligible.
                {countryEligibility.reason ? ` ${countryEligibility.reason}` : ''}
              </p>
            </div>
          </div>
        )}
      </fieldset>

      <div className="mb-10 flex flex-col sm:flex-row sm:justify-end items-center gap-3">
          <button
            onClick={handleCopy}
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 bg-white border-2 border-slate-100 hover:border-blue-500 hover:text-blue-600 text-slate-600 rounded-2xl transition-all duration-300 font-bold shadow-sm active:scale-95"
          >
            {copied ? <FiCheck className="mr-2 text-emerald-500" /> : <FiCopy className="mr-2" />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>
          <button
            onClick={() => setIsEditing(current => !current)}
            className={`w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-2xl transition-all duration-300 font-bold active:scale-95 ${
              isEditing
                ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'bg-slate-900 text-white hover:bg-slate-800 shadow-xl shadow-slate-900/15'
            }`}
          >
            {isEditing ? 'Done Editing' : 'Edit Resume'}
          </button>
          <PDFDownloadLink
            document={selectedTemplate === 'current'
              ? <ResumePDFTemplate resumeData={draftResume} language={language} jobTitle={headerTitle} />
              : <ResumeWordedPDFTemplate resumeData={draftResume} language={language} jobTitle={headerTitle} />}
            fileName={fileName}
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-all duration-300 font-bold shadow-xl shadow-blue-500/25 active:scale-95"
          >
            {({ loading }) => (
              <>
                {loading ? (
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : <FiDownload className="mr-2" />}
                {loading ? 'Preparing PDF...' : 'Download PDF'}
              </>
            )}
          </PDFDownloadLink>
      </div>

      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-[2.5rem] blur opacity-10 group-hover:opacity-20 transition duration-1000"></div>
        <div className="relative bg-white p-6 sm:p-8 xl:p-10 rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-50 min-h-[600px]">
          <div className="relative">
            <div
              id="tailored-resume-preview"
              ref={resumePreviewRef}
              style={!isEditing && !isResumeExpanded
                ? { maxHeight: `${RESUME_PREVIEW_COLLAPSED_HEIGHT}px` }
                : undefined}
              className={!isEditing && !isResumeExpanded ? 'overflow-hidden' : ''}
            >
              {isObject ? (
                <div className="space-y-0">
              {isEditing ? (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ['name', labels.editorName],
                      ['email', labels.email],
                      ['phone', labels.phone],
                      ['linkedin', 'LinkedIn'],
                      ['github', 'GitHub'],
                      ['website', 'Website']
                    ].map(([field, label]) => (
                      <label key={field} className="block">
                        <span className="mb-2 block text-sm font-bold text-slate-600">{label}</span>
                        <input
                          type="text"
                          value={getEditorValue(draftResume[field])}
                          onChange={(event) => updateDraftField(field, event.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                      </label>
                    ))}
                  </div>
                  {[
                    ['summary', 'Summary'],
                    ['experience', 'Experience'],
                    ['education', 'Education'],
                    ['certifications', 'Certifications'],
                    ['trainings', 'Trainings'],
                    ['projects', 'Projects'],
                    ['skills', 'Skills'],
                    ['languages', 'Languages'],
                    ['interests', labels.interests]
                  ].map(([field, label]) => (
                    <label key={field} className="block">
                      <span className="mb-2 block text-sm font-bold text-slate-600">{label}</span>
                      <textarea
                        value={getEditorValue(draftResume[field])}
                        onChange={(event) => updateDraftField(field, event.target.value)}
                        rows={field === 'summary' ? 4 : 7}
                        className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <>
                  <div className="text-center mb-8">
                    <h1 className="text-4xl font-black text-slate-900 mb-2">{ensureString(draftResume.name)}</h1>
                    {headerTitle ? (
                      <p className="mb-2 text-lg font-bold text-blue-700">{headerTitle}</p>
                    ) : null}
                    <div className="text-slate-600 font-medium">
                      <ReactMarkdown>{[
                        draftResume.email ? `${labels.email}: ${draftResume.email}` : null,
                        draftResume.phone ? `${labels.phone}: ${draftResume.phone}` : null,
                        draftResume.linkedin ? `LinkedIn: ${draftResume.linkedin}` : null,
                        draftResume.github ? `GitHub: ${draftResume.github}` : null,
                        draftResume.website ? `${labels.website}: ${draftResume.website}` : null
                      ].filter(Boolean).join(' | ')}</ReactMarkdown>
                    </div>
                  </div>

                  {renderSection(labels.summary, draftResume.summary)}
                  {renderSection(labels.experience, draftResume.experience)}
                  {renderSection(labels.education, draftResume.education)}
                  {renderSection(labels.certifications, draftResume.certifications)}
                  {renderSection(labels.trainings, draftResume.trainings)}
                  {renderSection(labels.projects, draftResume.projects)}
                  {renderSection(labels.skills, draftResume.skills)}
                  {renderSection(labels.languages, draftResume.languages)}
                  {draftResume.interests_are_suggestions && (
                    <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      {labels.interestsSuggestionReview}
                    </p>
                  )}
                  {renderSection(labels.interests, draftResume.interests)}
                </>
              )}
                </div>
              ) : (
                <div className="prose prose-slate prose-lg max-w-none text-slate-800 selection:bg-blue-100">
                  {headerTitle ? (
                    <p className="mb-2 text-lg font-bold text-blue-700">{headerTitle}</p>
                  ) : null}
                  {isEditing ? (
                    <textarea
                      value={draftResume}
                      onChange={(event) => setDraftResume(event.target.value)}
                      rows={24}
                      className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 font-sans text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  ) : (
                    <ReactMarkdown>{ensureString(draftResume)}</ReactMarkdown>
                  )}
                </div>
              )}
            </div>
            {canExpandResume && !isEditing && !isResumeExpanded && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white via-white/90 to-transparent" />
            )}
          </div>
          {canExpandResume && !isEditing && (
            <div className="relative z-10 mt-3 flex justify-center">
              <button
                type="button"
                aria-controls="tailored-resume-preview"
                aria-expanded={isResumeExpanded}
                onClick={() => setIsResumeExpanded(current => !current)}
                className="rounded-xl border border-blue-200 bg-white px-5 py-2 text-sm font-bold text-blue-700 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                {isResumeExpanded ? labels.seeLess : labels.seeMore}
              </button>
            </div>
          )}
        </div>
      </div>

      <RecruiterMessage
        jobTitle={jobTitle}
        company={company}
        onJobTitleChange={onJobTitleChange}
        onCompanyChange={onCompanyChange}
        onError={onError}
      />
    </div>
  );
}
