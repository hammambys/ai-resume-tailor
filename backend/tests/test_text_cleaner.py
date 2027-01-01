import unittest

from services.text_cleaner import (
    clean_text,
    extract_resume_interests,
    limit_resume_skills,
    preserve_project_names,
    preserve_resume_interests,
    sanitize_generated_resume,
    truncate_source_text,
    validate_resume_header_title,
)


class TextCleanerTests(unittest.TestCase):
    def test_extracts_explicit_interests_until_next_section(self):
        resume_text = "Interests\n- Hiking\n- Photography\nSkills\n- Python"

        interests = extract_resume_interests(resume_text)

        self.assertEqual(interests, ["Hiking", "Photography"])

    def test_preserves_source_interests_when_generated_list_is_empty(self):
        resume = {"interests": [], "interests_are_suggestions": False}

        preserved = preserve_resume_interests(
            "Centres d'intérêt: randonnée, photographie\nCompétences\nPython",
            resume,
        )

        self.assertEqual(preserved["interests"], ["randonnée", "photographie"])
        self.assertFalse(preserved["interests_are_suggestions"])

    def test_does_not_replace_generated_interests(self):
        resume = {"interests": ["Running"]}

        preserved = preserve_resume_interests("Interests\nHiking", resume)

        self.assertEqual(preserved["interests"], ["Running"])

    def test_truncates_source_text_with_marker(self):
        source = "A" * 100

        truncated = truncate_source_text(source, 20)

        self.assertLessEqual(len(truncated), 50)
        self.assertTrue(truncated.endswith("[Source text truncated]"))

    def test_rejects_header_title_not_supported_by_resume_role(self):
        resume = {
            "header_title": "Database Administrator",
            "experience": [{"role": "Software Engineer"}],
        }

        validated = validate_resume_header_title(resume)

        self.assertEqual(validated["header_title"], "")

    def test_accepts_exact_supported_header_title(self):
        resume = {
            "header_title": "Software Engineer",
            "experience": [{"role": "Software Engineer"}],
        }

        validated = validate_resume_header_title(resume)

        self.assertEqual(validated["header_title"], "Software Engineer")

    def test_limits_resume_skills_to_twenty_unique_entries(self):
        resume = {"skills": [f"Skill {index}" for index in range(25)]}

        limited = limit_resume_skills(resume)

        self.assertEqual(len(limited["skills"]), 20)
        self.assertEqual(limited["skills"][19], "Skill 19")

    def test_preserves_project_name_parenthetical_qualifier(self):
        resume = {"projects": [{"name": "TSMED"}]}

        preserved = preserve_project_names(
            "Projects\nTSMED (Freelance Project)\n- Built a platform",
            resume,
        )

        self.assertEqual(preserved["projects"][0]["name"], "TSMED (Freelance Project)")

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
