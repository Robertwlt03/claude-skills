# Cookies and consent

## Does it need consent?

§ 25 TDDDG covers every storage of and access to information in the visitor's device: cookies,
local storage, session storage, fingerprinting, pixels that read device data. It does not matter
whether the information is personal. Consent is needed unless one of two exceptions applies:

1. The storage or access only serves to send a message over a public network.
2. It is strictly necessary to provide a service the visitor explicitly asked for.

| Usually strictly necessary (no consent) | Usually needs consent |
|---|---|
| Shopping cart, login session, the security token of a form | Analytics and statistics (also with a "cookieless" setting, if it reads device data) |
| Load balancing | Advertising, retargeting, pixels |
| Storing the visitor's consent choice itself | Embedded videos, maps and social media that set cookies or read the device |
| A language or accessibility setting the visitor chose | A/B tests, heat maps, session recordings |

What happens with personal data afterwards is a separate question under the GDPR: a cookie that
needs no consent under § 25 still needs a legal basis and a part in the privacy policy.

Loading fonts, scripts or maps from another server stores nothing on the device, but it sends
the visitor's IP address to that provider. That is a GDPR question, not a § 25 one: German
courts have found remotely loaded Google Fonts unlawful without consent. Offer hosting such files
on the site's own server, and put the question on the lawyer's list when the site keeps loading
them remotely.

## Does the site need a banner?

- Only strictly necessary storage: no consent banner. Describe the cookies in the privacy policy.
- Anything that needs consent: a banner, or a click-to-load placeholder per embed (the map or
  video loads only after the visitor clicks it). A click-to-load placeholder is often enough for a
  site whose only consent case is one embed.

## What a consent banner must do

- Nothing that needs consent runs before the visitor agrees: no script, no pixel, no request to
  the embed's server.
- Reject is as easy as accept: on the same layer, same effort, no "Accept all" in bold next to a
  hidden "Settings" link.
- Every purpose is named with its providers; no pre-ticked boxes.
- Consent is as easy to withdraw as to give, from every page (for example a link in the footer).
- The banner does not cover the Impressum or the privacy policy.
- The choice is stored, so the banner does not reappear on every page.
