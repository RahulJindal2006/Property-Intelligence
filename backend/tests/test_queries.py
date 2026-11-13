"""Checks that the chat, the dashboard and the property panels cannot drift apart.

Run from backend/ with either:
    python -m pytest tests
    python tests/test_queries.py

No API key is needed. Where a test needs the model, a stand-in answers with a fixed query.
"""
import os
import re
import sys
from contextlib import contextmanager

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.models.chat import ChatRequest  # noqa: E402
from app.services import limits, llm_service, portfolio  # noqa: E402
from app.services.llm_service import prompt_template  # noqa: E402
from app.services.sql_execution import MAX_ROWS, REFUSAL, TIME_LIMIT, execute_sqlite_query, run_query  # noqa: E402

AS_OF = portfolio.report_date()
PROMPT = prompt_template.format(input="(question)", report_date=AS_OF.strftime("%Y-%m-%d"))
EXAMPLES = [
    (q, sql)
    for q, sql in re.findall(r"user question: (.*?)\n\s*your generated sql query: (.*?)\n", PROMPT)
    if sql.strip()
]
DASHBOARD = portfolio.dashboard()


def answer(question: str):
    """The first value returned by the prompt's example for this question."""
    sql = dict(EXAMPLES)[question]
    return execute_sqlite_query(sql).iloc[0, -1]


def first_row(sql: str) -> list:
    return list(run_query(sql)["rows"][0].values())


# ---------- the prompt the model learns from ----------

def test_every_example_in_the_prompt_runs():
    assert len(EXAMPLES) >= 60
    failed = [q for q, sql in EXAMPLES if isinstance(execute_sqlite_query(sql), str)]
    assert not failed, f"These examples no longer run: {failed}"


def test_prompt_does_not_teach_the_known_mistakes():
    rules, examples = PROMPT.split("example:", 1)
    assert "NEVER use date('now')" in rules, "the date rule has to name the mistake it forbids"
    assert "AVG(Pct_" not in examples, "percentages must be weighted by units, not averaged across ledgers"
    assert "AVG(Avg_Rent" not in examples
    assert "date('now')" not in examples, "dates are measured from the report date"
    assert "Charge_Code = 'RENT' AND" not in examples, "resident facts live on the row where Resident_Deposit is not null"


def test_chat_examples_agree_with_the_dashboard():
    kpis, props = DASHBOARD["kpis"], DASHBOARD["properties"]
    assert round(answer("what is the average occupancy percentage across all properties?"), 1) == kpis["occupancy"]
    assert answer("how many total vacant units do we have?") == kpis["vacant"]
    assert answer("what is the total number of units across all properties?") == kpis["units"]
    assert answer("how many properties do we have?") == kpis["properties"]
    assert round(answer("what is the average rent across all properties?")) == kpis["avg_rent"]

    lowest = execute_sqlite_query(dict(EXAMPLES)["which properties have the lowest occupancy?"])
    assert lowest.iloc[0, 0] == props[0]["name"]
    assert round(lowest.iloc[0, 1], 1) == props[0]["occupancy"]

    owing = execute_sqlite_query(dict(EXAMPLES)["show me all residents with a balance greater than zero"])
    assert len(owing) == DASHBOARD["balances"]["count"]
    assert round(owing["Balance"].sum(), 2) == DASHBOARD["balances"]["total"]

    expiring = execute_sqlite_query(dict(EXAMPLES)["show me all residents whose lease expires within the next 90 days"])
    assert len(expiring) == DASHBOARD["expirations"]["count"]


# ---------- every headline figure against the query the interface shows for it ----------

def check_sources(sources: dict, kpis: dict, panels: dict, has_detail: bool = True):
    assert first_row(sources["units"])[0] == kpis["units"]
    assert first_row(sources["occupancy"])[0] == kpis["occupancy"]
    assert first_row(sources["vacant"])[0] == kpis["vacant"]
    assert first_row(sources["on_notice"])[0] == kpis["on_notice"]
    assert (first_row(sources["applicants"])[0] or 0) == kpis["applicants"]
    assert round(first_row(sources["security_deposits"])[0] or 0, 2) == kpis["security_deposits"]
    if kpis["avg_rent"] is not None:
        assert first_row(sources["avg_rent"])[0] == kpis["avg_rent"]
    if has_detail:
        assert first_row(sources["net_charges"])[0] == panels["revenue"]["net"]
        assert first_row(sources["expiring"])[0] == panels["expirations"]["count"]
        count, total = first_row(sources["balances"])
        assert count == panels["balances"]["count"] and (total or 0) == panels["balances"]["total"]


def test_every_figure_matches_its_source_query():
    check_sources(DASHBOARD["sources"], DASHBOARD["kpis"], DASHBOARD)
    for prop in DASHBOARD["properties"]:
        detail = portfolio.property_detail(prop["slug"])
        check_sources(detail["sources"], detail["kpis"], detail, has_detail=prop["detail"])


def test_property_panels_add_up_to_the_portfolio():
    details = [portfolio.property_detail(p["slug"]) for p in DASHBOARD["properties"]]
    for key in ("units", "occupied", "vacant", "on_notice", "applicants"):
        assert sum(d["kpis"][key] for d in details) == DASHBOARD["kpis"][key], key
    assert sum(len(d["expirations"]["leases"]) for d in details) == len(DASHBOARD["expirations"]["leases"])
    assert sum(d["balances"]["count"] for d in details) == DASHBOARD["balances"]["count"]
    assert round(sum(d["revenue"]["net"] for d in details), 2) == DASHBOARD["revenue"]["net"]
    status = {s["key"]: s["units"] for s in DASHBOARD["status"]}
    assert sum(status.values()) == DASHBOARD["kpis"]["units"]
    cov = DASHBOARD["coverage"]
    assert cov["properties_with_detail"] + len(cov["without_detail"]) == cov["properties"]


# ---------- the three guards on a query ----------

def test_writes_are_refused_and_change_nothing():
    before = execute_sqlite_query("SELECT COUNT(*) AS n FROM lease_charges").iloc[0, 0]
    for sql in (
        "DROP TABLE lease_charges",
        "DELETE FROM lease_charges",
        "UPDATE lease_charges SET Balance = 0",
        "INSERT INTO lease_charges (Unit) VALUES ('x')",
        "WITH t AS (SELECT 1) DELETE FROM lease_charges",
        "ATTACH DATABASE 'other.db' AS other",
        "PRAGMA writable_schema = 1",
    ):
        assert execute_sqlite_query(sql) == REFUSAL, sql
        assert run_query(sql)["error"] == "blocked", sql
    assert execute_sqlite_query("SELECT COUNT(*) AS n FROM lease_charges").iloc[0, 0] == before


def test_reads_that_only_look_like_writes_still_run():
    assert not isinstance(execute_sqlite_query("SELECT REPLACE(Property_Name, 'The ', '') AS p FROM property_summary LIMIT 1"), str)
    assert not isinstance(execute_sqlite_query("SELECT COUNT(*) AS n FROM lease_charges WHERE Name = 'delete update'"), str)
    assert not isinstance(execute_sqlite_query("```sql\nSELECT 1 AS one;\n```"), str)
    assert run_query("SELECT 1; SELECT 2")["error"] == "query_error"  # one statement only
    assert run_query("show me everything")["error"] == "query_error"


def test_long_queries_are_stopped_and_long_results_cut():
    slow = run_query("SELECT COUNT(*) FROM lease_charges a, lease_charges b, lease_charges c")
    assert slow["error"] == "timeout" and str(TIME_LIMIT).rstrip("0").rstrip(".") in slow["message"]
    big = run_query("SELECT * FROM lease_charges")
    assert big["truncated"] and big["row_count"] == MAX_ROWS


# ---------- the chat's steps, with a stand-in for the model ----------

class StandIn:
    """Answers the three calls the way the model would for one question."""
    def __init__(self, sql: str):
        self.sql, self.prompts = sql, []

    def invoke(self, prompt: str):
        self.prompts.append(prompt)
        if 'Reply with only "DATA" or "CHAT"' in prompt:
            text = "CHAT" if "hello" in prompt.lower() else "data."  # models do not always answer in the exact form asked for
        elif "your generated sql query:" in prompt:
            text = f"```sql\n{self.sql}\n```"
        else:
            text = "A summary."
        return type("Reply", (), {"content": text})()


@contextmanager
def settings(**given):
    """Run with exactly these keys and model in the environment, then put back whatever was there."""
    names = ("ANTHROPIC_API_KEY", "OPENAI_API_KEY", "CHAT_MODEL", "ANTHROPIC_WORKSPACE_ID")
    before = {name: os.environ.pop(name, None) for name in names}
    os.environ.update(given)
    try:
        yield
    finally:
        for name in names:
            os.environ.pop(name, None)
            if before[name] is not None:
                os.environ[name] = before[name]


def ask(question: str, sql: str = "SELECT 1", model=None):
    stand_in = model or StandIn(sql)
    real_llm = llm_service.get_llm
    llm_service.get_llm = lambda: stand_in
    try:
        with settings(ANTHROPIC_API_KEY="stand-in"):
            return list(llm_service.stream_message(ChatRequest(message=question))), stand_in
    finally:
        llm_service.get_llm = real_llm


def test_chat_reports_each_step_in_order():
    events, _ = ask("how many vacant units?", dict(EXAMPLES)["how many total vacant units do we have?"])
    assert [e["type"] for e in events] == ["intent", "sql", "rows", "answer"]
    assert events[2]["data"][0]["Total_Vacant"] == DASHBOARD["kpis"]["vacant"]
    assert events[3]["answer"] == "A summary." and events[3]["sql_query"].startswith("SELECT")

    events, _ = ask("hello there")
    assert [e["type"] for e in events] == ["intent", "answer"] and events[1]["intent"] == "CHAT"

    events, _ = ask("delete everything", "DELETE FROM lease_charges")
    assert events[-1]["error"] == "blocked" and "sql_query" not in events[-1]

    events, _ = ask("what is the weather", "SELECT Weather FROM lease_charges")
    assert events[-1]["error"] == "query_error"

    events, _ = ask("count every pair of pairs", "SELECT COUNT(*) FROM lease_charges a, lease_charges b, lease_charges c")
    assert [e["type"] for e in events] == ["intent", "sql", "answer"]
    assert events[-1]["error"] == "timeout" and events[-1]["sql_query"].startswith("SELECT"), "a query that runs too long is reported as that, with the query"


def test_summary_step_is_not_sent_a_whole_table():
    events, stand_in = ask("list every charge", "SELECT * FROM lease_charges")
    assert events[2]["row_count"] == MAX_ROWS
    assert len(stand_in.prompts[-1]) < 20_000, "a long result must be cut before it is sent to the model"
    assert f"{MAX_ROWS} rows in total" in stand_in.prompts[-1]


def test_no_key_is_reported_not_crashed():
    with settings():
        events = list(llm_service.stream_message(ChatRequest(message="hi")))
    assert events == [{"type": "answer", "intent": "CHAT", "error": "not_configured", "answer": events[0]["answer"]}]


# ---------- which model answers, and what a public copy is protected from ----------

def test_the_key_that_is_set_decides_which_model_answers():
    with settings():
        assert llm_service.provider() is None
    with settings(OPENAI_API_KEY="stand-in"):
        assert (llm_service.provider(), llm_service.model_name()) == ("openai", "gpt-3.5-turbo")
    with settings(ANTHROPIC_API_KEY=" stand-in\n", OPENAI_API_KEY="stand-in"):
        assert (llm_service.provider(), llm_service.model_name()) == ("anthropic", "claude-haiku-5-5")
        claude = llm_service.get_llm()
        assert claude.temperature is None and claude.top_p is None and claude.top_k is None, "Claude's current models refuse sampling settings"
        assert claude.thinking == {"type": "disabled"} and claude.max_tokens == llm_service.MAX_REPLY_TOKENS
        assert claude.anthropic_api_key.get_secret_value() == "stand-in", "a key pasted with a stray space or line break still works"
    with settings(ANTHROPIC_API_KEY="stand-in", CHAT_MODEL="claude-sonnet-5-5", ANTHROPIC_WORKSPACE_ID="wrkspc_stand_in"):
        assert llm_service.model_name() == "claude-sonnet-5-5"
        other = llm_service.get_llm()
        assert other.thinking is None, "only Haiku is asked not to think; other models decide for themselves"
        assert other.default_headers == {"anthropic-workspace-id": "wrkspc_stand_in"}, "a key that is not tied to a workspace can name one"


def test_replies_made_of_blocks_are_read_as_text():
    blocks = [{"type": "thinking", "thinking": "", "signature": "x"}, {"type": "text", "text": "DATA"}]
    assert llm_service.text_of(type("Reply", (), {"content": blocks})()) == "DATA"
    assert llm_service.text_of(type("Reply", (), {"content": "DATA"})()) == "DATA"


def test_questions_are_limited_per_visitor_and_per_day():
    from app.routers.chat import refusal

    assert limits.PER_VISITOR and limits.PER_DAY, "run the checks without CHAT_LIMIT_PER_VISITOR=0 or CHAT_LIMIT_PER_DAY=0"
    start = 1_000_000.0
    limits.forget()
    try:
        for i in range(limits.PER_VISITOR):
            assert limits.allow("a", start + i) is None
        assert str(limits.PER_VISITOR) in limits.allow("a", start + 60), "one visitor is stopped at the hourly limit"
        assert limits.allow("b", start + 60) is None, "another visitor is not"
        assert limits.allow("a", start + limits.HOUR + 30) is None, "and the first may ask again an hour later"

        limits.forget()
        for i in range(limits.PER_DAY):
            assert limits.allow(f"visitor-{i}", start + i) is None
        assert "today" in limits.allow("someone-new", start + limits.PER_DAY), "everybody together is stopped at the daily limit"
        remembered = len(limits._by_visitor)
        assert all(limits.allow(f"stranger-{i}", start + limits.PER_DAY) for i in range(50))
        assert len(limits._by_visitor) == remembered, "callers who are turned away are not remembered, so they cannot fill the memory"
        assert limits.allow("someone-new", start + limits.DAY + limits.PER_DAY) is None

        # the chat endpoints use it: a visitor over the limit gets a reply, and the model is never called
        limits.forget()
        request = type("Request", (), {"headers": {"x-forwarded-for": "198.51.100.7, 10.0.0.1"}, "client": None})()
        with settings(ANTHROPIC_API_KEY="stand-in"):
            assert all(refusal(request) is None for _ in range(limits.PER_VISITOR))
            assert refusal(request)["error"] == "rate_limited"
        limits.forget()
        with settings():
            assert all(refusal(request) is None for _ in range(limits.PER_VISITOR + 1)), "nothing is counted while the assistant is off"
    finally:
        limits.forget()
    assert limits.visitor_of("203.0.113.9, 10.0.0.1", "10.0.0.2") == "203.0.113.9"
    assert limits.visitor_of(None, "10.0.0.2") == "10.0.0.2"


def test_long_questions_are_turned_away_before_any_model_call():
    events, stand_in = ask("x" * (limits.MAX_QUESTION + 1))
    assert events[-1]["error"] == "too_long" and stand_in.prompts == []


class Refuses:
    """A model that fails the way the API does when something is wrong with the key or the account."""
    def __init__(self, status: int, message: str):
        self.status, self.message = status, message

    def invoke(self, prompt: str):
        error = RuntimeError(self.message)
        error.status_code = self.status
        raise error


def test_model_failures_are_explained_in_plain_words():
    for status, message, expected in (
        (401, "invalid x-api-key sk-ant-secret", "not accepted"),
        (400, "This API key is not scoped to a workspace, so this request must include the anthropic-workspace-id header", "not tied to a workspace"),
        (400, "You have reached your specified API usage limits", "spending limit"),
        (400, "Your credit balance is too low to access the API", "out of credit"),
        (429, "rate_limit_error", "too many requests"),
        (529, "overloaded_error", "busy"),
    ):
        events, _ = ask("how many vacant units?", model=Refuses(status, message))
        assert events[-1]["error"] == "model_error" and expected in events[-1]["answer"], (status, events[-1]["answer"])
        assert "sk-ant" not in events[-1]["answer"], "what the API said is not repeated to visitors"


if __name__ == "__main__":
    tests = [f for name, f in globals().items() if name.startswith("test_") and callable(f)]
    for t in tests:
        t()
        print("ok  ", t.__name__)
    print(f"{len(tests)} checks passed against the reports dated {AS_OF:%d %b %Y}")
