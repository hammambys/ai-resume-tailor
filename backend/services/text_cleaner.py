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


def clean_text(text: str) -> str:
    # Remove excessive whitespace and newlines
    text = re.sub(r'\n+', '\n', text)
    text = re.sub(r' +', ' ', text)
    # Remove non-ascii characters to save tokens, keep common punctuation
    text = re.sub(r'[^\x00-\x7F]+', ' ', text)
    return text.strip()
