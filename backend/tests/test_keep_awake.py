"""Checks for the requests that keep a free host from putting the API to sleep (app/services/keep_awake.py).

Run from backend/ with either:
    python -m pytest tests
    python tests/test_keep_awake.py

Nothing here leaves this machine: the "public address" is a small server started for the test.
"""
import os
import sys
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services import keep_awake  # noqa: E402

NAMES = ("KEEP_AWAKE", "KEEP_AWAKE_URL", "KEEP_AWAKE_MINUTES", "RENDER_EXTERNAL_URL")


@contextmanager
def settings(**given):
    """Run with exactly these settings, then put back whatever was there."""
    before = {name: os.environ.pop(name, None) for name in NAMES}
    os.environ.update(given)
    try:
        yield
    finally:
        for name in NAMES:
            os.environ.pop(name, None)
            if before[name] is not None:
                os.environ[name] = before[name]


@contextmanager
def a_host(status: int = 200):
    """A stand-in for the host's public address. Yields its address and the list of paths it was asked for."""
    asked = []

    class Answer(BaseHTTPRequestHandler):
        def do_GET(self):
            asked.append((self.path, self.headers.get("User-Agent")))
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"status":"ok"}')

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Answer)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", asked
    finally:
        server.shutdown()
        server.server_close()


def wait_for(condition, seconds: float = 5.0) -> bool:
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        if condition():
            return True
        time.sleep(0.02)
    return condition()


def test_nothing_is_asked_where_there_is_no_public_address():
    with settings():
        assert keep_awake.address() is None, "run locally, the service has nobody to ask"
        assert keep_awake.start() is None
    with settings(RENDER_EXTERNAL_URL="not an address"):
        assert keep_awake.address() is None


def test_the_hosts_own_address_is_asked_for_its_health_page():
    with settings(RENDER_EXTERNAL_URL="https://example-api.onrender.com/"):
        assert keep_awake.address() == "https://example-api.onrender.com/api/health"
    with settings(RENDER_EXTERNAL_URL="https://example-api.onrender.com", KEEP_AWAKE_URL="https://api.example.org"):
        assert keep_awake.address() == "https://api.example.org/api/health", "a named address comes first"


def test_it_can_be_switched_off():
    for word in ("0", "off", "false", "No"):
        with settings(RENDER_EXTERNAL_URL="https://example-api.onrender.com", KEEP_AWAKE=word):
            assert keep_awake.address() is None, word
            assert keep_awake.start() is None
    with settings(RENDER_EXTERNAL_URL="https://example-api.onrender.com", KEEP_AWAKE="1"):
        assert keep_awake.address() is not None


def test_requests_come_more_often_than_the_host_waits():
    limit = 15 * 60  # Render puts a free service to sleep after this many quiet seconds
    with settings():
        assert keep_awake.every() == keep_awake.EVERY_MINUTES * 60 < limit
    for typed, seconds in (("5", 300), ("0", 60), ("40", 14 * 60), ("soon", keep_awake.EVERY_MINUTES * 60)):
        with settings(KEEP_AWAKE_MINUTES=typed):
            assert keep_awake.every() == seconds < limit, typed


def test_one_request_reports_whether_the_host_answered():
    with a_host() as (base, asked):
        assert keep_awake.ask(f"{base}/api/health") is True
        assert asked == [("/api/health", "property-intelligence-keep-awake")]
    with a_host(status=503) as (base, _):
        assert keep_awake.ask(f"{base}/api/health") is False, "a host that is starting up has not answered"
    assert keep_awake.ask(f"{base}/api/health") is False, "nor has one that is not there at all"


def test_it_keeps_asking_until_it_is_stopped():
    with a_host() as (base, asked):
        stop = keep_awake.start(url=f"{base}/api/health", seconds=0.05, first_after=0.01)
        assert wait_for(lambda: len(asked) >= 4), "it asks again and again"
        assert {path for path, _ in asked} == {"/api/health"}
        stop()
        time.sleep(0.2)  # anything already on its way arrives
        count = len(asked)
        time.sleep(0.3)
        assert len(asked) == count, "once stopped, it asks no more"


def test_a_host_that_does_not_answer_is_asked_again():
    with a_host(status=502) as (base, asked):
        stop = keep_awake.start(url=f"{base}/api/health", seconds=0.05, first_after=0.01)
        try:
            assert wait_for(lambda: len(asked) >= 3), "one failure does not end it"
        finally:
            stop()


def test_the_service_starts_and_stops_it_and_reports_how_long_it_has_been_up():
    from fastapi.testclient import TestClient

    from app.main import app

    with a_host() as (base, asked):
        with settings(KEEP_AWAKE_URL=base):
            before = threading.active_count()
            with TestClient(app) as client:  # entering runs the service's start-up, leaving runs its shutdown
                assert any(t.name == "keep-awake" for t in threading.enumerate()), "started with the service"
                reply = client.get("/api/health").json()
                assert reply["status"] == "ok" and isinstance(reply["up_for"], int) and reply["up_for"] >= 0
            assert wait_for(lambda: threading.active_count() <= before), "stopped with the service"
    with settings():
        with TestClient(app) as client:
            assert not any(t.name == "keep-awake" for t in threading.enumerate()), "locally there is nothing to keep awake"
            assert client.get("/api/health").json()["status"] == "ok"


if __name__ == "__main__":
    tests = [f for name, f in globals().items() if name.startswith("test_") and callable(f)]
    for t in tests:
        t()
        print("ok  ", t.__name__)
    print(f"{len(tests)} checks passed")
