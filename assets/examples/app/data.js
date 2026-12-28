// Example data for the Wattle demo. Every reading is a pure function of meter and time, so each
// visit, each page and each CSV export shows the same numbers. Units: kW for electricity and heat,
// liters per hour for water. One slot is 15 minutes; slot 0 starts "now", slot -1 is the last one read.
(() => {
  const DAY = 96, WEEK = 7 * DAY, KEEP = 60 * DAY;
  const NOW = Date.UTC(2026, 11, 10, 7); // a Thursday, 07:00
  const SLOT = 15 * 60e3;
  const NOW_SLOT = 28; // 07:00 is the 28th quarter hour of its day

  const MEDIA = {
    electricity: { name: "Electricity", flow: "kW", sum: "kWh", per: 1, rate: 0.3 },
    heat: { name: "Heat", flow: "kW", sum: "kWh", per: 1, rate: 0.11 },
    water: { name: "Water", flow: "L/h", sum: "m³", per: 1000, rate: 5.2 },
  };

  /* Noise that never changes: an integer hash, mapped to -1 … 1 */
  const noise = (seed, n) => {
    let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n | 0, 0xc2b2ae35);
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
    x = Math.imul(x ^ (x >>> 13), 0x297a2d39);
    return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const span = (h, from, to, soft) => step(from - soft, from + soft, h) * (1 - step(to - soft, to + soft, h));

  const dayOf = (s) => Math.floor((NOW_SLOT + s) / DAY);
  const hourOf = (s) => (((NOW_SLOT + s) % DAY + DAY) % DAY) / 4;
  const weekdayOf = (s) => (((dayOf(s) + 4) % 7) + 7) % 7; // 0 is Sunday
  /* Colder toward December, with mild and cold spells */
  const cold = (d) => 1 + d * 0.006 + 0.07 * Math.sin(d / 3.1) + 0.04 * noise(77, d);

  /* A use is [weekdays, from, to, softness in hours, extra load] */
  const WORK = "12345";
  const PART = {
    classrooms: {
      electricity: { base: 1.5, uses: [[WORK, 7.6, 13.2, 0.7, 11], [WORK, 13.2, 16.2, 0.8, 6], [WORK, 17, 19.5, 0.5, 2.4]] },
      heat: { base: 11, uses: [[WORK, 5.2, 7.6, 0.6, 52], [WORK, 7.6, 15.5, 0.8, 34]] },
      water: { uses: [[WORK, 7.7, 15.7, 0.4, 90]], breaks: [9.5, 11.25, 13], pulse: 260 },
    },
    gym: {
      electricity: { base: 1.2, uses: [[WORK, 8, 16, 0.5, 4.6], ["1234", 17.2, 21.4, 0.3, 7.2], ["6", 9, 14, 0.5, 5.2]] },
      heat: { base: 7, uses: [[WORK, 5.6, 8, 0.6, 30], [WORK, 8, 20.6, 0.8, 19], ["6", 7, 14, 0.7, 18]] },
      water: { uses: [[WORK, 9, 15.5, 0.5, 70], ["1234", 19, 21.9, 0.35, 420], ["6", 11, 14.4, 0.5, 260]] },
    },
    kitchen: {
      electricity: { base: 2.3, cycle: 0.22, uses: [[WORK, 7.4, 13.1, 0.5, 14.5], [WORK, 13.1, 14.8, 0.4, 5]] },
      heat: { base: 3, uses: [[WORK, 5.8, 13.5, 0.7, 11]] },
      water: { uses: [[WORK, 7.6, 11.4, 0.5, 210], [WORK, 11.4, 14.5, 0.4, 390]] },
    },
    offices: {
      electricity: { base: 2.6, uses: [[WORK, 7.3, 17.4, 0.9, 15]] },
      heat: { base: 12, uses: [[WORK, 5.4, 7.6, 0.6, 48], [WORK, 7.6, 17, 0.8, 30]] },
      water: { uses: [[WORK, 7.5, 17.2, 0.6, 120]], breaks: [10, 12.5], pulse: 90 },
    },
    open: {
      electricity: { base: 2, uses: [["23456", 9.4, 19.2, 0.5, 9.5]] },
      heat: { base: 9, uses: [["23456", 6.2, 9, 0.6, 30], ["23456", 9, 18.6, 0.8, 21]] },
      water: { uses: [["23456", 9.6, 19, 0.5, 65]] },
    },
    always: {
      electricity: { base: 5.2, uses: [["0123456", 6.5, 22.5, 1, 3.6]] },
      heat: { base: 19, uses: [["0123456", 5.5, 21.5, 0.9, 12]] },
      water: { uses: [["0123456", 6.2, 22.3, 0.8, 80]], floor: 5 },
    },
    evening: {
      electricity: { base: 1.1, uses: [[WORK, 14, 21.6, 0.5, 8], ["6", 10, 18, 0.6, 5]] },
      heat: { base: 8, uses: [[WORK, 11.5, 14, 0.6, 34], [WORK, 14, 20.8, 0.8, 22], ["6", 8, 17, 0.7, 20]] },
      water: { uses: [[WORK, 14.2, 21.4, 0.5, 75], ["6", 10, 17.6, 0.6, 50]] },
    },
  };

  /* [id, name, kind, scale, parts]; a part is [id, name, profile, scale] */
  const BUILDINGS = [
    ["lindenhof", "Lindenhof School", "School", 1, [["west", "West wing", "classrooms", 1.12], ["east", "East wing", "classrooms", 0.94], ["gym", "Gym", "gym", 1], ["kitchen", "Kitchen", "kitchen", 1]]],
    ["townhall", "Town Hall", "Offices", 1.1, [["main", "Main house", "offices", 1.1], ["annex", "Annex", "offices", 0.6]]],
    ["birch", "Birch Lane Daycare", "Daycare", 0.45, [["rooms", "Group rooms", "classrooms", 1], ["kitchen", "Kitchen", "kitchen", 0.5]]],
    ["library", "Central Library", "Library", 1, [["reading", "Reading rooms", "open", 1.3], ["archive", "Archive", "always", 0.5]]],
    ["harbor", "Harbor Sports Hall", "Sports hall", 1.2, [["hall", "Hall", "gym", 1.2], ["changing", "Changing rooms", "gym", 0.5]]],
    ["north", "North Fire Station", "Fire station", 0.9, [["vehicles", "Vehicle hall", "always", 0.7], ["quarters", "Quarters", "always", 1]]],
    ["music", "Music School", "School", 0.7, [["house", "Whole house", "evening", 1]]],
    ["riverside", "Riverside School", "School", 0.85, [["main", "Main wing", "classrooms", 1.5], ["gym", "Gym", "gym", 0.8]]],
    ["community", "Community Center", "Meeting place", 0.8, [["hall", "Hall", "evening", 1.1], ["offices", "Offices", "offices", 0.4]]],
    ["museum", "Museum Depot", "Storage", 0.6, [["depot", "Depot", "always", 1]]],
    ["canal", "Canal Street Workshop", "Workshop", 1, [], "new"],
    ["oldtown", "Old Town Clinic", "Practice", 0.7, [["practice", "Practice rooms", "offices", 0.8]], "offline"],
  ].map(([id, name, kind, scale, parts, status = "live"], b) => ({
    id, name, kind, status,
    meters: parts.flatMap(([pid, part, profile, partScale], p) => Object.keys(MEDIA).map((medium, m) => ({
      id: `${id}-${pid}-${medium}`, part, medium, building: id,
      number: `${"EHW"[m]}-${String(b + 1).padStart(2, "0")}${p + 1}`,
      seed: b * 1000 + p * 10 + m + 1, scale: scale * partScale, profile: PART[profile][medium],
      faults: [], cache: new Float32Array(KEEP + 1).fill(-1),
    }))),
  }));
  const METERS = new Map(BUILDINGS.flatMap((b) => b.meters.map((m) => [m.id, m])));

  /* What is wrong. add: extra load; like: "schoolday" heats a free day like a working one. */
  const at = (day, hour) => day * DAY + hour * 4 - NOW_SLOT; // day 0 is today
  const ALERTS = [
    { id: "gym-fans", meter: "lindenhof-gym-electricity", from: at(-1, 21.5), to: null, add: 6.3, state: "new",
      title: "Gym uses power all night", cause: "Ventilation left on manual after evening training.",
      todo: "Set the switch in the gym plant room back to automatic." },
    { id: "kitchen-drip", meter: "lindenhof-kitchen-water", from: at(-3, 23), to: null, add: 24, state: "new",
      title: "Water runs in the empty kitchen", cause: "A dripping pipe or a valve that does not close. The flow is small and never stops.",
      todo: "Look under the dishwasher first, then close the kitchen valve overnight." },
    { id: "west-weekend", meter: "lindenhof-west-heat", from: at(-5, 5), to: at(-4, 16), add: 38, state: "seen",
      title: "West wing was heated on a free weekend", cause: "The heating schedule still holds the open day of November 28.",
      todo: "Delete the exception for Saturday and Sunday in the heating controls." },
    { id: "east-silent", meter: "lindenhof-east-water", from: at(-6, 13), to: at(-6, 15.25), add: 0, state: "solved",
      title: "East wing water meter was silent", cause: "The radio module lost its connection for nine readings.",
      todo: "Nothing. The missing readings arrived at 15:15." },
    { id: "harbor-shower", meter: "harbor-changing-water", from: at(-1, 22.25), to: null, add: 140, state: "new",
      title: "A shower is still running", cause: "A push valve that stuck after the last training.",
      todo: "Check the valves in changing room 2." },
    { id: "community-heat", meter: "community-hall-heat", from: at(-1, 21), to: null, add: 21, state: "new",
      title: "The hall is heated overnight", cause: "The party switch was pressed on Wednesday evening.",
      todo: "Press it again, or wait until it ends at 09:00." },
    { id: "library-light", meter: "library-reading-electricity", from: at(-1, 19.5), to: null, add: 3.1, state: "seen",
      title: "Lights stay on in the reading rooms", cause: "The cleaning light was not switched off.",
      todo: "Switch it off at the door to the stairs." },
  ];
  for (const a of ALERTS) METERS.get(a.meter).faults.push(a);

  function reading(m, s) {
    if (s < -KEEP || s >= 0) return 0;
    if (m.cache[-s] >= 0) return m.cache[-s];
    const { base = 0, uses, cycle = 0, breaks = [], pulse = 0, floor = 0 } = m.profile;
    const h = hourOf(s), d = dayOf(s), wd = String(weekdayOf(s));
    let v = base * (1 + cycle * Math.sin(s * 1.9 + m.seed));
    const busy = 1 + 0.05 * noise(m.seed, d);
    for (const [days, from, to, soft, add] of uses) if (days.includes(wd)) v += add * busy * span(h, from, to, soft);
    if (WORK.includes(wd)) for (const b of breaks) v += pulse * busy * span(h, b, b + 0.4, 0.2);
    if (m.medium === "water") {
      v = v < 3 ? floor * (1 + noise(m.seed, s)) : v * (1 + 0.16 * noise(m.seed, s));
    } else {
      v *= 1 + 0.025 * noise(m.seed, s) + 0.03 * noise(m.seed + 5, s >> 3);
      if (m.medium === "heat") v *= cold(d);
    }
    v *= m.scale;
    for (const f of m.faults) if (s >= f.from && (f.to === null || s < f.to)) {
      const ease = m.medium === "heat" ? Math.min(1, (s - f.from + 1) / 10) : 1;
      v += f.add * ease * (1 + 0.03 * noise(m.seed + 9, s));
    }
    return (m.cache[-s] = v);
  }

  /* Usual: the same quarter hour on this weekday, mean of the four weeks before; heat is corrected
     for the weather. */
  function usual(m, s) {
    let sum = 0;
    for (let k = 1; k <= 4; k++) {
      const past = s - k * WEEK;
      sum += reading(m, past) * (m.medium === "heat" ? cold(dayOf(s)) / cold(dayOf(past)) : 1);
    }
    return sum / 4;
  }

  /* The points of a chart: [first slot, slots per point, number of points] */
  const PERIODS = {
    day: { name: "Day", title: "Last 24 hours", from: -DAY, size: 1, count: DAY },
    week: { name: "Week", title: "Last 7 full days", from: -NOW_SLOT - WEEK, size: 4, count: 168 },
    month: { name: "Month", title: "Last 30 full days", from: -NOW_SLOT - 30 * DAY, size: 4, count: 720 },
  };
  const RECENT = { from: -WEEK, size: 4, count: 168 }; // up to now, for what an alert has cost so far
  /* When is a point too much? Share above usual, plus a floor; and how many points in a row. */
  const LIMIT = {
    electricity: { share: 1.22, floor: 1.2 },
    heat: { share: 1.3, floor: 7 },
    water: { share: 1.25, floor: 9 },
  };

  /* One meter: mean flow per point. extra is the part that is too much. */
  function meterSeries(m, period, shift) {
    const { from, size, count } = PERIODS[period] ?? RECENT, points = [];
    for (let i = 0; i < count; i++) {
      const s = from + i * size - shift;
      let v = 0, u = 0;
      for (let k = 0; k < size; k++) { v += reading(m, s + k); u += usual(m, s + k); }
      points.push({ s, size, v: v / size, u: u / size, extra: 0, hot: false });
    }
    const { share, floor } = LIMIT[m.medium], need = Math.ceil(6 / size) + 1;
    const over = points.map((p) => p.v > p.u * share && p.v - p.u > floor * Math.min(1, m.scale + 0.2));
    for (let i = 0; i < count; i++) if (over[i]) {
      let end = i; while (over[end + 1]) end++;
      if (end - i + 1 >= need) for (const p of points.slice(i, end + 1)) { p.hot = true; p.extra = p.v - p.u; }
      i = end;
    }
    return points;
  }

  /* Several meters add up, point by point. A point is marked when one of them is, so the building, its
     meters and the list of buildings always agree on what was too much. */
  function series(meters, medium, period, shift = 0) {
    const [first, ...rest] = meters.map((m) => meterSeries(m, period, shift));
    for (const other of rest) other.forEach((q, i) => {
      const p = first[i];
      p.v += q.v; p.u += q.u; p.extra += q.extra; p.hot ||= q.hot;
    });
    return first;
  }

  /* Totals of a series, in kWh or m³, and what the marked part cost */
  function totals(points, medium) {
    const { per, rate } = MEDIA[medium];
    let v = 0, u = 0, extra = 0;
    for (const p of points) {
      const f = p.size === DAY ? 1 : p.size / 4 / per; // a bar of a day already is a total
      v += p.v * f; u += p.u * f; extra += p.extra * f;
    }
    return { v, u, change: u ? v / u - 1 : 0, extra, cost: extra * rate };
  }

  /* Mean flow between midnight and 04:00, over the nights of a period */
  function night(m, period) {
    const nights = { day: 1, week: 7, month: 30 }[period];
    let sum = 0;
    for (let d = 0; d < nights; d++) for (let k = 0; k < 16; k++) sum += reading(m, at(-d, 0) + k);
    return sum / nights / 16;
  }

  /* What a chart shows: one bar per hour for a day, one bar per day for a week or a month. An hour
     carries its mean flow, which is the amount of that hour; a day carries its total. */
  function bars(points, medium) {
    const { size } = points[0], per = size === 1 ? 4 : 24;
    const scale = size === 4 ? 1 / MEDIA[medium].per : 1 / per;
    return Array.from({ length: points.length / per }, (_, i) => {
      const part = points.slice(i * per, (i + 1) * per), sum = (key) => part.reduce((n, p) => n + p[key], 0) * scale;
      return { s: part[0].s, size: size * per, v: sum("v"), u: sum("u"), extra: sum("extra"), hot: part.some((p) => p.hot) };
    });
  }

  const metersOf = (building, medium, meter) => building.meters.filter((m) => m.medium === medium && (!meter || m.id === meter));

  globalThis.Wattle = {
    DAY, WEEK, NOW, SLOT, MEDIA, PERIODS, BUILDINGS, ALERTS, METERS,
    building: (id) => BUILDINGS.find((b) => b.id === id) ?? BUILDINGS[0],
    date: (s) => new Date(NOW + s * SLOT), at, hourOf,
    reading, usual, series, totals, night, bars, metersOf,
  };
})();
