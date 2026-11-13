"""Keeps a public copy of this app from spending more than its owner expects.

Every question to the assistant costs a little, and anyone with the link can ask. Two counters slow that
down: one for each visitor over an hour, one for everybody over a day. Both are kept in memory, so they
start again when the server restarts. They are speed bumps. The hard stop is the spending limit on the
API account itself.

The SQL console, the dashboards and every other page never call the model, so none of this applies to them.
"""
import threading
import time
from collections import deque

from app.config import whole_number

PER_VISITOR = whole_number("CHAT_LIMIT_PER_VISITOR", 20)  # questions one visitor may ask in an hour; 0 switches the limit off
PER_DAY = whole_number("CHAT_LIMIT_PER_DAY", 300)  # questions from everybody in 24 hours; 0 switches the limit off
MAX_QUESTION = 500  # characters. The question box stops at 400.
HOUR, DAY = 3600.0, 86400.0
REMEMBERED = 5000  # visitors kept track of at once
NOT_LIMITED = "The SQL console and every other page are not limited."

_lock = threading.Lock()
_by_visitor: dict[str, deque] = {}
_everyone: deque = deque()


def visitor_of(forwarded_for: str | None, address: str | None) -> str:
    """Who is asking. Behind a host's proxy the first forwarded address is the visitor's; without one, the caller's own.
    A caller can type any address into that header, which is one reason the daily limit exists."""
    first = (forwarded_for or "").split(",")[0].strip()
    return (first or address or "unknown")[:64]


def allow(visitor: str, now: float | None = None) -> str | None:
    """Count one question from this visitor. Returns None when it may go ahead, or the sentence to show instead."""
    now = time.time() if now is None else now
    with _lock:
        while _everyone and now - _everyone[0] >= DAY:
            _everyone.popleft()
        mine = _by_visitor.get(visitor)
        while mine and now - mine[0] >= HOUR:
            mine.popleft()

        if PER_DAY and len(_everyone) >= PER_DAY:
            return f"This demo has answered its {PER_DAY} questions for today. {NOT_LIMITED}"
        if PER_VISITOR and mine and len(mine) >= PER_VISITOR:
            return f"This demo answers {PER_VISITOR} questions an hour for each visitor, and you have reached that. {NOT_LIMITED}"

        # Only a question that goes ahead is written down, and only for a limit that is switched on,
        # so neither list can grow without end however many callers turn up.
        if PER_DAY:
            _everyone.append(now)
        if PER_VISITOR:
            if mine is None:
                if len(_by_visitor) >= REMEMBERED:  # make room: forget visitors whose hour has passed, or failing that, everyone
                    for key in [k for k, asked in _by_visitor.items() if not asked or now - asked[-1] >= HOUR]:
                        del _by_visitor[key]
                    if len(_by_visitor) >= REMEMBERED:
                        _by_visitor.clear()
                mine = _by_visitor[visitor] = deque()
            mine.append(now)
        return None


def forget() -> None:
    """Start counting from nothing. Used by the tests."""
    with _lock:
        _by_visitor.clear()
        _everyone.clear()
