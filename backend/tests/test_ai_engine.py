import os
import unittest
from unittest.mock import Mock, patch

from services.ai_engine import generate_cover_letter, tailor_resume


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
        self.assertIn("action verb in the infinitive", prompt)
        self.assertIn("not the past tense", prompt)
        self.assertIn("Do not generate or translate section titles.", prompt)
        self.assertIn("The application supplies fixed localized section titles", prompt)
        self.assertIn(
            'Translate the "job_title", each "experience" "role", every degree/diploma',
            prompt,
        )
        self.assertIn(
            "Translate translatable words in university and educational institution names into French",
            prompt,
        )
        self.assertIn(
            '"name" (translated into French, preserving the original meaning',
            prompt,
        )
        self.assertIn('"description" (a list of concise, tailored bullet points)', prompt)
        self.assertIn(
            "Freely rephrase, reorganize, and prioritize experience and project bullets",
            prompt,
        )
        self.assertIn("never add quantified achievements that are not in the resume", prompt)
        self.assertIn('every degree/diploma, project name, and city/country location', prompt)
        self.assertIn('"Tunis, Tunisia" as "Tunis, Tunisie"', prompt)
        self.assertIn(
            'Translate month names and date ranges in every duration/date field into French',
            prompt,
        )
        self.assertIn('"January 2020 - March 2022" becomes "janvier 2020 - mars 2022"', prompt)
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
        self.assertNotIn("action verb in the infinitive", prompt)

    @patch.dict(os.environ, {"GROQ_API_KEY": "test-key"})
    @patch("services.ai_engine.groq.Groq")
    def test_generate_cover_letter_uses_requested_language(self, groq_client):
        response = Mock()
        response.choices = [Mock(message=Mock(content="Madame, Monsieur"))]
        groq_client.return_value.chat.completions.create.return_value = response

        letter = generate_cover_letter("Resume text", "Developer", language="fr")

        prompt = groq_client.return_value.chat.completions.create.call_args.kwargs["messages"][1]["content"]
        self.assertIn("Write the cover letter in French.", prompt)
        self.assertIn("Open by expressing genuine interest in the hiring company and the specific job.", prompt)
        self.assertEqual(letter, "Madame, Monsieur")


if __name__ == "__main__":
    unittest.main()
