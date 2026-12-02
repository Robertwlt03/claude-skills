# Hookrelay

Hookrelay receives webhooks from payment providers and hands them to our order system.

## Setup

Run `pip install -r requirements.txt`, then `python -m app.server`.

## Configuration

Set `HOOK_SECRET` to the shared secret of the provider.
