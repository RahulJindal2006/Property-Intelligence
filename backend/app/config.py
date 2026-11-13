import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent


def _find_database() -> str:
    """script.py writes PropertyManagement.db in the folder it is run from, which is the repo root.
    Look for it in backend/ first, then the repo root. DB_PATH overrides both."""
    if os.getenv("DB_PATH"):
        return os.getenv("DB_PATH")
    for candidate in (BASE_DIR / "PropertyManagement.db", BASE_DIR.parent / "PropertyManagement.db"):
        if candidate.exists():
            return str(candidate)
    return str(BASE_DIR / "PropertyManagement.db")


DB_PATH = _find_database()
PROMPTS_DIR = str(BASE_DIR / "app" / "prompts")
PHOTOS_DIR = str(BASE_DIR / "photos")
ISSUES_FILE = str(BASE_DIR / "issues.csv")
RESOLVED_ISSUES_FILE = str(BASE_DIR / "resolved_issues.csv")

ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")  # no default: the admin console stays locked until this is set

# The assistant's API key is read where it is used (services/llm_service.py), from ANTHROPIC_API_KEY or
# OPENAI_API_KEY. Keys live in the environment or in backend/.env, which git ignores. Never in the code.


def whole_number(name: str, default: int) -> int:
    """A setting that should be a count. Anything else typed into a host's settings form falls back to the default."""
    try:
        return max(0, int(os.getenv(name, "").strip() or default))
    except ValueError:
        return default
