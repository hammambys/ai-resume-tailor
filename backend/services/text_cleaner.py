import re

EM_DASH = "\u2014"
EN_DASH = "\u2013"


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
