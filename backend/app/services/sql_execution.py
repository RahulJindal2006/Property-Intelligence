"""The one place a query touches the database.

Three guards, in this order:
1. Only a single SELECT (or WITH ... SELECT) is accepted. Anything that could write is refused before it runs.
2. The connection itself is read-only, so even a query that slipped past the first check could not change data.
3. A query is stopped after TIME_LIMIT seconds and a result is cut at MAX_ROWS, so one request cannot tie up the service.
"""
import re
import sqlite3
import time
from pathlib import Path

import pandas as pd

from app.config import DB_PATH

REFUSAL = "Sorry, I can only retrieve data and cannot modify the database."
QUERY_ERROR = "Query compilation error - please try rephrasing your question"
TIME_LIMIT = 3.0  # seconds
MAX_ROWS = 5000

# Whole words only, so a column such as Last_Updated or the REPLACE() text function is not mistaken for a write.
WRITE_WORDS = re.compile(
    r"\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|CREATE|RENAME|ATTACH|DETACH|VACUUM|PRAGMA|REINDEX)\b|\bREPLACE\s+INTO\b",
    re.IGNORECASE,
)
READS = re.compile(r"^\s*(SELECT|WITH)\b", re.IGNORECASE)


def clean_sql(sql: str) -> str:
    """Models sometimes wrap a query in a Markdown code fence. Return the bare query."""
    text = sql.strip()
    fenced = re.match(r"^```[a-zA-Z]*\s*(.*?)\s*```$", text, re.DOTALL)
    return (fenced.group(1) if fenced else text).strip()


def check(sql: str) -> str | None:
    """Why a query may not run: "blocked" for a write, "not_a_query" for anything that is not a SELECT, None if it may."""
    without_strings = re.sub(r"'(?:[^']|'')*'", "''", sql)
    if WRITE_WORDS.search(without_strings):
        return "blocked"
    if not READS.match(sql):
        return "not_a_query"
    return None


def _connect_read_only() -> sqlite3.Connection:
    conn = sqlite3.connect(f"{Path(DB_PATH).as_uri()}?mode=ro", uri=True)
    deadline = time.monotonic() + TIME_LIMIT
    conn.set_progress_handler(lambda: 1 if time.monotonic() > deadline else 0, 20_000)  # non-zero stops the query
    return conn


def run_query(sql: str) -> dict:
    """Run a query the way the SQL console and the chat do.

    Returns {"columns", "rows", "row_count", "truncated", "ms"} or {"error", "message"}, where error is
    "blocked", "query_error", "timeout" or "database".
    """
    sql = clean_sql(sql)
    reason = check(sql)
    if reason == "blocked":
        return {"error": "blocked", "message": REFUSAL}
    if reason == "not_a_query":
        return {"error": "query_error", "message": "Only a single SELECT statement can be run."}

    started = time.perf_counter()
    try:
        conn = _connect_read_only()
    except sqlite3.Error as e:
        print("Database Error:", e)
        return {"error": "database", "message": "The database could not be opened."}
    try:
        cursor = conn.execute(sql)
        columns = [c[0] for c in cursor.description or []]
        fetched = cursor.fetchmany(MAX_ROWS + 1)
    except sqlite3.OperationalError as e:
        if "interrupted" in str(e).lower():
            return {"error": "timeout", "message": f"The query was stopped after {TIME_LIMIT:g} seconds."}
        print("Query Error:", e)
        return {"error": "query_error", "message": str(e)}
    except (sqlite3.Error, sqlite3.Warning) as e:
        print("Query Error:", e)
        return {"error": "query_error", "message": str(e)}
    finally:
        conn.close()

    truncated = len(fetched) > MAX_ROWS
    rows = [dict(zip(columns, r)) for r in fetched[:MAX_ROWS]]
    return {"columns": columns, "rows": rows, "row_count": len(rows), "truncated": truncated, "ms": round((time.perf_counter() - started) * 1000, 1)}


def execute_sqlite_query(sql: str):
    """A DataFrame on success, or a sentence explaining why not. Kept for the callers that want a DataFrame."""
    result = run_query(sql)
    if "error" in result:
        return REFUSAL if result["error"] == "blocked" else ("Database connection error" if result["error"] == "database" else QUERY_ERROR)
    return pd.DataFrame(result["rows"], columns=result["columns"])
