import ipaddress
import json
import re
import socket
import time
from html.parser import HTMLParser
from urllib.parse import urlsplit, urlunsplit

import httpx


MAX_JOB_PAGE_BYTES = 2 * 1024 * 1024
MAX_JOB_DESCRIPTION_LENGTH = 10_000
LINKEDIN_FETCH_ATTEMPTS = 3
LINKEDIN_RETRYABLE_STATUS_CODES = {
    408, 425, 429, 500, 502, 503, 504, 999,
}
JOB_PATH_PATTERN = re.compile(r"^/jobs/view/(\d+)/?$")
DESCRIPTION_CLASSES = {
    "description__text",
    "jobs-description__content",
    "jobs-box__html-content",
    "show-more-less-html__markup",
}
JOB_DESCRIPTION_PATTERN = re.compile(
    r"(?:^|[-_ ])job[-_ ]?(?:description|details|posting)(?:$|[-_ ])",
    re.IGNORECASE,
)
BLOCK_TAGS = {
    "br", "dd", "div", "dl", "dt", "h1", "h2", "h3", "h4", "li",
    "ol", "p", "section", "ul",
}
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}


class LinkedInJobError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


class _JobPageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.json_ld_scripts = []
        self.meta_descriptions = []
        self._script_parts = None
        self._target_depth = None
        self._depth = 0
        self._description_parts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "meta":
            name = (attributes.get("name") or attributes.get("property") or "").lower()
            if name in {"description", "og:description"}:
                content = attributes.get("content")
                if content:
                    self.meta_descriptions.append(content)

        if (
            tag == "script"
            and (attributes.get("type") or "").lower() == "application/ld+json"
        ):
            self._script_parts = []

        classes = (attributes.get("class") or "").split()
        identifier = attributes.get("id") or ""
        if (
            self._target_depth is None
            and tag in {"div", "section", "article"}
            and (
                set(classes).intersection(DESCRIPTION_CLASSES)
                or attributes.get("itemprop") == "description"
                or JOB_DESCRIPTION_PATTERN.search(identifier)
                or any(JOB_DESCRIPTION_PATTERN.search(class_name) for class_name in classes)
            )
        ):
            self._target_depth = self._depth

        if self._target_depth is not None and tag in BLOCK_TAGS:
            self._description_parts.append("\n")
        if tag not in VOID_TAGS:
            self._depth += 1

    def handle_endtag(self, tag):
        if self._target_depth is not None and tag in BLOCK_TAGS:
            self._description_parts.append("\n")
        if tag not in VOID_TAGS:
            self._depth = max(0, self._depth - 1)

        if self._target_depth == self._depth:
            self._target_depth = None

        if tag == "script" and self._script_parts is not None:
            self.json_ld_scripts.append("".join(self._script_parts))
            self._script_parts = None

    def handle_data(self, data):
        if self._script_parts is not None:
            self._script_parts.append(data)
        if self._target_depth is not None:
            self._description_parts.append(data)


class _HTMLTextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if (
            tag in BLOCK_TAGS
            and not attributes.get("hidden")
            and attributes.get("aria-hidden") != "true"
        ):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        self.parts.append(data)


def _normalize_text(text: str) -> str:
    text = re.sub(r"[ \t\f\v]+", " ", text)
    lines = [line.strip() for line in text.splitlines()]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(line for line in lines if line)).strip()


def _strip_description_controls(text: str) -> str:
    return re.sub(
        r"(?:\s*(?:Show more|Show less))+\s*$",
        "",
        text,
        flags=re.IGNORECASE,
    ).rstrip()


_LINKEDIN_LOGIN_LINES = (
    re.compile(r"^join or sign in to find your next job$", re.IGNORECASE),
    re.compile(r"^join or sign in to save this job$", re.IGNORECASE),
    re.compile(r"^join to apply for .+ role at .+$", re.IGNORECASE),
    re.compile(r"^join to save .+ at .+$", re.IGNORECASE),
    re.compile(
        r"^(?:email or phone|password|show|forgot password\?|sign in)$",
        re.IGNORECASE,
    ),
    re.compile(r"^sign in with email$", re.IGNORECASE),
    re.compile(r"^or$", re.IGNORECASE),
    re.compile(r"^new to linkedin\? join now$", re.IGNORECASE),
    re.compile(
        r"^by clicking continue to join or sign in, you agree to linkedin[’']s "
        r"user agreement, privacy policy, and cookie policy\.?$",
        re.IGNORECASE,
    ),
)
_LINKEDIN_JOB_METADATA_LINES = (
    re.compile(
        r"^(?:seniority level|employment type|industry|industries|job function)$",
        re.IGNORECASE,
    ),
    re.compile(r"^referrals increase your chances of interviewing at\b", re.IGNORECASE),
    re.compile(r"^see who you know$", re.IGNORECASE),
)


def _clean_job_description(text: str) -> str:
    lines = _normalize_text(text).splitlines()

    while lines and any(
        pattern.fullmatch(lines[0]) for pattern in _LINKEDIN_LOGIN_LINES
    ):
        lines.pop(0)

    for index, line in enumerate(lines):
        if any(
            pattern.fullmatch(line) or pattern.match(line)
            for pattern in _LINKEDIN_JOB_METADATA_LINES
        ):
            lines = lines[:index]
            break

    return _normalize_text(_strip_description_controls("\n".join(lines)))


def _html_to_text(markup: str) -> str:
    parser = _HTMLTextParser()
    parser.feed(markup)
    return _normalize_text("".join(parser.parts))


def _find_job_description(value):
    if isinstance(value, list):
        for item in value:
            description = _find_job_description(item)
            if description:
                return description
    elif isinstance(value, dict):
        job_type = value.get("@type")
        if (
            job_type == "JobPosting"
            or isinstance(job_type, list) and "JobPosting" in job_type
        ):
            description = value.get("description")
            if isinstance(description, str) and description.strip():
                return description

        for item in value.values():
            description = _find_job_description(item)
            if description:
                return description
    return None


def _extract_job_description(html: str) -> str:
    parser = _JobPageParser()
    parser.feed(html)

    for script in parser.json_ld_scripts:
        try:
            data = json.loads(script)
        except json.JSONDecodeError:
            continue
        description = _find_job_description(data)
        if description:
            text = _clean_job_description(_html_to_text(description))
            if text:
                return text[:MAX_JOB_DESCRIPTION_LENGTH]

    description = _clean_job_description("".join(parser._description_parts))
    if description:
        return description[:MAX_JOB_DESCRIPTION_LENGTH]

    for meta_description in parser.meta_descriptions:
        description = _clean_job_description(meta_description)
        if description:
            return description[:MAX_JOB_DESCRIPTION_LENGTH]

    raise LinkedInJobError(
        "Could not extract a job description from this public page. "
        "The page may require sign-in or use a format we cannot read; "
        "paste the job description manually instead.",
        422,
    )


def _canonical_job_url(job_url: str) -> str:
    try:
        parsed_url = urlsplit(job_url.strip())
        port = parsed_url.port
    except ValueError as exc:
        raise LinkedInJobError("Enter a valid LinkedIn job link.") from exc

    if (
        parsed_url.scheme != "https"
        or parsed_url.hostname not in {"linkedin.com", "www.linkedin.com"}
        or port not in (None, 443)
        or parsed_url.username
        or parsed_url.password
    ):
        raise LinkedInJobError("Enter a public link from https://www.linkedin.com.")

    match = JOB_PATH_PATTERN.fullmatch(parsed_url.path)
    if not match:
        raise LinkedInJobError("Enter a LinkedIn link to a specific job posting.")

    return f"https://www.linkedin.com/jobs/view/{match.group(1)}/"


def fetch_linkedin_job_description(job_url: str) -> str:
    canonical_url = _canonical_job_url(job_url)

    for attempt in range(LINKEDIN_FETCH_ATTEMPTS):
        retry_request = False
        try:
            with httpx.Client(timeout=15.0, follow_redirects=False) as client:
                with client.stream(
                    "GET",
                    canonical_url,
                    headers={"Accept": "text/html"},
                ) as response:
                    if response.status_code != 200:
                        if (
                            response.status_code in LINKEDIN_RETRYABLE_STATUS_CODES
                            and attempt < LINKEDIN_FETCH_ATTEMPTS - 1
                        ):
                            retry_request = True
                        else:
                            raise LinkedInJobError(
                                "LinkedIn could not provide this public job page. "
                                "It may require sign-in or may no longer be available; "
                                "paste the job description manually instead.",
                                422,
                            )
                    else:
                        content_type = response.headers.get("content-type", "").lower()
                        if "text/html" not in content_type:
                            raise LinkedInJobError(
                                "LinkedIn returned an unexpected response for this job link.",
                                502,
                            )

                        content_length = response.headers.get("content-length")
                        if content_length:
                            try:
                                if int(content_length) > MAX_JOB_PAGE_BYTES:
                                    raise LinkedInJobError("The LinkedIn job page is too large to read.")
                            except ValueError:
                                pass

                        content = bytearray()
                        for chunk in response.iter_bytes():
                            content.extend(chunk)
                            if len(content) > MAX_JOB_PAGE_BYTES:
                                raise LinkedInJobError("The LinkedIn job page is too large to read.")
                        return _extract_job_description(
                            content.decode("utf-8", errors="replace")
                        )
        except httpx.TimeoutException as exc:
            if attempt == LINKEDIN_FETCH_ATTEMPTS - 1:
                raise LinkedInJobError(
                    "Timed out while retrieving the LinkedIn job. Please try again.",
                    502,
                ) from exc
            retry_request = True
        except httpx.HTTPError as exc:
            if attempt == LINKEDIN_FETCH_ATTEMPTS - 1:
                raise LinkedInJobError(
                    "Could not retrieve the LinkedIn job. Please try again later.",
                    502,
                ) from exc
            retry_request = True

        if retry_request:
            time.sleep(0.5 * (2 ** attempt))

    raise LinkedInJobError("Could not retrieve the LinkedIn job. Please try again later.", 502)


def _canonical_web_url(job_url: str) -> str:
    try:
        parsed_url = urlsplit(job_url.strip())
        port = parsed_url.port
        hostname = parsed_url.hostname
    except ValueError as exc:
        raise LinkedInJobError("Enter a valid HTTPS job page link.") from exc

    if (
        parsed_url.scheme.lower() != "https"
        or not hostname
        or port not in (None, 443)
        or parsed_url.username
        or parsed_url.password
    ):
        raise LinkedInJobError("Enter a public HTTPS job page link.")

    try:
        addresses = {
            ipaddress.ip_address(result[4][0])
            for result in socket.getaddrinfo(hostname, port or 443, type=socket.SOCK_STREAM)
        }
    except (OSError, ValueError) as exc:
        raise LinkedInJobError("Could not resolve this public job page.", 422) from exc

    if not addresses or any(not address.is_global for address in addresses):
        raise LinkedInJobError("Only publicly accessible job pages can be retrieved.")

    return urlunsplit((
        "https",
        parsed_url.netloc,
        parsed_url.path or "/",
        parsed_url.query,
        "",
    ))


def fetch_job_description(job_url: str) -> str:
    try:
        hostname = urlsplit(job_url.strip()).hostname
    except ValueError:
        hostname = None

    if hostname and hostname.lower().rstrip(".") in {"linkedin.com", "www.linkedin.com"}:
        return fetch_linkedin_job_description(job_url)

    page_url = _canonical_web_url(job_url)
    try:
        with httpx.Client(timeout=15.0, follow_redirects=False) as client:
            with client.stream(
                "GET",
                page_url,
                headers={
                    "Accept": "text/html",
                    "User-Agent": "Mozilla/5.0 (compatible; ResumeTailor/1.0)",
                },
            ) as response:
                if response.status_code != 200:
                    raise LinkedInJobError(
                        "Could not retrieve this job page. It may be unavailable or require sign-in.",
                        422,
                    )

                content_type = response.headers.get("content-type", "").lower()
                if "text/html" not in content_type:
                    raise LinkedInJobError("This link did not return an HTML page.", 422)

                content_length = response.headers.get("content-length")
                if content_length:
                    try:
                        if int(content_length) > MAX_JOB_PAGE_BYTES:
                            raise LinkedInJobError("The job page is too large to read.")
                    except ValueError:
                        pass

                content = bytearray()
                for chunk in response.iter_bytes():
                    content.extend(chunk)
                    if len(content) > MAX_JOB_PAGE_BYTES:
                        raise LinkedInJobError("The job page is too large to read.")
    except httpx.TimeoutException as exc:
        raise LinkedInJobError(
            "Timed out while retrieving the job page. Please try again.",
            502,
        ) from exc
    except httpx.HTTPError as exc:
        raise LinkedInJobError(
            "Could not retrieve the job page. Please try again later.",
            502,
        ) from exc

    return _extract_job_description(content.decode("utf-8", errors="replace"))
