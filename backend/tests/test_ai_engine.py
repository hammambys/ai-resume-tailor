import os
import unittest
from unittest.mock import Mock, patch

from services.ai_engine import tailor_resume


class AIEngineTests(unittest.TestCase):
    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("services.ai_engine.groq.Groq")
    def test_tailor_resume_requests_french_output(self, groq_client):
        response = Mock()
        response.choices = [Mock(message=Mock(content='{"summary":"Expérience professionnelle"}'))]
        groq_client.return_value.chat.completions.create.return_value = response

        tailor_resume("Resume text", "Developer", language="fr")

        prompt = groq_client.return_value.chat.completions.create.call_args.kwargs["messages"][1]["content"]
        self.assertIn("Write all resume content in French.", prompt)
        self.assertIn("Keep the JSON keys exactly as specified below.", prompt)
        self.assertIn(
            'Translate the "job_title" value and each "experience" "role" into French',
            prompt,
        )
        self.assertIn(
            'Preserve every "projects" "name" literally',
            prompt,
        )
        self.assertIn(
            'List 2-4 concise personal hobbies or activities relevant to the job description',
            prompt,
        )
        self.assertIn(
            '"Reading", "Coding", "Hackathons and tech meetups"',
            prompt,
        )
        self.assertIn(
            'Activities like coding and attending tech meetups are valid interests',
            prompt,
        )
        self.assertIn(
            'do not list tools, technologies, professional skills, or job responsibilities',
            prompt,
        )
        self.assertIn(
            '"interests_are_suggestions": Boolean',
            prompt,
        )

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("services.ai_engine.groq.Groq")
    def test_tailor_resume_defaults_to_english(self, groq_client):
        response = Mock()
        response.choices = [Mock(message=Mock(content='{"summary":"Professional experience"}'))]
        groq_client.return_value.chat.completions.create.return_value = response

        tailor_resume("Resume text", "Developer")

        prompt = groq_client.return_value.chat.completions.create.call_args.kwargs["messages"][1]["content"]
        self.assertIn("Write all resume content in English.", prompt)


if __name__ == "__main__":
    unittest.main()
