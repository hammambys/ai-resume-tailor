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
            'Translate the "job_title" value, each "experience" "role", and every "projects" "name" into French',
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
