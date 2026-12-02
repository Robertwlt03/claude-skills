"""Receives provider webhooks and processes them in the background."""

import hashlib
import hmac
import os
import time

from app.queue import dead_letters, jobs
from app.orders import apply_payment

SECRET = os.environ["HOOK_SECRET"].encode()
MAX_ATTEMPTS = 3


def receive(body: bytes, signature: str) -> int:
    """HTTP handler for POST /hooks: check the signature, queue the event, answer at once."""
    expected = hmac.new(SECRET, body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return 401
    jobs.put(body)
    return 202


def worker() -> None:
    """Takes events off the queue and applies them to orders, retrying with backoff."""
    while True:
        body = jobs.get()
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                apply_payment(body)
                break
            except ConnectionError:
                time.sleep(2 ** attempt)
        else:
            dead_letters.put(body)
