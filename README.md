# AI Resume Tailor

AI Resume Tailor is a full-stack web application that creates a job-specific resume and cover letter from an existing resume and a job description.

The React frontend provides resume uploading, Google Docs import, job-description extraction, English/French output, resume editing, country eligibility feedback, PDF downloads, and recruiter-message generation. The Flask backend parses resume files, imports public documents and LinkedIn job postings, and uses the Groq API to generate structured, tailored content.

## Features

- Upload a resume as PDF or TXT.
- Import a resume from a public Google Docs link.
- Paste a job description or extract it from a LinkedIn Jobs URL.
- Tailor experience, projects, skills, education, certifications, and training to the role.
- Generate the result in English or French.
- Review country eligibility only when the job description contains an explicit geographic restriction.
- Edit generated resume content in the browser.
- Choose between two ATS-friendly PDF resume layouts.
- Download the resume or cover letter as PDF.
- Copy the resume or cover letter to the clipboard.
- Generate a short recruiter message for the selected job.
- Persist the Google Docs URL, country, language, and selected template in browser local storage.

## Technology Stack

### Frontend

- React 19
- Vite 8
- Tailwind CSS 4
- Axios
- React Dropzone
- React Markdown
- React PDF Renderer
- React Icons

### Backend

- Python 3.12
- Flask
- Flask-CORS
- Groq Python SDK
- Gunicorn
- PyPDF2
- httpx
- python-dotenv
- FPDF2

## Project Structure

```text
ai-resume-tailor/
├── backend/
│   ├── app.py                  # Flask app factory and frontend serving
│   ├── requirements.txt        # Python dependencies
│   ├── routes/
│   │   └── resume.py           # Resume, cover-letter, and job extraction routes
│   ├── services/
│   │   ├── ai_engine.py        # Groq prompts and response parsing
│   │   ├── file_parser.py      # PDF and TXT resume parsing
│   │   ├── google_docs.py      # Public Google Docs text retrieval
│   │   ├── linkedin_jobs.py    # LinkedIn job-description extraction
│   │   └── text_cleaner.py     # Resume text and AI response cleanup
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── components/         # Upload, results, editor, and PDF templates
│   │   ├── constants/          # Localized resume section titles
│   │   └── utils/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
├── Dockerfile                  # Combined frontend/backend production image
├── render.yaml                 # Render deployment configuration
├── resume-template.docx        # Source Word resume template
└── start-resume-tailor.bat     # Windows local development launcher
```

## Requirements

- Python 3.11 or 3.12
- Node.js 20 or newer
- npm
- A Groq API key

## Environment Variables

### Backend

Set these variables in `backend/.env` or in the deployment environment:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
PORT=10000
```

`GROQ_API_KEY` is required. `GROQ_MODEL` is optional and defaults to `llama-3.3-70b-versatile`. `PORT` is used by the production container startup command and defaults to `10000`.

### Frontend

The frontend uses same-origin `/api` URLs by default during local development. Copy `frontend/.env.example` to `frontend/.env` only if the API is hosted on a separate origin:

```env
VITE_API_URL=https://your-api-host.example/api
```

## Local Development

### Windows quick start

From the project root, run:

```bat
start-resume-tailor.bat
```

This starts the Flask API on port `5000` and the Vite development server, and stops earlier matching API/UI processes before launching the new pair.

### Manual setup

Create the backend environment and install dependencies:

```bat
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` with `GROQ_API_KEY`, then start the API:

```bat
python app.py
```

The API runs at `http://127.0.0.1:5000`.

In a separate terminal, install and start the frontend:

```bat
cd frontend
npm install
npm run dev
```

Vite proxies `/api` requests to the Flask server, so the normal local frontend URL is used without a separate `VITE_API_URL`.

## API

All application API routes are prefixed with `/api`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/api/extract-job-description` | Extract a job description from a supported job-page link |
| `POST` | `/api/tailor` | Parse a resume and generate a structured tailored resume |
| `POST` | `/api/cover-letter` | Generate a tailored cover letter |

### Tailor request

Send `multipart/form-data` with one resume source and the job details:

- `resume_file`: PDF or TXT file, or
- `google_doc_url`: a public HTTPS Google Docs document URL
- `job_description`: the target job description
- `country_of_residence`: optional country name
- `language`: `en` or `fr`

Do not submit both `resume_file` and `google_doc_url`.

### Example response

```json
{
  "success": true,
  "original_length": 4280,
  "tailored_resume": {
    "name": "Candidate Name",
    "summary": "Tailored professional summary",
    "experience": [],
    "education": [],
    "skills": []
  },
  "job_title": "Software Engineer",
  "company": "Example Company",
  "country_eligibility": {
    "status": "unclear",
    "reason": ""
  }
}
```

The cover-letter endpoint accepts the same resume source, `job_description`, and `language` fields. It returns:

```json
{
  "success": true,
  "cover_letter": "Generated cover letter text"
}
```

## Resume and Job Sources

### Supported resume formats

- PDF: text is extracted with PyPDF2.
- TXT: UTF-8 text is read with invalid bytes ignored.

Scanned PDF files may not contain extractable text. Image-only resumes should be converted to searchable PDF or TXT before upload.

### Google Docs

Google Docs links must point to `https://docs.google.com/document/...`. The document must allow public export or “Anyone with the link” access.

### LinkedIn job pages

The backend validates public job links, restricts requests to approved network destinations, limits response size, and extracts JSON-LD or page-description content. Extracted text is cleaned before it is returned to the frontend.

## AI Behavior

The Groq integration is designed to:

- Preserve factual resume details.
- Avoid unsupported metrics and fabricated skills.
- Prioritize relevant supported experience and projects.
- Return fixed JSON fields for resume rendering.
- Translate output in French where requested.
- Keep proper nouns and technical names consistent.
- Perform a strict spelling and grammar proofreading pass across every generated resume value and cover letter.
- Generate interests only from interests explicitly present in the resume.
- Report explicit country eligibility restrictions as `eligible`, `ineligible`, or `unclear`.

AI output should still be reviewed before use.

## Frontend Commands

Run these commands from `frontend/`:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build in `frontend/dist` |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the built frontend |

## Backend Tests

From `backend/` with the virtual environment active:

```bat
python -m unittest discover -s tests -v
```

The test suite covers text cleaning, LinkedIn extraction, Google Docs access, and Groq prompt behavior.

## Production Build

Build the combined Docker image from the repository root:

```bat
docker build -t ai-resume-tailor .
docker run --rm -p 10000:10000 -e GROQ_API_KEY=your_groq_api_key ai-resume-tailor
```

Open `http://localhost:10000`. The Docker build compiles the React frontend, copies the production assets into the Python app, and serves the API and frontend from one Gunicorn process.

The production container exposes port `10000` and checks `/health`.

## Render Deployment

`render.yaml` defines a Docker web service named `resume-tailor` with:

- Runtime: Docker
- Health check: `/health`
- `GROQ_API_KEY`: configured manually in the Render environment
- `GROQ_MODEL`: `llama-3.3-70b-versatile`

After creating the service, set `GROQ_API_KEY` as a secret in the Render dashboard. Do not commit API keys or populate `.env` files with production credentials.

## Security and Privacy Notes

- Resume content is sent to the configured Groq model for processing.
- Google Docs and job-page URLs are fetched by the backend.
- Uploaded files are processed without a database or persistent file store.
- Browser preferences and URLs are stored only in local storage.
- Keep API keys outside source control.
