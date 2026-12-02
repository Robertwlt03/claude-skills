# Finding the services a site uses

## Where to look

Search the site's code, templates, configuration and built pages, not only the source. Every
host other than the site's own is a service that receives at least the visitor's IP address.

| Look for | Usually means |
|---|---|
| `fonts.googleapis.com`, `fonts.gstatic.com`, `use.typekit.net`, `fonts.bunny.net` | Web fonts loaded from another server |
| `google.com/maps`, `maps.googleapis.com`, `api.mapbox.com`, `openstreetmap.org` tiles | Embedded map |
| `youtube.com/embed`, `youtube-nocookie.com`, `player.vimeo.com` | Embedded video |
| `<form action="https://…">`, `formspree.io`, `getform.io`, `netlify` form attributes | Form sent through a form service |
| `googletagmanager.com`, `gtag(`, `google-analytics.com`, `matomo`, `plausible`, `etracker` | Analytics or tag manager |
| `connect.facebook.net`, `fbq(`, `snap.licdn.com`, `analytics.tiktok.com` | Advertising pixel |
| `recaptcha`, `hcaptcha`, `challenges.cloudflare.com` | Bot protection |
| `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `unpkg.com`, `code.jquery.com` | Scripts from a content delivery network |
| `js.stripe.com`, `paypal.com/sdk` | Payment provider |
| Newsletter sign-up forms (Brevo, Mailchimp, CleverReach, rapidmail) | Newsletter service |
| `document.cookie`, `localStorage`, `sessionStorage`, `Set-Cookie`, `setcookie(` | Storage in the visitor's browser |
| Chat widgets, comment systems, review badges, social media buttons | Third-party widget |

The host itself (from the user, a deploy configuration or DNS facts the user gives) is always a
service: it receives every request and keeps server logs.

## What each part of the privacy policy says

For every service, in this order and in the page's language:

1. What it is and who provides it: company name and address (`[TODO PROVIDER: …]` if unknown).
2. What data it gets, by class from `references/placeholders.md`.
3. Why: the concrete purpose on this site ("to show the way to the shop"), never "to improve
   our services".
4. The legal basis, with the article: consent (Art. 6 (1) (a) GDPR), contract or pre-contract
   steps (b), legal obligation (c), legitimate interest (f) with the interest named. If a
   service reads or stores in the visitor's browser and is not strictly necessary, consent under
   § 25 (1) TDDDG comes first (`references/consent.md`).
5. Whether the provider processes the data on the site's behalf (processor under Art. 28 GDPR,
   needs a data processing agreement) or for its own purposes.
6. Transfer outside the EU or EEA: the country and what it rests on (adequacy decision, such as
   the EU-US Data Privacy Framework for certified US companies, or standard contractual
   clauses). If unknown, `[TODO TRANSFER: …]`.
7. How long the data is kept, or `[TODO RETENTION: …]`.
8. How to object or withdraw consent, where that applies.

A service loaded from another server without a need (fonts, scripts from a CDN) can usually be
hosted on the site's own server instead. Say so in the report as an option, not in the page.
