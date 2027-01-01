import json
import socket
import unittest
from unittest.mock import patch

import httpx
from flask import Flask

from routes.resume import resume_bp
from services import linkedin_jobs


HTTPX_CLIENT = httpx.Client


class LinkedInJobsTests(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.register_blueprint(resume_bp, url_prefix="/api")
        self.client = app.test_client()

    def test_rejects_non_linkedin_hosts(self):
        with self.assertRaises(linkedin_jobs.LinkedInJobError):
            linkedin_jobs.fetch_linkedin_job_description(
                "https://www.linkedin.com.evil.example/jobs/view/123456789/"
            )

    def test_rejects_links_that_are_not_specific_job_postings(self):
        with self.assertRaisesRegex(
            linkedin_jobs.LinkedInJobError, "specific job posting"
        ):
            linkedin_jobs.fetch_linkedin_job_description(
                "https://www.linkedin.com/jobs/search/?keywords=developer"
            )

    def test_extracts_job_posting_description_from_json_ld(self):
        html = """
        <html><script type="application/ld+json">
        {"@type":"JobPosting","description":"<p>Build reliable software.</p><ul><li>Use Python</li></ul>"}
        </script></html>
        """

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.\nUse Python")

    def test_extracts_description_from_linkedin_page_content(self):
        html = """
        <div class="show-more-less-html__markup">
          <p>Build reliable software.</p>
          <ul><li>Use Python</li></ul>
          <button>Show more</button>
          <button>Show less</button>
        </div>
        """

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.\nUse Python")

    def test_extracts_description_from_generic_careers_page_content(self):
        html = """
        <main>
          <div class="job-description-content">
            <p>Build reliable software.</p>
            <ul><li>Use Python</li></ul>
          </div>
        </main>
        """

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.\nUse Python")

    def test_removes_trailing_controls_from_json_ld_description(self):
        html = """
        <script type="application/ld+json">
        {"@type":"JobPosting","description":"<p>Build reliable software.</p><span>Show more</span><span>Show less</span>"}
        </script>
        """

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.")

    def test_removes_linkedin_login_and_job_metadata_from_description(self):
        login_prompt = """
        Join or sign in to find your next job
        Join to apply for the Full Stack developer role at BambooHR
        Email or phone
        Password
        Show
        Forgot password?
        Sign in
        Sign in with Email
        or
        New to LinkedIn? Join now
        By clicking Continue to join or sign in, you agree to LinkedIn’s User Agreement, Privacy Policy, and Cookie Policy.
        """
        description_html = (
            f"{login_prompt}{login_prompt}<p>Build reliable software.</p>"
            "<p>Use Python.</p><p>Show more</p><p>Show less</p>"
            "<p>Seniority level</p><p>Entry level</p><p>Employment type</p>"
            "<p>Full-time</p><p>Industries</p><p>Human Resources Services</p>"
            "<p>Referrals increase your chances of interviewing at BambooHR by 2x</p>"
            "<p>See who you know</p>"
        )
        json_ld = json.dumps({
            "@type": "JobPosting",
            "description": description_html,
        })
        html = f'<script type="application/ld+json">{json_ld}</script>'

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.\nUse Python.")

    def test_removes_linkedin_save_job_login_prompt(self):
        description_html = (
            "Join or sign in to save this job\n"
            "Join to save Full Stack developer at BambooHR\n"
            "Email or phone\nPassword\nShow\nForgot password?\nSign in\n"
            "Sign in with Email\nor\nNew to LinkedIn? Join now\n"
            "By clicking Continue to join or sign in, you agree to LinkedIn’s "
            "User Agreement, Privacy Policy, and Cookie Policy.\n"
            "<p>Build reliable software.</p>"
        )
        json_ld = json.dumps({
            "@type": "JobPosting",
            "description": description_html,
        })
        html = f'<script type="application/ld+json">{json_ld}</script>'

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.")

    def test_ignores_valueless_html_attributes(self):
        html = """
        <div class>
          <div class="show-more-less-html__markup">
            <p>Build reliable software.</p>
          </div>
        </div>
        """

        description = linkedin_jobs._extract_job_description(html)

        self.assertEqual(description, "Build reliable software.")

    def test_fetches_canonical_public_job_page(self):
        requested_urls = []
        page = """
        <script type="application/ld+json">
        {"@type":"JobPosting","description":"<p>Software Engineer</p>"}
        </script>
        """

        def handle_request(request):
            requested_urls.append(str(request.url))
            return httpx.Response(
                200,
                headers={"content-type": "text/html"},
                text=page,
            )

        def make_client(*args, **kwargs):
            return HTTPX_CLIENT(
                transport=httpx.MockTransport(handle_request),
                *args,
                **kwargs,
            )

        with patch.object(linkedin_jobs.httpx, "Client", side_effect=make_client):
            description = linkedin_jobs.fetch_linkedin_job_description(
                "https://www.linkedin.com/jobs/view/123456789/?trackingId=ignored"
            )

        self.assertEqual(description, "Software Engineer")
        self.assertEqual(
            requested_urls,
            ["https://www.linkedin.com/jobs/view/123456789/"],
        )

    def test_does_not_follow_redirects(self):
        requested_urls = []

        def handle_request(request):
            requested_urls.append(str(request.url))
            return httpx.Response(
                302,
                headers={"location": "https://example.com/internal"},
            )

        def make_client(*args, **kwargs):
            return HTTPX_CLIENT(
                transport=httpx.MockTransport(handle_request),
                *args,
                **kwargs,
            )

        with patch.object(linkedin_jobs.httpx, "Client", side_effect=make_client):
            with self.assertRaises(linkedin_jobs.LinkedInJobError):
                linkedin_jobs.fetch_linkedin_job_description(
                    "https://www.linkedin.com/jobs/view/123456789/"
                )

        self.assertEqual(len(requested_urls), 1)
        self.assertEqual(set(requested_urls), {"https://www.linkedin.com/jobs/view/123456789/"})

    def test_retries_temporary_linkedin_failure(self):
        requested_urls = []
        page = """
        <script type="application/ld+json">
        {"@type":"JobPosting","description":"<p>Software Engineer</p>"}
        </script>
        """

        def handle_request(request):
            requested_urls.append(str(request.url))
            if len(requested_urls) == 1:
                return httpx.Response(503)
            return httpx.Response(
                200,
                headers={"content-type": "text/html"},
                text=page,
            )

        def make_client(*args, **kwargs):
            return HTTPX_CLIENT(
                transport=httpx.MockTransport(handle_request),
                *args,
                **kwargs,
            )

        with (
            patch.object(linkedin_jobs.httpx, "Client", side_effect=make_client),
            patch.object(linkedin_jobs.time, "sleep"),
        ):
            description = linkedin_jobs.fetch_linkedin_job_description(
                "https://www.linkedin.com/jobs/view/123456789/"
            )

        self.assertEqual(description, "Software Engineer")
        self.assertEqual(len(requested_urls), 2)

    def test_fetches_public_careers_page_without_following_redirects(self):
        requested_urls = []
        page = """
        <script type="application/ld+json">
        {"@type":"JobPosting","description":"<p>Build accessible products.</p>"}
        </script>
        """

        def handle_request(request):
            requested_urls.append(str(request.url))
            return httpx.Response(
                200,
                headers={"content-type": "text/html"},
                text=page,
            )

        def make_client(*args, **kwargs):
            return HTTPX_CLIENT(
                transport=httpx.MockTransport(handle_request),
                *args,
                **kwargs,
            )

        public_address = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("93.184.216.34", 443))]
        with (
            patch.object(linkedin_jobs.socket, "getaddrinfo", return_value=public_address),
            patch.object(linkedin_jobs.httpx, "Client", side_effect=make_client),
        ):
            description = linkedin_jobs.fetch_job_description(
                "https://careers.example.com/jobs/123?source=site#details"
            )

        self.assertEqual(description, "Build accessible products.")
        self.assertEqual(
            requested_urls,
            ["https://careers.example.com/jobs/123?source=site"],
        )

    def test_rejects_non_public_job_page_hosts(self):
        with self.assertRaisesRegex(
            linkedin_jobs.LinkedInJobError, "publicly accessible"
        ):
            with patch.object(
                linkedin_jobs.socket,
                "getaddrinfo",
                return_value=[
                    (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))
                ],
            ):
                linkedin_jobs.fetch_job_description("https://careers.example.com/job")

    @patch(
        "routes.resume.fetch_job_description",
        return_value="Build reliable software.",
    )
    def test_extract_route_returns_job_description(self, fetch_job):
        response = self.client.post(
            "/api/extract-job-description",
            json={"url": "https://careers.example.com/jobs/123456789"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json["job_description"],
            "Build reliable software.",
        )
        fetch_job.assert_called_once_with(
            "https://careers.example.com/jobs/123456789"
        )

    def test_extract_route_requires_link(self):
        response = self.client.post("/api/extract-job-description", json={})

        self.assertEqual(response.status_code, 400)
        self.assertIn("required", response.json["error"])

    def test_extract_route_rejects_invalid_json(self):
        response = self.client.post(
            "/api/extract-job-description",
            data="{",
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("valid JSON", response.json["error"])


if __name__ == "__main__":
    unittest.main()
