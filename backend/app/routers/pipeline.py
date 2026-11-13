"""Facts for the "How it works" page: what goes in, what comes out, a real before-and-after slice,
and the limits and checks the service runs under. Everything here is read from the code and data it describes,
so the page cannot drift from them."""
import json
import re
from pathlib import Path

from fastapi import APIRouter

from app.config import BASE_DIR
from app.database import query_df
from app.services.llm_service import SUMMARY_ROWS, model_name, prompt_data
from app.services.sql_execution import MAX_ROWS, TIME_LIMIT

router = APIRouter(prefix="/api", tags=["pipeline"])

SAMPLE_FILE = BASE_DIR / "app" / "data" / "pipeline_sample.json"  # built by scripts/build_pipeline_sample.py
TESTS_FILE = BASE_DIR / "tests" / "test_queries.py"
REPORT_FOLDERS = {"rent_roll": "Rent_Roll_with_Lease_Charges", "availability": "Unit_Availability"}
TABLES = {
    "lease_charges": "rent_roll",
    "summary_groups": "rent_roll",
    "charge_code_summary": "rent_roll",
    "property_summary": "availability",
}


def _report_counts() -> dict[str, int]:
    """Count the Excel files when the repository is present; otherwise one report of each kind per ledger."""
    ledgers = int(query_df("SELECT COUNT(DISTINCT Property_ID) AS c FROM property_summary").iloc[0, 0])
    counts = {}
    for key, folder in REPORT_FOLDERS.items():
        path = Path(BASE_DIR).parent / folder
        counts[key] = len(list(path.glob("*.xlsx"))) if path.is_dir() else ledgers
    return counts


def _prompt_examples() -> int:
    """Worked examples in the SQL prompt: each is a question followed by the query that answers it."""
    pairs = re.findall(r"user question: (.*?)\n\s*your generated sql query: (.*?)\n", prompt_data["template"])
    return sum(1 for _, sql in pairs if sql.strip())


def _checks() -> list[str]:
    """The automated checks, named the way their test functions are: test_writes_are_refused -> "Writes are refused"."""
    if not TESTS_FILE.exists():
        return []
    names = re.findall(r"^def test_(\w+)\(", TESTS_FILE.read_text(), re.MULTILINE)
    return [name.replace("_", " ").capitalize() for name in names]


@router.get("/pipeline")
def get_pipeline():
    tables = []
    for name, source in TABLES.items():
        rows = int(query_df(f"SELECT COUNT(*) AS c FROM {name}").iloc[0, 0])
        columns = len(query_df(f"PRAGMA table_info({name})"))
        tables.append({"name": name, "rows": rows, "columns": columns, "source": source})
    sample = json.loads(SAMPLE_FILE.read_text()) if SAMPLE_FILE.exists() else None
    return {
        "reports": _report_counts(),
        "tables": tables,
        "sample": sample,
        "prompt_examples": _prompt_examples(),
        "model": model_name(),
        "limits": {"seconds": TIME_LIMIT, "rows": MAX_ROWS, "summary_rows": SUMMARY_ROWS},
        "checks": _checks(),
    }
