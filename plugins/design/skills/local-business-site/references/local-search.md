# Local search

Checked against schema.org (release 30.1) and Google Search Central in December 2026. In local results Google
leans mostly on the business profile (Google Business Profile, Apple Business Connect, Bing
Places); the website helps when it states the same facts in the same words. Markup is a hint,
not a guarantee of any display.

## The type

Use the most specific schema.org type that is true, as `@type`; fall back to `LocalBusiness`.

| Business | Type |
|---|---|
| Bakery, café, bar, restaurant | `Bakery`, `CafeOrCoffeeShop`, `BarOrPub`, `Restaurant` (also `FastFoodRestaurant`, `IceCreamShop`, `Winery`, `Brewery`) |
| Shop | A `Store` subtype when one fits (`BookStore`, `BikeStore`, `ClothingStore`, `Florist`, `GroceryStore`, `HardwareStore`, `JewelryStore`, `PetStore`, `ShoeStore`, `SportingGoodsStore`, `ToyStore` …), else `Store` |
| Practice | `Dentist`, `Physician` (a doctor's practice), `MedicalClinic`, `Optician`, `Pharmacy`, `VeterinaryCare`; therapists without their own type: `MedicalBusiness` |
| Craftsman | `Electrician`, `Plumber`, `HVACBusiness`, `RoofingContractor`, `HousePainter`, `Locksmith`, `GeneralContractor` (all `HomeAndConstructionBusiness`); car workshop `AutoRepair` |
| Beauty and care | `HairSalon`, `BeautySalon`, `DaySpa`, `NailSalon`, `TattooParlor` |
| Office | `AccountingService`, `Attorney`, `Notary`, `InsuranceAgency`, `RealEstateAgent`, `TravelAgency` |
| Sports club | `SportsClub`; a club without a place visitors come to: `SportsOrganization` (not a `LocalBusiness`) |
| Other club or association | `Organization` with `address` and `nonprofitStatus` when given; it is not a `LocalBusiness` unless it runs a place with opening hours |
| Gym, studio, school | `ExerciseGym`, `DanceSchool` … or `LocalBusiness` |

Check that the type exists on schema.org before using it; a misspelt type is ignored.

## Properties

Write the JSON-LD into `<head>` as one `<script type="application/ld+json">` block, from the facts
that are on the page. Leave out any property whose fact is missing.

| Property | Rule |
|---|---|
| `@context` | `"https://schema.org"` |
| `@id` | The home page's URL plus `#business`, once the domain is known: one id per location |
| `name` | Exactly as in the header and the business profile, no slogan, no town added |
| `address` | `PostalAddress` with `streetAddress`, `postalCode`, `addressLocality`, `addressCountry` (ISO code such as `DE`), each written exactly as on the page |
| `telephone` | International format (`+49 821 44892210`); the page may show the national form (`0821 4489 2210`), and the `tel:` link uses the international one |
| `url` | The home page's address, only when the domain is known; the same in `<link rel="canonical">` |
| `openingHoursSpecification` | One entry per set of days with the same times: `dayOfWeek` (`"Monday"` … or a list), `opens` and `closes` as `hh:mm`. Two services a day are two entries. Open past midnight: `closes` earlier than `opens` (`"18:00"` to `"02:00"`). Open around the clock: `"00:00"` to `"23:59"`. Closed all day: leave the day out, or give it `"00:00"` to `"00:00"` |
| `specialOpeningHoursSpecification` | Holidays, breaks, extra days, each with `validFrom` and `validThrough` (`yyyy-mm-dd`) and its times; closed: `"00:00"` to `"00:00"`. Only with real dates, never "public holidays" in general |
| `geo` | `GeoCoordinates` with `latitude` and `longitude` (at least five decimals), only when given |
| `image`, `logo` | Only files that exist on the site, as full URLs once the domain is known |
| `priceRange` | Only as given, under 100 characters (`"€€"` or `"8–25 €"`) |
| `servesCuisine`, `menu`, `acceptsReservations` | Restaurants and cafés: the cuisine as given; the menu's URL (`menu` is what Google documents; schema.org now prefers `hasMenu`); `acceptsReservations` whenever the user names a way to book (`true`, or the booking page's URL) |
| `medicalSpecialty`, `isAcceptingNewPatients` | Practices, only as given |
| `email`, `sameAs` | The e-mail address and the business's own profiles, only when given |
| `areaServed` | Craftsmen and services that go to the customer: the towns or region as given. A business with no place customers visit leaves `address` out of the markup and the page shows only the area |
| `aggregateRating`, `review` | **Never.** Ratings a business writes about itself are not eligible for review snippets, and ratings copied from a platform are not the site's to mark up |

## Title and description

- `<title>`: name, what, where, in at most about 60 characters: "Backhaus Kornfeld – Sauerteigbrot
  in Augsburg-Pfersee". No list of keywords, no "Home".
- `<meta name="description">`: one or two sentences with what visitors look for, from facts:
  what it offers, the district, and how to reach it ("Brot aus Natursauerteig, Brezn und
  Zimtschnecken am Lindenweg 12. Mo–Fr 6:30–18:00 Uhr, Sa bis 13:00 Uhr. Brot vorbestellen:
  0821 4489 2210."). About 150 characters; never a placeholder.
- One `h1` with the name or the name and what it is.

## Name, address and phone

The name, the address and the phone number are written the same way in the header or hero, the
contact section, the footer, the title (name only), the JSON-LD and, as far as the user can
check, the business profile. Pick one spelling (`Lindenweg 12`, not `Lindenweg 12` in one place
and `Lindenw. 12` in another) and use it everywhere. The report reminds the owner to make the
business profile match the page.

## What does not help

Hidden text, the town repeated in every heading, pages for towns the business does not serve,
and markup for facts the page does not show: they mislead visitors and can cost a manual action.
`FAQPage` markup no longer earns a rich result (Google dropped it in May 2026); a FAQ section is
fine when visitors need it, without markup for its own sake.
