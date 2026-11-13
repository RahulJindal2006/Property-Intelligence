from pydantic import BaseModel, Field
from typing import Literal, Optional


class IssueCreate(BaseModel):
    # Anyone can send a report, so each part has a ceiling. The report dialog stays well inside these.
    question: str = Field(max_length=1000)
    what_went_wrong: str = Field(max_length=4000)
    severity: Literal["Low", "Medium", "High"] = "Low"


class IssueResponse(BaseModel):
    id: int
    timestamp: str
    question: str
    what_went_wrong: str
    severity: str
    resolved_at: Optional[str] = None


class IssuesListResponse(BaseModel):
    open_issues: list[IssueResponse]
    resolved_issues: list[IssueResponse]
    total: int
    open_count: int
    high_count: int
    medium_count: int
    low_count: int
