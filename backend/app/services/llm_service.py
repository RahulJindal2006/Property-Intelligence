"""Turns a message into an answer in three model calls: sort it, write the SQL, summarise the result.

stream_message() yields each step as it finishes, so the interface can show the query the moment it is
written. process_message() runs the same steps and returns the finished answer in one piece.

Which model answers depends on the key that is set: Claude when ANTHROPIC_API_KEY is, OpenAI's GPT when only
OPENAI_API_KEY is. With neither, the assistant is off and everything else still works.
"""
import os
import re
from typing import Iterator

import yaml
from langchain_core.prompts import PromptTemplate

from app.config import PROMPTS_DIR
from app.models.chat import ChatRequest, ChatResponse
from app.services.limits import MAX_QUESTION
from app.services.portfolio import report_date
from app.services.sql_execution import clean_sql, run_query

with open(f"{PROMPTS_DIR}/sql_prompt.yaml", "r") as f:
    prompt_data = yaml.safe_load(f)
prompt_template = PromptTemplate(
    input_variables=prompt_data["input_variables"],
    template=prompt_data["template"],
)

KEY_NAME = {"anthropic": "ANTHROPIC_API_KEY", "openai": "OPENAI_API_KEY"}  # checked in this order
DEFAULT_MODEL = {"anthropic": "claude-haiku-5-5", "openai": "gpt-3.5-turbo"}
SUMMARY_ROWS = 50  # rows of a result the summary step is shown; the full result still goes to the interface
MAX_REPLY_TOKENS = 800  # the most one call may write. The longest query among the prompt's examples is about 230 tokens.
MAX_HISTORY_ANSWER = 600  # characters of an earlier answer that are passed back as context
MODEL_TIMEOUT = 40  # seconds to wait for one call
KEY_SHAPED = re.compile(r"sk-[A-Za-z0-9_*.\-]{6,}")


def provider() -> str | None:
    """The service that answers: "anthropic" if its key is set, otherwise "openai" if its key is. None: the assistant is off."""
    for name, key in KEY_NAME.items():
        if os.environ.get(key, "").strip():
            return name
    return None


def model_name() -> str:
    """The model in use. CHAT_MODEL overrides the default for whichever service is answering."""
    return os.environ.get("CHAT_MODEL", "").strip() or DEFAULT_MODEL[provider() or "anthropic"]


_llms: dict[tuple[str, str], object] = {}


def get_llm():
    """Created on first use, so the dashboards still start when no API key is set."""
    name, model = provider(), model_name()
    if (name, model) not in _llms:
        key = os.environ[KEY_NAME[name]].strip()  # a key pasted into a settings form often arrives with a stray space or line break
        if name == "anthropic":
            from langchain_anthropic import ChatAnthropic

            # No temperature is sent: Claude's current models refuse sampling settings.
            # The three calls are short and mechanical, so on Haiku thinking is switched off: quicker and cheaper.
            # Other Claude models decide for themselves how much to think, and get room to do it.
            if "haiku" in model:
                options = {"max_tokens": MAX_REPLY_TOKENS, "thinking": {"type": "disabled"}}
            else:
                options = {"max_tokens": MAX_REPLY_TOKENS * 5}
            # A key made for one workspace needs nothing more. A key that is not tied to a workspace has to name one on every request.
            workspace = os.environ.get("ANTHROPIC_WORKSPACE_ID", "").strip()
            if workspace:
                options["default_headers"] = {"anthropic-workspace-id": workspace}
            _llms[(name, model)] = ChatAnthropic(model=model, api_key=key, timeout=MODEL_TIMEOUT, max_retries=1, **options)
        else:
            from langchain_openai import ChatOpenAI

            _llms[(name, model)] = ChatOpenAI(model=model, api_key=key, temperature=0)
    return _llms[(name, model)]


def text_of(reply) -> str:
    """The words of a model's reply. Claude can answer in several blocks, and only the text ones are the answer."""
    content = reply.content
    if isinstance(content, str):
        return content
    return "".join(block.get("text", "") for block in content if isinstance(block, dict) and block.get("type") == "text")


def explain(error: Exception) -> str:
    """Why the model did not answer, in words for whoever is looking at the page. The key itself is never part of it."""
    status = getattr(error, "status_code", None)
    said = str(error).lower()
    if "not scoped to a workspace" in said:
        return "The API key set on the server is not tied to a workspace. Create a key for one workspace, or set ANTHROPIC_WORKSPACE_ID on the server."
    if "workspace" in said and (status == 404 or "valid workspace id" in said):
        return "The workspace named in the server's settings (ANTHROPIC_WORKSPACE_ID) was not found."
    if status == 401 or "authentication_error" in said or "invalid x-api-key" in said or "incorrect api key" in said:
        return "The API key set on the server was not accepted. It may have expired or been deleted."
    if status == 402 or "credit balance" in said or "usage limits" in said or "insufficient_quota" in said or "billing" in said:
        return "The API account behind this demo is out of credit or has reached its spending limit."
    if status == 403:
        return "The API key set on the server is not allowed to use this model."
    if status == 404:
        return f"The model named in the server's settings ({model_name()}) was not found."
    if status == 429:
        return "The model is handling too many requests. Try again in a minute."
    if (status is not None and status >= 500) or "timed out" in said or "timeout" in said or "connection" in said:
        return "The model service is busy or could not be reached. Try again in a minute."
    return "The language model did not respond."


def build_conversation_context(history) -> str:
    if not history:
        return ""
    recent = history[-3:]
    context = "Previous conversation for context only - do not repeat these answers:\n"
    for exchange in recent:
        context += f"User asked: {exchange.question[:MAX_QUESTION]}\nYou answered: {exchange.answer[:MAX_HISTORY_ANSWER]}\n"
    context += "\nNow answer this NEW question independently:\n"
    return context


def result_as_text(result: dict) -> str:
    """The result as the summary step sees it. A long result is cut, with its full size stated."""
    rows = result["rows"][:SUMMARY_ROWS]
    lines = ["  ".join(result["columns"])] + ["  ".join("None" if v is None else str(v) for v in r.values()) for r in rows]
    if result["row_count"] > len(rows):
        lines.append(f"... ({result['row_count']} rows in total, first {len(rows)} shown)")
    return "\n".join(lines)


def stream_message(request: ChatRequest) -> Iterator[dict]:
    """Yield {"type": "intent" | "sql" | "rows" | "answer", ...} as each step finishes. The last event is always "answer"."""
    message = request.message
    if provider() is None:
        yield {"type": "answer", "intent": "CHAT", "error": "not_configured",
               "answer": "The assistant is switched off here because no API key is set on the server."}
        return
    if len(message) > MAX_QUESTION:  # turned away before any model call, so it costs nothing
        yield {"type": "answer", "intent": "CHAT", "error": "too_long",
               "answer": f"Questions are limited to {MAX_QUESTION} characters here. Try a shorter one."}
        return

    conversation_context = build_conversation_context(request.conversation_history)
    try:
        llm = get_llm()
        classification_prompt = f"""You are a property management AI assistant that is friendly but professional.
    {conversation_context}
    Determine if the following input is:
    A) A data question that requires a SQL query (about properties, residents, occupancy, rent, leases, etc.)
    B) A conversational message (greetings, small talk, general questions not about the data)
    Input: "{message}"
    Reply with only "DATA" or "CHAT" nothing else."""

        intent = "DATA" if text_of(llm.invoke(classification_prompt)).strip().upper().startswith("DATA") else "CHAT"
        yield {"type": "intent", "intent": intent}

        if intent == "CHAT":
            chat_prompt = f"""You are a property management AI assistant. You are warm, friendly and professional.
        You are connected to a SQLite database called PropertyManagement.db with four tables:
        - lease_charges: contains resident, unit, rent and lease information
        - property_summary: contains occupancy, vacancy and leasing statistics per property
        - summary_groups: contains deposits, applicants and unit counts by resident type per property
        - charge_code_summary: contains the monthly amount billed per charge code per property
        {conversation_context}
        Always respond in a friendly, warm tone. If someone asks for a joke or something fun,
        go ahead and do it, then warmly remind them that your main purpose is helping with
        property management insights. Never respond with just a "?" or incomplete sentences.
        Keep responses to 2-3 sentences max.
        Respond to this message: {message}"""
            yield {"type": "answer", "intent": "CHAT", "answer": text_of(llm.invoke(chat_prompt)).strip()}
            return

        # The reports are a snapshot, so "the next 90 days" is counted from the report date, as the dashboard does.
        final_prompt = prompt_template.format(input=message, report_date=report_date().strftime("%Y-%m-%d"))
        contextual_sql_prompt = f"{conversation_context}{final_prompt}" if conversation_context else final_prompt
        query_text = clean_sql(text_of(llm.invoke(contextual_sql_prompt)))

        result = run_query(query_text)
        if result.get("error") == "blocked":
            yield {"type": "answer", "intent": "DATA", "error": "blocked", "answer": result["message"]}
            return
        yield {"type": "sql", "sql": query_text}
        if result.get("error") == "timeout":  # a query the database accepted but could not finish in time
            yield {"type": "answer", "intent": "DATA", "error": "timeout", "sql_query": query_text, "answer": result["message"]}
            return
        if "error" in result:
            yield {"type": "answer", "intent": "DATA", "error": "query_error", "sql_query": query_text,
                   "answer": "Query compilation error - please try rephrasing your question"}
            return
        if not result["rows"]:
            yield {"type": "answer", "intent": "DATA", "sql_query": query_text,
                   "answer": "I had trouble finding that data. Could you try rephrasing your question?"}
            return
        yield {"type": "rows", "data": result["rows"], "row_count": result["row_count"], "truncated": result["truncated"], "ms": result["ms"]}

        summary_prompt = f"""You are a friendly but professional property management AI assistant.
        {conversation_context}
        The user just asked: "{message}"
        The SQL result for THIS specific question was: {result_as_text(result)}
        Respond in 1-2 natural friendly sentences summarizing ONLY what THIS data shows.
        Do not reference or repeat previous answers.
        Do not make assumptions beyond what the data shows.
        Do not mention SQL or technical details."""

        yield {"type": "answer", "intent": "DATA", "sql_query": query_text, "data": result["rows"],
               "answer": text_of(llm.invoke(summary_prompt)).strip()}
    except Exception as e:  # the model could not be reached, refused the key, or ran out of credit
        print(f"Model error ({type(e).__name__}): {KEY_SHAPED.sub('sk-(hidden)', str(e))}")  # some APIs echo part of the key back
        yield {"type": "answer", "intent": "CHAT", "error": "model_error", "answer": explain(e)}


def process_message(request: ChatRequest) -> ChatResponse:
    last = {}
    for event in stream_message(request):
        last = event
    return ChatResponse(
        intent=last.get("intent", "CHAT"),
        answer=last.get("answer", ""),
        sql_query=last.get("sql_query"),
        data=last.get("data"),
        error=last.get("error"),
    )
