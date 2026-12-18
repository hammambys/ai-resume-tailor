import unittest

from services.text_cleaner import clean_text, sanitize_generated_resume


class TextCleanerTests(unittest.TestCase):
    def test_preserves_french_accents_in_source_text(self):
        self.assertEqual(clean_text("François est ingénieur à Montréal."), "François est ingénieur à Montréal.")

    def test_replaces_em_dashes_in_generated_resume(self):
        resume = {
            "summary": "Built APIs — including Flask.",
            "experience": [
                {
                    "role": "Engineer",
                    "responsibilities": ["Led the team — shipped weekly."],
                }
            ],
        }

        sanitized = sanitize_generated_resume(resume)

        self.assertNotIn("\u2014", sanitized["summary"])
        self.assertEqual(sanitized["summary"], "Built APIs - including Flask.")
        self.assertEqual(
            sanitized["experience"][0]["responsibilities"][0],
            "Led the team - shipped weekly.",
        )
