import { useState } from 'react';
import axios from 'axios';
import UploadSection from './components/UploadSection';
import JobDescriptionInput from './components/JobDescriptionInput';
import ResultViewer from './components/ResultViewer';
import CoverLetterResult from './components/CoverLetterResult';
import { FiCpu, FiAlertCircle, FiX } from 'react-icons/fi';

const GOOGLE_DOCS_URL_STORAGE_KEY = 'resume-tailor.googleDocsUrl';
const COUNTRY_OF_RESIDENCE_STORAGE_KEY = 'resume-tailor.countryOfResidence';
const RESUME_LANGUAGE_STORAGE_KEY = 'resume-tailor.resumeLanguage';
const RESUME_LANGUAGES = ['en', 'fr'];
const countryCodes = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(' ');
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const COUNTRIES = countryCodes
  .map((code) => countryNames.of(code))
  .sort((first, second) => first.localeCompare(second));

const LanguageFlag = ({ language }) => (
  language === 'fr' ? (
    <svg aria-hidden="true" viewBox="0 0 60 30" className="h-4 w-6 shrink-0 rounded-sm shadow-sm">
      <rect width="20" height="30" fill="#0055A4" />
      <rect x="20" width="20" height="30" fill="#FFFFFF" />
      <rect x="40" width="20" height="30" fill="#EF4135" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 60 30" className="h-4 w-6 shrink-0 rounded-sm shadow-sm">
      <defs>
        <clipPath id="uk-flag-clip">
          <rect width="60" height="30" />
        </clipPath>
      </defs>
      <g clipPath="url(#uk-flag-clip)">
        <path fill="#012169" d="M0 0h60v30H0z" />
        <path stroke="#FFFFFF" strokeWidth="6" d="m0 0 60 30m0-30L0 30" />
        <path stroke="#C8102E" strokeWidth="2" d="m0 0 60 30m0-30L0 30" />
        <path stroke="#FFFFFF" strokeWidth="10" d="M30 0v30M0 15h60" />
        <path stroke="#C8102E" strokeWidth="6" d="M30 0v30M0 15h60" />
      </g>
    </svg>
  )
);

function App() {
  const [initialGoogleDocsState] = useState(() => {
    try {
      return {
        url: window.localStorage.getItem(GOOGLE_DOCS_URL_STORAGE_KEY) || '',
        error: null
      };
    } catch {
      return {
        url: '',
        error: 'Unable to restore the saved Google Docs link from this browser.'
      };
    }
  });
  const [initialCountryState] = useState(() => {
    try {
      return {
        country: window.localStorage.getItem(COUNTRY_OF_RESIDENCE_STORAGE_KEY) || '',
        error: null
      };
    } catch {
      return {
        country: '',
        error: 'Unable to restore the saved country of residence from this browser.'
      };
    }
  });
  const [initialResumeLanguageState] = useState(() => {
    try {
      const savedLanguage = window.localStorage.getItem(RESUME_LANGUAGE_STORAGE_KEY);
      return {
        language: RESUME_LANGUAGES.includes(savedLanguage) ? savedLanguage : 'en',
        error: null
      };
    } catch {
      return {
        language: 'en',
        error: 'Unable to restore the saved resume language from this browser.'
      };
    }
  });
  const [file, setFile] = useState(null);
  const [googleDocsUrl, setGoogleDocsUrl] = useState(initialGoogleDocsState.url);
  const [jobDescription, setJobDescription] = useState('');
  const [countryOfResidence, setCountryOfResidence] = useState(initialCountryState.country);
  const [resumeLanguage, setResumeLanguage] = useState(initialResumeLanguageState.language);
  const [loading, setLoading] = useState(false);
  const [coverLetterLoading, setCoverLetterLoading] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [extractingJobDescription, setExtractingJobDescription] = useState(false);
  const [result, setResult] = useState(null);
  const [countryEligibility, setCountryEligibility] = useState(null);
  const [recruiterJobTitle, setRecruiterJobTitle] = useState('');
  const [resumeHeaderTitle, setResumeHeaderTitle] = useState('');
  const [recruiterCompany, setRecruiterCompany] = useState('');
  const [error, setError] = useState(
    [initialGoogleDocsState.error, initialCountryState.error, initialResumeLanguageState.error].filter(Boolean).join(' ')
  );

  const handleResumeLanguageChange = (language) => {
    setResumeLanguage(language);
    setResult(null);
    setResumeHeaderTitle('');
    setCountryEligibility(null);
    setRecruiterJobTitle('');
    setRecruiterCompany('');
    try {
      window.localStorage.setItem(RESUME_LANGUAGE_STORAGE_KEY, language);
      setError(null);
    } catch {
      setError('Unable to save the resume language in this browser.');
    }
  };

  const handleExtractJobPage = async (url) => {
    if (!url.trim()) {
      setError('Enter a job page link to extract its description.');
      return;
    }

    setExtractingJobDescription(true);
    setError(null);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || '/api';
      const response = await axios.post(`${apiUrl}/extract-job-description`, { url: url.trim() });
      setJobDescription(response.data.job_description);
      setCoverLetter('');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Unable to extract the job description from that web link.');
    } finally {
      setExtractingJobDescription(false);
    }
  };

  const handleTailor = async () => {
    if (!file && !googleDocsUrl.trim()) {
      setError("Upload a resume file or enter a Google Docs link.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Please paste a job description.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setResumeHeaderTitle('');
    setCoverLetter('');
    setCountryEligibility(null);
    setRecruiterJobTitle('');
    setRecruiterCompany('');

    const formData = new FormData();
    if (file) {
      formData.append('resume_file', file);
    } else {
      formData.append('google_doc_url', googleDocsUrl.trim());
    }
    formData.append('job_description', jobDescription);
    const submittedCountryOfResidence = countryOfResidence.trim();
    formData.append('country_of_residence', submittedCountryOfResidence);
    formData.append('language', resumeLanguage);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '/api';
      const response = await axios.post(`${apiUrl}/tailor`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setResult(response.data.tailored_resume);
      setCountryEligibility(response.data.country_eligibility
        ? {
            ...response.data.country_eligibility,
            evaluatedCountry: submittedCountryOfResidence,
            evaluatedJobDescription: jobDescription
          }
        : null);
      setRecruiterJobTitle(response.data.job_title || '');
      setResumeHeaderTitle(response.data.header_title || '');
      setRecruiterCompany(response.data.company || '');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || "An error occurred while tailoring the resume.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCoverLetter = async () => {
    if (!file && !googleDocsUrl.trim()) {
      setError("Upload a resume file or enter a Google Docs link.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Please paste a job description.");
      return;
    }

    setCoverLetterLoading(true);
    setCoverLetter('');
    setError(null);
    const formData = new FormData();
    if (file) {
      formData.append('resume_file', file);
    } else {
      formData.append('google_doc_url', googleDocsUrl.trim());
    }
    formData.append('job_description', jobDescription);
    formData.append('language', resumeLanguage);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '/api';
      const response = await axios.post(`${apiUrl}/cover-letter`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      setCoverLetter(response.data.cover_letter);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || "An error occurred while generating the cover letter.");
    } finally {
      setCoverLetterLoading(false);
    }
  };

  const currentCountryEligibility = countryEligibility?.status === 'ineligible'
    && countryEligibility.evaluatedCountry === countryOfResidence.trim()
    && countryEligibility.evaluatedJobDescription === jobDescription
    ? countryEligibility
    : null;

  return (
    <div className="min-h-screen bg-[#f8fafc] py-8 px-4 sm:px-6 lg:px-8 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Background Decorative Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-blue-100/50 blur-[120px] rounded-full" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-indigo-100/50 blur-[120px] rounded-full" />
      </div>

      <div className="max-w-screen-2xl mx-auto relative">
        {error && (
          <div
            role="alert"
            className="fixed inset-x-4 top-4 z-50 flex items-start gap-3 rounded-2xl border border-red-200 bg-white p-4 text-red-800 shadow-2xl sm:left-auto sm:max-w-lg"
          >
            <FiAlertCircle className="mt-0.5 shrink-0 text-xl" aria-hidden="true" />
            <p className="flex-1 font-medium">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error message"
              className="shrink-0 rounded-lg p-1 text-red-700 transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              <FiX aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-2xl shadow-blue-500/30 mb-4 transform hover:scale-110 transition-transform duration-500 lg:w-12 lg:h-12 lg:mb-2">
            <FiCpu className="text-3xl text-white lg:text-2xl" />
          </div>
          <h1 className="text-4xl lg:text-3xl font-black text-slate-900 tracking-tight mb-3 lg:mb-1">
            AI <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">Resume Tailor</span>
          </h1>
          <p className="text-base lg:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Tailor your resume and create a job-specific cover letter with AI.
          </p>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-2 lg:items-stretch lg:gap-6">
          <section aria-label="Resume and job inputs" tabIndex={0} className="min-w-0">
          <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl shadow-slate-200/60 border border-white p-6 sm:p-10 xl:p-12 transition-all duration-500">
          <div className="space-y-10">
            <div className="grid items-stretch gap-6 md:grid-cols-2">
              <UploadSection
                file={file}
                onFileUpload={(selectedFile) => {
                  setFile(selectedFile);
                  setCoverLetter('');
                  if (selectedFile) {
                    setGoogleDocsUrl('');
                  } else {
                    try {
                      setGoogleDocsUrl(window.localStorage.getItem(GOOGLE_DOCS_URL_STORAGE_KEY) || '');
                    } catch {
                      setError('Unable to restore the saved Google Docs link from this browser.');
                    }
                  }
                }}
              />

              <div className="flex h-full flex-col space-y-4">
                <h2 className="min-h-8 text-2xl font-bold leading-8 text-slate-800 tracking-tight">Or use a Google Doc</h2>
                <label htmlFor="google-doc-url" className="flex min-h-72 flex-1 flex-col justify-center rounded-[2rem] border-2 border-slate-200 bg-slate-50/30 p-8">
                  <span className="mb-2 block text-lg font-bold text-slate-800">Google Docs link</span>
                  <input
                    id="google-doc-url"
                    type="url"
                    value={googleDocsUrl}
                    onChange={(event) => {
                      const url = event.target.value;
                      setGoogleDocsUrl(url);
                      setCoverLetter('');
                      if (url.trim()) setFile(null);
                      try {
                        if (url.trim()) {
                          window.localStorage.setItem(GOOGLE_DOCS_URL_STORAGE_KEY, url);
                        } else {
                          window.localStorage.removeItem(GOOGLE_DOCS_URL_STORAGE_KEY);
                        }
                        setError(null);
                      } catch {
                        setError('Unable to save the Google Docs link in this browser.');
                      }
                    }}
                    placeholder="https://docs.google.com/document/d/..."
                    autoComplete="url"
                    className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                  />
                  <span className="mt-2 block text-sm text-slate-500">
                    Your link is saved in this browser for next time. The document must be shared as “Anyone with the link.” Only one resume source can be used at a time.
                  </span>
                </label>
              </div>
            </div>

            <JobDescriptionInput
              value={jobDescription}
              onChange={(value) => {
                setJobDescription(value);
                setCoverLetter('');
              }}
              onExtractJobPage={handleExtractJobPage}
              extracting={extractingJobDescription}
            />

            <div className="flex flex-wrap items-end justify-center gap-3">
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-bold text-slate-700">Resume language</legend>
                <div className="flex gap-2">
                  {RESUME_LANGUAGES.map((language) => (
                    <button
                      key={language}
                      type="button"
                      aria-pressed={resumeLanguage === language}
                      onClick={() => handleResumeLanguageChange(language)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium outline-none transition focus:ring-4 focus:ring-blue-100 ${
                        resumeLanguage === language
                          ? 'border-blue-500 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <LanguageFlag language={language} />
                      <span>{language === 'fr' ? 'French' : 'English'}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <label htmlFor="country-of-residence" className="inline-flex items-center gap-3 text-sm font-bold text-slate-700">
                <span>Country of residence</span>
                <select
                  id="country-of-residence"
                  value={countryOfResidence}
                  onChange={(event) => {
                    const country = event.target.value;
                    setCountryOfResidence(country);
                    try {
                      if (country) {
                        window.localStorage.setItem(COUNTRY_OF_RESIDENCE_STORAGE_KEY, country);
                      } else {
                        window.localStorage.removeItem(COUNTRY_OF_RESIDENCE_STORAGE_KEY);
                      }
                      setError(null);
                    } catch {
                      setError('Unable to save the country of residence in this browser.');
                    }
                  }}
                  className="max-w-48 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                >
                  <option value="">Select a country</option>
                  {COUNTRIES.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              </label>
            </div>

            <button
              onClick={handleTailor}
              disabled={loading || extractingJobDescription || coverLetterLoading}
              className={`w-full py-5 rounded-2xl font-bold text-xl text-white transition-all duration-500 shadow-xl overflow-hidden relative group ${
                loading || extractingJobDescription || coverLetterLoading
                  ? 'bg-slate-400 cursor-not-allowed' 
                  : 'bg-slate-900 hover:bg-slate-800 hover:shadow-slate-300/50 hover:-translate-y-1 active:scale-[0.98]'
              }`}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <span className="relative z-10 flex items-center justify-center">
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing with AI...
                  </>
                ) : (
                  'Generate Tailored Resume'
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={handleGenerateCoverLetter}
              disabled={loading || extractingJobDescription || coverLetterLoading}
              className="w-full rounded-2xl border-2 border-indigo-200 bg-white py-4 font-bold text-lg text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
            >
              {coverLetterLoading ? 'Generating cover letter...' : 'Generate Cover Letter'}
            </button>
          </div>
          </div>
          </section>

          <section aria-label="Generated documents preview" tabIndex={0} className="min-w-0">
            <ResultViewer
              tailoredResume={result}
              language={resumeLanguage}
              onError={setError}
              loading={loading}
              jobTitle={recruiterJobTitle}
              headerTitle={resumeHeaderTitle}
              company={recruiterCompany}
              countryEligibility={currentCountryEligibility}
              onJobTitleChange={setRecruiterJobTitle}
              onCompanyChange={setRecruiterCompany}
              coverLetter={coverLetter}
              coverLetterLoading={coverLetterLoading}
            />
            <CoverLetterResult
              coverLetter={coverLetter}
              company={recruiterCompany}
              loading={coverLetterLoading}
              onChange={setCoverLetter}
              onError={setError}
            />
          </section>
        </div>
        
        <footer className="mt-8 text-center text-slate-400 text-sm font-medium">
          Built with advanced AI to help you land your next big role.
        </footer>
      </div>
    </div>
  );
}

export default App;
