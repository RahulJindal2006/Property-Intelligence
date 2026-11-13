import json

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.models.chat import ChatRequest, ChatResponse
from app.services.limits import allow, visitor_of
from app.services.llm_service import process_message, provider, stream_message
from app.services.sql_execution import run_query

router = APIRouter(prefix="/api", tags=["chat"])


def refusal(request: Request) -> dict | None:
    """What to send instead of an answer when this visitor, or the demo as a whole, has asked enough for now."""
    if provider() is None:
        return None  # nothing is spent while the assistant is off, so nothing is counted
    visitor = visitor_of(request.headers.get("x-forwarded-for"), request.client.host if request.client else None)
    message = allow(visitor)
    return {"type": "answer", "intent": "CHAT", "error": "rate_limited", "answer": message} if message else None


# Plain functions, not async: the model calls block, so FastAPI runs these in a worker thread
# and the dashboards keep loading while an answer is being written.
@router.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, request: Request):
    refused = refusal(request)
    if refused:
        return ChatResponse(intent=refused["intent"], answer=refused["answer"], error=refused["error"])
    return process_message(body)


@router.post("/chat/stream")
def chat_stream(body: ChatRequest, request: Request):
    """The same answer as /chat, sent one step at a time as newline-delimited JSON."""
    refused = refusal(request)

    def lines():
        for event in [refused] if refused else stream_message(body):
            yield json.dumps(event, default=str) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


class QueryRequest(BaseModel):
    sql: str = Field(max_length=20_000)


@router.post("/query")
def query(request: QueryRequest):
    """The SQL console: run one read-only query. Writes are refused, long queries stopped, long results cut."""
    return run_query(request.sql)
