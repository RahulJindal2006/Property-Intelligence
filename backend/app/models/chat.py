from pydantic import BaseModel, Field
from typing import Optional


class ConversationExchange(BaseModel):
    question: str = Field(max_length=4000)
    answer: str = Field(max_length=20_000)


class ChatRequest(BaseModel):
    # These are ceilings on what a request may carry at all. The limit a visitor meets is lower and politer:
    # see MAX_QUESTION in services/limits.py. Only the last three exchanges are ever passed to the model.
    message: str = Field(max_length=4000)
    conversation_history: list[ConversationExchange] = Field(default_factory=list, max_length=50)


class ChatResponse(BaseModel):
    intent: str
    answer: str
    sql_query: Optional[str] = None
    data: Optional[list[dict]] = None
    error: Optional[str] = None
