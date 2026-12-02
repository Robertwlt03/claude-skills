# Placeholders and data classes

## Placeholders

Every fact that is missing, unsure or only half given becomes a placeholder in the page, never a
guess. A placeholder has a fixed type, so all of them can be found with one search
(`\[TODO [A-Z_]+`), and a short hint in the page's language on what to fill in:

```text
[TODO <TYPE>: <hint>]
```

| Type | Stands for |
|---|---|
| `NAME` | Full name of the person or the company's registered name |
| `LEGAL_FORM` | GmbH, UG, e.K., GbR, e.V. and so on |
| `ADDRESS` | Postal address where documents can be served (no P.O. box) |
| `REPRESENTATIVE` | Managing director, board or other authorized representative |
| `EMAIL` | E-mail address for fast contact |
| `REGISTER` | Register court and number (commercial, partnership, cooperative or club register) |
| `VAT_ID` | VAT identification number, or the business identification number |
| `AUTHORITY` | Supervisory authority for an activity that needs a license |
| `PROFESSION` | Chamber, professional title, the state that granted it, the professional rules |
| `EDITOR` | Person responsible for journalistic or editorial content, with address |
| `PROVIDER` | A service provider's name and address |
| `PURPOSE` | Why a service or a piece of data is used |
| `RETENTION` | How long data is kept, or the rule that decides it |
| `TRANSFER` | Transfer outside the EU and what it rests on |
| `DPO` | Data protection officer and how to reach them |
| `DATE` | Date the page was last updated |
| `CHECK` | A statement that needs the user's or a lawyer's decision |

Hints say what is needed, not what it probably is: `[TODO VAT_ID: USt-IdNr. eintragen]`, not
`[TODO VAT_ID: DE123456789?]`. A fact the user gave that looks wrong (a register number in an
odd format) stays as given and goes into the report.

## Data classes

Name the personal data a service handles by class, so each part of the privacy policy says the
same kind of thing in the same words:

| Class | Examples on a website |
|---|---|
| Connection data | IP address, date and time, page requested, browser, referrer |
| Contact data | Name, e-mail address, phone number, postal address |
| Content data | Messages, orders, comments, uploaded files |
| Usage data | Pages viewed, clicks, time on page, device information |
| Contract and payment data | Order items, invoice address, payment method, bank or card details |
| Special categories (Art. 9 GDPR) | Health, religion, political opinion, sexual orientation, biometric data |

Special categories, data about children and payment card data are always on the lawyer's list.
