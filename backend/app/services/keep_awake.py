"""Keeps a free host from putting this API to sleep.

Render's free web service is switched off after 15 minutes without a request from outside, and takes about a
minute to start again. That is a long time to keep a visitor waiting. So, on such a host, the service asks for
its own health page every few minutes at its public address. The request leaves the host and comes back in like
any visitor's, and the quiet spell never reaches 15 minutes.

It only runs where there is a public address to ask. Render supplies one (RENDER_EXTERNAL_URL); on any other
host, KEEP_AWAKE_URL names it. Run locally, with neither set, nothing happens. KEEP_AWAKE=0 switches it off.

One free service kept awake all month runs for up to 744 hours, inside the 750 free hours Render gives a
workspace each month. A second free service in the same workspace would share those hours.
"""
import os
import threading
import time
import urllib.request

from app.config import whole_number

EVERY_MINUTES = 10  # how often to ask. Render's limit is 15; KEEP_AWAKE_MINUTES changes this, between 1 and 14
FIRST_AFTER = 30.0  # seconds after starting before the first request: the service is listening by then
TIMEOUT = 20.0  # seconds to wait for one answer
OFF = {"0", "false", "no", "off"}

STARTED = time.monotonic()


def up_for() -> int:
    """Whole seconds since this service started. The health page reports it: a large number means it has not slept."""
    return int(time.monotonic() - STARTED)


def address() -> str | None:
    """The page to ask for, or None when there is no public address or this is switched off."""
    if os.getenv("KEEP_AWAKE", "").strip().lower() in OFF:
        return None
    base = (os.getenv("KEEP_AWAKE_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
    if not base.startswith(("https://", "http://")):
        return None
    return f"{base}/api/health"


def every() -> float:
    """Seconds between requests."""
    return 60.0 * min(14, max(1, whole_number("KEEP_AWAKE_MINUTES", EVERY_MINUTES)))


def ask(url: str) -> bool:
    """Ask for the page once. True if it answered."""
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "property-intelligence-keep-awake"})
        with urllib.request.urlopen(request, timeout=TIMEOUT) as reply:
            return 200 <= reply.status < 300
    except Exception:
        return False


def start(url: str | None = None, seconds: float | None = None, first_after: float = FIRST_AFTER):
    """Begin asking in the background. Returns a function that stops it, or None when there is nothing to ask."""
    url = url or address()
    if not url:
        return None
    seconds = every() if seconds is None else seconds
    stopped = threading.Event()

    def run():
        answered = None
        wait = first_after
        while not stopped.wait(wait):
            wait = seconds
            now = ask(url)
            if now != answered:  # said once when it changes, so the log is not filled with a line every few minutes
                print(f"Keep awake: {url} {'answered' if now else 'did not answer'}", flush=True)
                answered = now

    minutes = seconds / 60
    print(f"Keep awake: asking {url} every {minutes:g} minute{'' if minutes == 1 else 's'}", flush=True)
    threading.Thread(target=run, name="keep-awake", daemon=True).start()
    return stopped.set
