# Facts and placeholders

## The facts a page needs

| Fact | Where it shows | If it is missing |
|---|---|---|
| Name, exactly as on the sign and in the business profile | Header, title, footer, JSON-LD `name` | Ask: without a name there is no page |
| What it is and offers, in the owner's words | Hero line, offer section | `OFFER` placeholder; never a made-up menu or price list |
| Street, postal code, town | Address section, footer, JSON-LD `address` | `ADDRESS`; no JSON-LD `address` |
| Phone | Hero button, contact, footer, JSON-LD `telephone` | `PHONE`; the call button is left out, not dead |
| Regular opening hours, per weekday | Hours table, JSON-LD `openingHoursSpecification` | `HOURS`; no hours in the JSON-LD |
| Holidays, closing days, holiday breaks, with dates | Notice above the hours table, JSON-LD `specialOpeningHoursSpecification` | `HOLIDAYS` with what to fill in |
| Booking or ordering: phone, e-mail, or a booking service's link | Hero button, contact | Leave the button out; booking by phone if a phone exists |
| E-mail | Contact, footer | `EMAIL` |
| Directions: parking, public transport, step-free access, entrance | Address section | `DIRECTIONS` once, as a hint; never invent a bus line |
| Photos the owner supplies | Hero or offer | `PHOTO` with what the photo should show; no stock photo, no AI image |
| Website address (domain) | Canonical link, JSON-LD `url` | `URL`; leave `url` and the canonical link out |
| Brand color, logo file | Tokens, header | Derive a calm palette from the trade; text logo from the name |
| Legal pages (Impressum, privacy policy) | Footer links | `LEGAL` placeholder link; the pages are not written here |

## Placeholder format

Every missing or unsure fact becomes a visible placeholder of a fixed type, so one search
(`\[TODO [A-Z_]+`) finds them all, with a hint in the page's language on what to fill in:

```text
[TODO <TYPE>: <hint>]
```

Types: `OFFER`, `ADDRESS`, `PHONE`, `EMAIL`, `HOURS`, `HOLIDAYS`, `DIRECTIONS`, `BOOKING`,
`PHOTO`, `URL`, `PRICE`, `LEGAL`, `CHECK` (a statement the owner must confirm).

- The hint says what is needed, never a guess: `[TODO PHONE: Telefonnummer eintragen]`, not
  `[TODO PHONE: 089 123456?]`.
- Style placeholders so they cannot be missed and cannot ship unnoticed: a dashed outline in the
  warning color, the text itself kept readable (contrast still passes).
- A placeholder never goes into the JSON-LD, the `<title>`, the meta description or an `href`.
  There the property or the element is left out, and the report says so.
- A fact the user gave that looks wrong (a postal code with four digits in Germany, hours that end
  before they start) stays as given and goes into the report as `CHECK`.

## Never invented

Reviews, star ratings, customer quotes, awards, "since 1920", prices, menu items, staff names,
certifications, health claims, parking, accessibility features, payment methods and opening
hours on public holidays. A sentence that would need one of them is either left out or carries
its placeholder.
