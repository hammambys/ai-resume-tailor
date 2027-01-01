import re

EM_DASH = "\u2014"
EN_DASH = "\u2013"
INTERESTS_HEADER = re.compile(
    r"^\s*(?:(?:personal\s+)?interests?|hobbies(?:\s*(?:and|&)\s*interests?)?|"
    r"centres?\s+d['’]int[eé]r[eê]ts?|loisirs)\s*:?\s*(.*)$",
    re.IGNORECASE,
)
RESUME_SECTION_HEADER = re.compile(
    r"^\s*(?:summary|profile|objective|experience|work experience|professional experience|"
    r"employment history|education|academic background|skills|technical skills|projects|"
    r"languages|certifications|trainings?|awards|references|volunteer experience|publications|"
    r"résumé|resume|compétences|expérience professionnelle|formation|langues|certifications|"
    r"centres? d['’]int[eé]r[eê]ts?|loisirs)\s*:?\s*$",
    re.IGNORECASE,
)


def replace_fancy_dashes(text: str) -> str:
    return text.replace(EM_DASH, "-").replace(EN_DASH, "-")


def sanitize_generated_resume(value):
    if isinstance(value, str):
        return replace_fancy_dashes(value)
    if isinstance(value, list):
        return [sanitize_generated_resume(item) for item in value]
    if isinstance(value, dict):
        return {key: sanitize_generated_resume(item) for key, item in value.items()}
    return value


def extract_resume_interests(resume_text: str) -> list[str]:
    """Read explicit interest entries from a clearly labeled resume section."""
    lines = resume_text.splitlines()
    section_lines = []
    in_interests_section = False

    for line in lines:
        header_match = INTERESTS_HEADER.match(line)
        if header_match:
            in_interests_section = True
            if header_match.group(1).strip():
                section_lines.append(header_match.group(1).strip())
            continue
        if in_interests_section and RESUME_SECTION_HEADER.match(line):
            break
        if in_interests_section and line.strip():
            section_lines.append(line.strip())

    entries = []
    for line in section_lines:
        line = re.sub(r"^\s*[-*•·]\s*", "", line).strip(" \t,;|")
        if line:
            entries.extend(part.strip() for part in re.split(r"\s*[;|]\s*", line) if part.strip())

    if len(entries) == 1:
        entries = [part.strip() for part in re.split(r"\s*,\s*", entries[0]) if part.strip()]
    return entries


def preserve_resume_interests(resume_text: str, generated_resume):
    """Use explicit source interests when the generated resume omitted them."""
    if not isinstance(generated_resume, dict):
        return generated_resume

    interests = generated_resume.get("interests")
    if isinstance(interests, list) and any(
        isinstance(interest, str) and interest.strip() for interest in interests
    ):
        return generated_resume

    source_interests = extract_resume_interests(resume_text)
    if source_interests:
        generated_resume["interests"] = source_interests
        generated_resume["interests_are_suggestions"] = False
    return generated_resume


def preserve_project_names(resume_text: str, generated_resume):
    """Restore complete project names with parenthetical qualifiers from the source resume."""
    if not isinstance(generated_resume, dict):
        return generated_resume

    projects = generated_resume.get("projects")
    if not isinstance(projects, list):
        return generated_resume

    for project in projects:
        if not isinstance(project, dict):
            continue
        generated_name = project.get("name")
        if not isinstance(generated_name, str):
            continue

        generated_name = generated_name.strip()
        source_match = re.search(
            rf"(?<![A-Za-z0-9])({re.escape(generated_name)}\s*\([^()\r\n]+\))",
            resume_text,
            flags=re.IGNORECASE,
        )
        if source_match:
            project["name"] = source_match.group(1).strip()

    return generated_resume


def limit_resume_skills(generated_resume):
    """Limit the main resume skills list to the 20 highest-priority entries."""
    if not isinstance(generated_resume, dict):
        return generated_resume

    skills = generated_resume.get("skills")
    if not isinstance(skills, list):
        return generated_resume

    limited_skills = []
    seen = set()
    for skill in skills:
        if not isinstance(skill, str):
            continue
        normalized = skill.strip()
        key = normalized.casefold()
        if not normalized or key in seen:
            continue
        seen.add(key)
        limited_skills.append(normalized)
        if len(limited_skills) == 20:
            break

    generated_resume["skills"] = limited_skills
    return generated_resume


def validate_resume_header_title(generated_resume):
    """Keep only a header title that is an exact role/title from the generated resume."""
    if not isinstance(generated_resume, dict):
        return generated_resume

    header_title = generated_resume.get("header_title")
    if not isinstance(header_title, str):
        generated_resume["header_title"] = ""
        return generated_resume

    normalized_header = re.sub(r"\s+", " ", header_title).strip().casefold()
    if not normalized_header:
        generated_resume["header_title"] = ""
        return generated_resume

    experience = generated_resume.get("experience")
    supported_roles = set()
    if isinstance(experience, list):
        for item in experience:
            if not isinstance(item, dict):
                continue
            role = item.get("role") or item.get("title")
            if isinstance(role, str):
                normalized_role = re.sub(r"\s+", " ", role).strip().casefold()
                if normalized_role:
                    supported_roles.add(normalized_role)

    if normalized_header not in supported_roles:
        generated_resume["header_title"] = ""

    return generated_resume


def clean_text(text: str) -> str:
    # Normalize excessive whitespace without losing accents in names or source text.
    text = re.sub(r'\n+', '\n', text)
    text = re.sub(r' +', ' ', text)
    return text.strip()


def truncate_source_text(text: str, max_chars: int) -> str:
    """Bound AI prompt inputs without silently joining unrelated text."""
    if not isinstance(text, str):
        return ""
    text = clean_text(text)
    if len(text) <= max_chars:
        return text
    return text[:max_chars].rstrip() + "\n[Source text truncated]"
