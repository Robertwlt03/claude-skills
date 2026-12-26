# Special tests

## A write on a system with real data

Only when the user asks for one, with the account they name.

1. Say what will be sent and what it causes: mails, tickets, bookings.
2. Ask before every single submit, save or upload. A yes covers that one request.
3. Save the original of anything you change for the test, restore it right after, compare.
4. Stop at the first error, without a retry.

## Payments

The user pays and types the card, test cards too; name the provider's public test card for them,
and how long a payment process stays open. Without paying: click pay twice, change the payment
type, cancel, use an invalid token. Parallel requests only when the user asks for them, and never
read password fields or cookies.

## Access from another site

For checks on `Origin`, `Referer` and `Sec-Fetch-Site`: a small local HTML page with links, GET
and POST forms and an iframe, served on `127.0.0.1` and opened in the browser, because only a
browser sets these headers the way a user's browser does. Use invalid ids, so nothing real changes.

## Uploads that count as attacks

Test refused file types with harmless content (text, an image header). Files with attack patterns
set off virus scanners.
