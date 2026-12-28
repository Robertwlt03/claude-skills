# Facts: Wattle (invented)

**What it is.** A web app that shows a building's caretaker what the building uses in electricity,
heat and water, and what is wrong tonight.

| Fact | Value |
|---|---|
| Source of the numbers | the meters a building already has, read every 15 minutes |
| Size of an account | up to 40 buildings |
| What it finds | night-time base load, leaks, heating that runs in empty rooms |
| What an alert names | the meter, the time, the likely cause |
| Export | CSV |
| Price | free for one building, then 19 euros a month per building, cancel monthly |
| Data | stays in the EU |
| Demo building | Lindenhof School: west wing, east wing, gym, kitchen |

**Example data, made up for the demo** (all in `data.js`): the other eleven buildings, every reading,
every alert, and the rates used for costs (electricity 0.30 euros per kWh, heat 0.11 euros per kWh,
water 5.20 euros per m³). The demo clock stands at Thursday, December 10, 2026, 07:00.

**To replace before a launch:** company, imprint, privacy page, sign-up. None of them is on the page.
