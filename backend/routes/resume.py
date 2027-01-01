from flask import Blueprint, request, jsonify
from werkzeug.exceptions import BadRequest
from services.file_parser import parse_file
from services.google_docs import GoogleDocsError, fetch_google_doc_text
from services.linkedin_jobs import LinkedInJobError, fetch_job_description
from services.text_cleaner import clean_text
from services.ai_engine import generate_cover_letter, tailor_resume

resume_bp = Blueprint('resume', __name__)

@resume_bp.route('/extract-job-description', methods=['POST'])
def extract_job_description():
    if not request.is_json:
        return jsonify({'error': 'Send the job page link as JSON.'}), 400

    try:
        payload = request.get_json()
    except BadRequest:
        return jsonify({'error': 'Send valid JSON containing the job page link.'}), 400
    if not isinstance(payload, dict):
        return jsonify({'error': 'Send the job page link as JSON.'}), 400

    job_url = payload.get('url')
    if not isinstance(job_url, str) or not job_url.strip():
        return jsonify({'error': 'A job page link is required.'}), 400

    try:
        description = fetch_job_description(job_url)
        return jsonify({'job_description': description})
    except LinkedInJobError as e:
        return jsonify({'error': str(e)}), e.status_code


@resume_bp.route('/cover-letter', methods=['POST'])
def cover_letter():
    try:
        resume_file = request.files.get('resume_file')
        google_doc_url = request.form.get('google_doc_url', '').strip()
        has_resume_file = resume_file is not None and bool(resume_file.filename)

        if has_resume_file and google_doc_url:
            return jsonify({'error': 'Upload a resume file or enter a Google Docs link, not both.'}), 400

        if not has_resume_file and not google_doc_url:
            if resume_file is not None:
                return jsonify({'error': 'Empty file provided'}), 400
            return jsonify({'error': 'Upload a resume file or enter a Google Docs link.'}), 400

        job_description = request.form.get('job_description', '').strip()
        if not job_description:
            return jsonify({'error': 'Job description is required'}), 400

        language = request.form.get('language', 'en').strip().lower()
        if language not in {'en', 'fr'}:
            return jsonify({'error': 'Cover letter language must be English or French.'}), 400

        raw_text = (
            fetch_google_doc_text(google_doc_url)
            if google_doc_url
            else parse_file(resume_file)
        )
        if not raw_text:
            return jsonify({'error': 'Could not extract text from the file'}), 400

        generated_letter = generate_cover_letter(clean_text(raw_text), job_description, language)
        return jsonify({'success': True, 'cover_letter': generated_letter})

    except GoogleDocsError as e:
        return jsonify({'error': str(e)}), e.status_code
    except Exception as e:
        print(f"Error generating cover letter: {str(e)}")
        return jsonify({'error': 'An internal error occurred while generating the cover letter.'}), 500


@resume_bp.route('/tailor', methods=['POST'])
def tailor():
    # ... (existing code)
    try:
        resume_file = request.files.get('resume_file')
        google_doc_url = request.form.get('google_doc_url', '').strip()
        has_resume_file = resume_file is not None and bool(resume_file.filename)

        if has_resume_file and google_doc_url:
            return jsonify({'error': 'Upload a resume file or enter a Google Docs link, not both.'}), 400

        if not has_resume_file and not google_doc_url:
            if resume_file is not None:
                return jsonify({'error': 'Empty file provided'}), 400
            return jsonify({'error': 'Upload a resume file or enter a Google Docs link.'}), 400

        job_description = request.form.get('job_description', '').strip()
        if not job_description:
            return jsonify({'error': 'Job description is required'}), 400
        country_of_residence = request.form.get('country_of_residence', '').strip()
        language = request.form.get('language', 'en').strip().lower()
        if language not in {'en', 'fr'}:
            return jsonify({'error': 'Resume language must be English or French.'}), 400

        raw_text = (
            fetch_google_doc_text(google_doc_url)
            if google_doc_url
            else parse_file(resume_file)
        )
        if not raw_text:
            return jsonify({'error': 'Could not extract text from the file'}), 400

        cleaned_text = clean_text(raw_text)
        tailored_resume = tailor_resume(cleaned_text, job_description, country_of_residence, language)
        job_title = tailored_resume.pop('job_title', '')
        header_title = tailored_resume.pop('header_title', '')
        company = tailored_resume.pop('company', '')
        country_eligibility = tailored_resume.pop('country_eligibility', {})
        if not isinstance(country_eligibility, dict):
            country_eligibility = {}
        eligibility_status = country_eligibility.get('status')
        if eligibility_status not in {'eligible', 'ineligible', 'unclear'}:
            eligibility_status = 'unclear'
        eligibility_reason = country_eligibility.get('reason', '')

        return jsonify({
            'success': True,
            'original_length': len(cleaned_text),
            'tailored_resume': tailored_resume,
            'job_title': job_title if isinstance(job_title, str) else '',
            'header_title': header_title if isinstance(header_title, str) else '',
            'company': company if isinstance(company, str) else '',
            'country_eligibility': {
                'status': eligibility_status,
                'reason': eligibility_reason if isinstance(eligibility_reason, str) else ''
            }
        })

    except GoogleDocsError as e:
        return jsonify({'error': str(e)}), e.status_code
    except Exception as e:
        print(f"Error processing request: {str(e)}")
        return jsonify({'error': 'An internal error occurred during processing.'}), 500
