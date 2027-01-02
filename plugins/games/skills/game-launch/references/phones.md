# Google Play and App Store

Read on the stores' pages on 1 January 2027. Open them again before you state a rule.

## Google Play

**The closed test decides the date.** A personal account created after 13 November 2023 needs [at
least 12 testers, opted in for 14 days without a
break](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) before it may
even apply for release. The answer usually takes up to a week.

- Someone who leaves and returns starts again at day one. Invite 15 to 20 people (judgment).
- Testers must opt in through the link. Invited is not opted in: count in the console.
- No paid tester services and no second accounts of your own.
- New apps and updates must target [Android 16, API level
  36](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en), since 31
  August 2026.
- [Developer verification](https://developer.android.com/developer-verification) has applied since
  30 September 2026 in Brazil, Indonesia, Singapore and Thailand and goes worldwide in 2027. It also
  touches files offered outside the store, for example on a download page.

| Item | Limit |
|---|---|
| Name, short text, long text | [30, 80, 4,000 characters](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en) |
| Icon | [512 x 512, PNG, up to 1,024 KB](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) |
| Feature graphic | 1024 x 500, no transparency |
| Phone pictures | 2 to 8, sides 320 to 3,840, long side at most 2.3 times the short one |
| For better placement | games: at least 3 at 1080 pixels or more, 16:9 or 9:16 |
| Video | a YouTube link, no ads, no age limit; only the first 30 seconds play by themselves |

The person fills in the console's forms. Prepare the answers from the code, not from memory: which
data leaves the device, which packages send it, which permissions the build really asks for, which
ages the game is for. A privacy policy is needed in the store and in the game.

**Free picture test:** published apps can compare up to two variants with the current page, one
thing at a time and for at least a week. Details: `picture-tests.md`.

## App Store

- Building needs a Mac with Xcode, or a rented one. Since 28 April 2026 uploads must be [built with
  Xcode 26 and its SDK or later](https://developer.apple.com/news/upcoming-requirements/).
- [Review](https://developer.apple.com/distribute/app-review/): at least half within 24 hours, 90 %
  within
  48. Plan two weeks anyway (judgment), because the first try often comes back.
- Over 40 % of open problems fall under "not complete": crashes, dead links, placeholder text, no
  login for the reviewer.
- For the EU the account needs a verified trader status. It can make an address public: the person
  decides that before paying the yearly fee.
- New age-rating questions have been mandatory since 31 January 2026.

| Item | Limit |
|---|---|
| [Name, subtitle](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) | 30 characters each |
| [Keywords](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) | 100 bytes, so an umlaut counts twice; no names of other games |
| Promotional text, long text | 170, 4,000 characters; the first can change without a review |
| [iPhone pictures](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) | 1 to 10; 1179 x 2556 or 1206 x 2622, plus a large size such as 1320 x 2868 |
| iPad pictures, if it runs there | 2064 x 2752 or 2048 x 2732 |
| iPhone Duo | both screens, from April 2027 for apps built with the iOS 27.1 SDK |

No transparency in any picture. Screenshots show the game in use, not the title screen. Apple's free
test takes up to three variants for up to 90 days; icons for it must already be in the published
app. Plan them into the build. Details: `picture-tests.md`.

From the [guidelines](https://developer.apple.com/app-store/review/guidelines/): a website in a
wrapper is refused (4.2), near copies too (4.1, 4.3). Paid random items must show the odds of each
type before the purchase (3.1.1). Sending personal data to an outside AI needs consent (5.1.2).

## Both

- **A real phone, a weak one, before anything is handed in.** Play ten minutes: heat, frame rate,
  touch at the edges, a call in the middle, sound after coming back, no network, a full restart. A
  simulator proves none of that.
- Leave out paid random items in a first game. Since October 2026 PEGI raises existing digital games
  that have them [to
  16](https://pegi.info/news/pegi-updates-age-ratings-existing-games-paid-random-items); new ones
  have been rated by the same categories since June.
- No ad package and no tracking means no consent dialog and short privacy forms. That is a good
  reason to sell one unlock instead.
- Signing keys: the person creates, stores and backs them up. Never in the repository, never in a
  chat.
- Release in steps if the store offers it, and watch crashes before you widen it.
