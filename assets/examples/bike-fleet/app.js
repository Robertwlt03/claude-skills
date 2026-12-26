'use strict';

const CONFIG = {
  source: 'fleet.json',
  pollSeconds: 30,
  staleMinutes: 10,
  // Minutes between two trend readings. The feed does not say, so the page counts in readings.
  // Set this and every forecast switches to minutes.
  minutesPerReading: null,
  horizon: 4,        // readings to look ahead
  steadyBelow: 0.5,  // average change per reading that still counts as steady
  planMinutes: 120,  // a plan the feed has not confirmed by then no longer counts as help
  nearlyShare: 0.1,  // bikes or free docks left, as a share of all docks
};

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`dispatch.${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`dispatch.${key}`, JSON.stringify(value)); } catch { /* private window: lasts until reload */ }
  },
};

const state = {
  data: null,
  waiting: null,       // readings that arrived while a plan form was open
  loadError: null,
  plans: store.get('plans', []),  // {id, van, station, move, repairs, copied, atNext, made}
  calmHidden: store.get('calmHidden', false),
  open: null,          // station id whose plan form is open
  pickupOnly: false,   // the form was opened for a broken bike, not to move bikes
  query: '',
  groups: null,        // station id to group at the last reading
  fresh: new Set(),
  landed: new Set(),   // stations that just changed group
  manualCopy: null,
};

/* ---------- small helpers ---------- */

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  setProps(node, props);
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

function s(tag, props = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  setProps(node, props);
  node.append(...children.flat().filter(Boolean));
  return node;
}

function setProps(node, props) {
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const listNames = (names) => new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(names);

function ahead(readings) {
  if (CONFIG.minutesPerReading) return `${Math.max(1, Math.round(readings * CONFIG.minutesPerReading))} min`;
  return plural(Math.max(1, Math.round(readings)), 'reading');
}

function due(readings) {
  if (!CONFIG.minutesPerReading && Math.round(readings) <= 1) return 'around the next reading';
  return `in about ${ahead(readings)}`;
}

// Clock times are shown as written in the feed, whatever time zone the screen is in.
function clock(iso, withDay = true) {
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return withDay ? `${day}, ${iso.slice(11, 16)}` : iso.slice(11, 16);
}

function duration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 && hours < 24 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return plural(Math.floor(hours / 24), 'day');
}

/* ---------- the fleet model ---------- */

const station = (id) => state.data.stations.find((x) => x.id === id);
const repairsAt = (id) => state.data.repairs.filter((r) => r.station === id);
const plansFor = (vanId) => state.plans.filter((p) => p.van === vanId);
const isOld = (plan) => !plan.atNext && Date.now() - plan.made > CONFIG.planMinutes * 60000;
const half = (st) => Math.round(st.docks / 2);

function outlook(st) {
  const trend = st.trend.length ? st.trend : [st.bikes];
  const rate = trend.length > 1 ? (trend.at(-1) - trend[0]) / (trend.length - 1) : 0;
  const free = st.docks - st.bikes;
  const at = (kind, steps, text) => ({ kind, steps, text, rate });

  if (st.bikes <= 0) return at('empty', 0, 'Empty now');
  if (free <= 0) return at('full', 0, 'Full now');
  if (Math.abs(rate) >= CONFIG.steadyBelow) {
    const steps = rate < 0 ? st.bikes / -rate : free / rate;
    if (steps <= CONFIG.horizon) {
      return at(rate < 0 ? 'empty' : 'full', steps, `${rate < 0 ? 'Empty' : 'Full'} ${due(steps)}`);
    }
  }
  if (st.bikes / st.docks <= CONFIG.nearlyShare) return at('empty', CONFIG.horizon + 1, 'Nearly empty');
  if (free / st.docks <= CONFIG.nearlyShare) return at('full', CONFIG.horizon + 1, 'Nearly full');
  if (Math.abs(rate) < CONFIG.steadyBelow) return at(null, Infinity, 'Steady');
  return at(null, Infinity, rate < 0 ? 'Losing bikes slowly' : 'Filling slowly');
}

// A van's stops in order, with what it carries after each. The feed gives a next stop but no
// quantity, so that one is estimated (enough to bring the station to half full) unless a plan
// made here says what happens there (`atNext`).
function route(van) {
  let load = van.load;
  const stops = [];
  const go = (st, move, extra) => {
    load += -move + (extra.repairs?.length ?? 0);
    stops.push({ station: st, move, load, ...extra });
  };
  const next = van.next && station(van.next);
  const known = plansFor(van.id).find((p) => p.atNext);
  if (next && known) go(next, known.move, { planned: known, repairs: known.repairs });
  else if (next) {
    const earlier = state.data.vans.slice(0, state.data.vans.indexOf(van)).filter((v) => v.next === van.next);
    const wanted = half(next) - next.bikes - earlier.reduce((sum, v) => sum + route(v)[0].move, 0);
    go(next, clamp(wanted, -(van.capacity - load), load), { planned: null });
  }
  for (const plan of plansFor(van.id).filter((p) => !p.atNext)) go(station(plan.station), plan.move, { planned: plan, repairs: plan.repairs });
  return stops;
}

const loadAfter = (van) => route(van).at(-1)?.load ?? van.load;

function visitsTo(id) {
  return state.data.vans.flatMap((van) => {
    const stops = route(van);
    return stops.flatMap((stop, i) => (stop.station.id === id ? [{ van, stop, after: stops[i - 1]?.station }] : []));
  });
}

function levelAfter(st, visits) {
  const change = visits.reduce((sum, v) => sum + v.stop.move - (v.stop.repairs?.length ?? 0), 0);
  return clamp(st.bikes + change, 0, st.docks);
}

function survey() {
  const rows = state.data.stations.map((st) => {
    const look = outlook(st);
    const visits = visitsTo(st.id);
    const move = visits.reduce((sum, v) => sum + (v.stop.planned && isOld(v.stop.planned) ? 0 : v.stop.move), 0);
    const helped = look.kind === 'empty' ? move > 0 : move < 0;
    const group = !look.kind ? 'calm' : helped ? 'assigned' : 'needs';
    return { st, look, visits, group };
  });
  const byUrgency = (a, b) => a.look.steps - b.look.steps || b.st.docks - a.st.docks;
  const byName = (a, b) => a.st.name.localeCompare(b.st.name, 'de');
  return {
    needs: rows.filter((r) => r.group === 'needs').sort(byUrgency),
    assigned: rows.filter((r) => r.group === 'assigned').sort(byUrgency),
    calm: rows.filter((r) => r.group === 'calm').sort(byName),
  };
}

/* ---------- loading ---------- */

function parseFleet(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('The file is not valid JSON.'); }
  if (!raw || !Array.isArray(raw.stations)) throw new Error('The file has no list of stations.');
  if (Number.isNaN(Date.parse(raw.updated))) throw new Error('The file has no valid "updated" time.');
  const broken = raw.stations.find((x) => !x.id || !Number.isFinite(x.bikes) || !(x.docks > 0));
  if (broken) throw new Error(`Station ${broken.id ?? broken.name ?? 'without an id'} has no usable bike or dock count.`);
  const stations = raw.stations.map((x) => ({
    ...x, name: x.name || x.id, trend: (x.trend ?? []).slice(-(CONFIG.horizon + 1)),
  }));
  const badVan = (raw.vans ?? []).find((x) => !x.id || !Number.isFinite(x.load) || !(x.capacity > 0));
  if (badVan) throw new Error(`Van ${badVan.id ?? badVan.driver ?? 'without an id'} has no usable load or capacity.`);
  const vans = raw.vans?.map((x) => ({ ...x, driver: x.driver || x.id })) ?? [];
  const repairs = raw.repairs?.map((x) => ({
    ...x, bike: x.bike || 'Unknown bike', issue: x.issue || 'no issue given', since: Number.isNaN(Date.parse(x.since)) ? null : x.since,
  })) ?? [];
  return { updated: raw.updated, stations, vans, repairs };
}

async function load() {
  $('reload').setAttribute('aria-busy', 'true');
  let data;
  try {
    const response = await fetch(CONFIG.source, { cache: 'no-store' });
    if (!response.ok) throw new Error(`The server answered ${response.status} for ${CONFIG.source}.`);
    data = parseFleet(await response.text());
  } catch (error) {
    state.loadError = error instanceof TypeError ? `${CONFIG.source} could not be reached.` : error.message;
    state.data ? renderFeed() : renderProblem();
    return;
  } finally {
    $('reload').setAttribute('aria-busy', 'false');
  }
  state.loadError = null;
  // Same readings as on screen: leave the page alone, only the age moves on.
  if (JSON.stringify(data) === JSON.stringify(state.waiting ?? state.data)) renderFeed();
  else receive(data);
}

function receive(data) {
  state.loadError = null;
  if (state.open) {
    state.waiting = data;
    renderFeed();
    headlineFrom(data);
    return;
  }
  const changed = Boolean(state.data);
  state.data = data;
  state.waiting = null;

  // When the feed shows a planned stop as the van's next one, the plan keeps the details the feed
  // lacks. It is done with once the van moves on, or its van or station is gone.
  const kept = state.plans.flatMap((p) => {
    const van = data.vans.find((v) => v.id === p.van);
    if (!van || !data.stations.some((x) => x.id === p.station)) return [];
    if (van.next === p.station) return [{ ...p, atNext: true }];
    return p.atNext ? [] : [p];
  });
  savePlans(kept);

  const groups = groupsById(survey());
  if (changed) {
    const moved = [...groups.keys()].filter((id) => state.groups.get(id) !== groups.get(id));
    moved.forEach((id) => state.landed.add(id));
    state.fresh = new Set(moved.filter((id) => groups.get(id) === 'needs'));
    if (state.fresh.size) announce(`Now needs a van: ${listNames([...state.fresh].map((id) => station(id).name))}.`);
  }
  state.groups = groups;
  render();
}

const groupsById = (groups) => new Map(Object.values(groups).flat().map((r) => [r.st.id, r.group]));

// While a plan form is open the board waits, but the headline, the tab count and the spoken
// message must not: they come from the newest readings.
function headlineFrom(data) {
  const shown = state.data;
  state.data = data;
  const groups = survey();
  renderSituation(groups);
  const fresh = groups.needs.filter((r) => state.groups.get(r.st.id) !== 'needs').map((r) => r.st.name);
  if (fresh.length) announce(`Now needs a van: ${listNames(fresh)}.`);
  state.data = shown;
}

function savePlans(plans) {
  state.plans = plans;
  store.set('plans', plans);
}

function announce(text) { $('live').textContent = text; }

/* ---------- rendering ---------- */

function render() {
  const focused = document.activeElement?.dataset?.key;
  const groups = survey();
  $('problem').hidden = true;
  $('layout').hidden = false;
  renderFeed();
  renderSituation(groups);
  renderStations(groups);
  renderVans();
  renderRepairs();
  if (focused) document.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  state.landed.clear();
}

function renderFeed() {
  if (!state.data) return;
  const age = Date.now() - Date.parse(state.data.updated);
  const stale = age > CONFIG.staleMinutes * 60000;
  $('feed').replaceChildren(
    h('span', {}, `Readings from ${clock(state.data.updated)}`),
    stale ? h('span', { class: 'check' }, `${duration(age)} old, check the feed`) : '',
    state.loadError ? h('span', { class: 'check' }, `Reload failed. ${state.loadError}`) : '',
    state.waiting ? h('span', { class: 'check' }, 'New readings are in. Close the plan form to see them.') : '',
  );
}

function renderSituation({ needs, assigned }) {
  const first = needs[0];
  let text;
  if (!state.data.stations.length) text = 'The feed lists no stations';
  else if (needs.length === 1) text = `${first.st.name} needs a van: ${first.look.text.toLowerCase()}`;
  else if (needs.length > 1) text = `${needs.length} stations need a van, ${first.st.name} first: ${first.look.text.toLowerCase()}`;
  else if (assigned.length) text = 'Every station in trouble has a van assigned';
  else text = 'No station needs a van';
  $('headline').textContent = text;
  document.title = needs.length ? `(${needs.length}) Fleet dispatch` : 'Fleet dispatch';

  const { stations, vans, repairs } = state.data;
  const sum = (list, key) => list.reduce((total, x) => total + x[key], 0);
  const bikes = sum(stations, 'bikes');
  $('totals').textContent = `${plural(bikes, 'bike')} at stations, ${plural(sum(stations, 'docks') - bikes, 'dock')} free, `
    + `${plural(sum(vans, 'load'), 'bike')} on vans, ${plural(repairs.length, 'broken bike')} reported.`;
}

function triangle(kind) {
  return s('svg', { viewBox: '0 0 11 10', 'aria-hidden': 'true' },
    s('path', { class: `tri-${kind}`, d: kind === 'empty' ? 'M0 0h11L5.5 10z' : 'M0 10h11L5.5 0z' }));
}

function renderStations(groups) {
  const back = CONFIG.horizon;
  const span = CONFIG.minutesPerReading ? `${back * CONFIG.minutesPerReading} min` : plural(back, 'reading');
  const query = state.query.trim().toLocaleLowerCase('de');
  const matches = (r) => !query || `${r.st.name} ${r.st.id}`.toLocaleLowerCase('de').includes(query);

  const head = h('thead', {}, h('tr', {},
    h('th', { scope: 'col', class: 'c-station' }, 'Station'),
    h('th', { scope: 'col', class: 'num' }, 'Bikes'),
    h('th', { scope: 'col', class: 'num' }, 'Free docks'),
    h('th', { scope: 'col', class: 'c-graph graph' },
      h('span', { class: 'axis axis-past' }, `${span} ago`),
      h('span', { class: 'axis axis-now' }, 'Now'),
      h('span', { class: 'axis axis-next' }, `in ${span}`)),
    h('th', { scope: 'col', class: 'c-van' }, 'Van'),
    h('th', { scope: 'col', class: 'c-act' }, h('span', { class: 'visually-hidden' }, 'Action'))));

  const group = (title, rows, emptyText, hideable) => {
    const shown = rows.filter(matches);
    const hidden = hideable && state.calmHidden && !query;
    return h('tbody', {},
      h('tr', { class: 'group' },
        h('th', { scope: 'rowgroup', colspan: 3 }, h('h3', {}, title, h('span', {}, String(shown.length)))),
        h('td', { class: 'graph' }),
        h('td', { class: 'filler' }),
        h('td', { class: 'c-act' }, hideable && rows.length && !query ? h('button', {
          type: 'button', class: 'btn', 'data-key': 'calm', 'aria-expanded': String(!hidden),
          onclick: () => { state.calmHidden = !state.calmHidden; store.set('calmHidden', state.calmHidden); render(); },
        }, hidden ? 'Show' : 'Hide') : '')),
      hidden ? [] : shown.flatMap(stationRow),
      !shown.length ? h('tr', { class: 'empty-row' }, 
        h('td', { colspan: 3 }, query ? `No match for “${state.query.trim()}” here.` : emptyText), h('td', { class: 'graph' }), h('td', { class: 'filler', colspan: 2 })) : null);
  };

  $('stations').replaceChildren(head,
    group('Needs a van', groups.needs, 'No open decisions. A station appears here when it runs empty or fills up and no van is assigned.'),
    group('Van assigned', groups.assigned, 'No van is assigned to a station in trouble.'),
    group('No action needed', groups.calm, 'Every station is in one of the groups above.', true));

  $('legend').textContent = 'In each graph the top line means every dock is taken and the bottom line means no bikes. '
    + `The dashed part continues the average change over the last ${plural(back, 'reading')}; it ignores vans.`;
}

function stationRow({ st, look, visits, group }) {
  const broken = repairsAt(st.id);
  const free = st.docks - st.bikes;
  const open = state.open === st.id;
  const row = h('tr', { class: ['row', group === 'calm' && 'calm', state.landed.has(st.id) && 'landed'].filter(Boolean).join(' ') },
    h('th', { scope: 'row', class: 'c-station' },
      h('span', { class: 'name' }, st.name, state.fresh.has(st.id) && group === 'needs' ? h('span', { class: 'new' }, 'New') : ''),
      h('span', { class: 'state' }, look.kind ? triangle(look.kind) : '', look.text),
      broken.length ? h('span', { class: 'sub' }, plural(broken.length, 'broken bike')) : ''),
    h('td', { class: `num bikes${look.kind === 'empty' ? ' scarce' : ''}`, 'data-label': 'bikes' }, String(st.bikes)),
    h('td', { class: `num free${look.kind === 'full' ? ' scarce' : ''}`, 'data-label': 'free' }, String(free)),
    h('td', { class: 'c-graph graph' }, graph(st, look)),
    h('td', { class: 'c-van' }, visits.length ? visits.map((v) => visitNote(st, v, visits)) : h('span', { class: 'none' }, 'None')),
    h('td', { class: 'c-act' }, h('button', {
      type: 'button', class: `btn${group === 'needs' ? ' btn-main' : ''}`, 'data-key': `plan-${st.id}`,
      'aria-expanded': String(open), 'aria-label': `${open ? 'Close plan for' : 'Plan a van for'} ${st.name}`,
      onclick: () => (open ? closePlan() : openPlan(st.id)),
    }, open ? 'Close' : 'Plan a van')));
  return open ? [row, h('tr', { class: 'plan-row' }, h('td', { colspan: 6 }, planForm(st, look)))] : [row];
}

function moveText(stop, exact) {
  const n = Math.abs(stop.move);
  const parts = [];
  if (n) parts.push(`${stop.move > 0 ? 'bring' : 'collect'} ${exact ? '' : 'up to '}${n}`);
  if (stop.repairs?.length) parts.push(`pick up ${stop.repairs.join(', ')}`);
  return parts.join(', ') || (exact ? 'stop only' : 'nothing to bring or collect');
}

const sentence = (text) => text[0].toUpperCase() + text.slice(1);

function visitNote(st, { van, stop, after }, visits) {
  const last = visits.at(-1).stop === stop;
  const when = stop.planned && !stop.planned.atNext ? (after ? `after ${after.name}` : 'as next stop') : 'next stop';
  return h('div', {},
    h('span', { class: 'van-name' }, van.driver), `, ${when}`,
    h('span', { class: 'sub' }, `${sentence(moveText(stop, stop.planned))}${last ? `, then ${levelAfter(st, visits)} of ${st.docks}` : ''}`),
    stop.planned && isOld(stop.planned) ? h('span', { class: 'check' }, 'Old plan, not confirmed')
      : stop.planned && !stop.planned.copied ? h('span', { class: 'sub' }, `Planned here, ${van.driver} not told`) : '');
}

/* ---------- the graph ---------- */

const GRAPH = { height: 60, pad: 10, step: 46 / CONFIG.horizon };
const graphX = (offset) => `${50 + offset * GRAPH.step}%`;
const graphY = (bikes, docks) => GRAPH.pad + (1 - clamp(bikes / docks, 0, 1)) * (GRAPH.height - 2 * GRAPH.pad);

function graph(st, look) {
  const last = st.trend.length - 1;
  const y = (v) => graphY(v, st.docks);
  const reach = Math.min(look.steps, CONFIG.horizon);
  const projected = clamp(st.bikes + look.rate * reach, 0, st.docks);
  const running = look.kind && look.steps <= CONFIG.horizon;
  const cross = s('line', { class: 'cross', y1: 0, y2: GRAPH.height, visibility: 'hidden' });

  const svg = s('svg', {
    class: 'line', role: 'img',
    'aria-label': `Last readings: ${st.trend.join(', ')} bikes of ${st.docks} docks. ${look.text}.`,
  },
    s('line', { class: 'limit', x1: '4%', x2: '96%', y1: y(st.docks), y2: y(st.docks) }),
    s('line', { class: 'limit', x1: '4%', x2: '96%', y1: y(0), y2: y(0) }),
    cross,
    reach > 0 ? s('line', { class: `next ${running ? look.kind : ''}`, x1: '50%', y1: y(st.bikes), x2: graphX(reach), y2: y(projected) }) : null,
    st.trend.slice(1).map((v, i) => s('line', {
      class: 'past', x1: graphX(i - last), y1: y(st.trend[i]), x2: graphX(i + 1 - last), y2: y(v),
    })),
    s('circle', { class: 'dot', cx: '50%', cy: y(st.bikes), r: 5.5 }),
    running ? s('svg', { x: graphX(reach), y: y(look.kind === 'empty' ? 0 : st.docks), overflow: 'visible' },
      s('path', { class: `tri-${look.kind}`, d: look.kind === 'empty' ? 'M-8 -6h16L0 8z' : 'M-8 6h16L0 -8z' })) : null);

  svg.addEventListener('pointermove', (event) => {
    const box = svg.getBoundingClientRect();
    const share = ((event.clientX - box.left) / box.width) * 100;
    const offset = clamp(Math.round((share - 50) / GRAPH.step), -Math.max(last, 0), CONFIG.horizon);
    const bikes = offset < 0 ? st.trend[last + offset] : Math.round(clamp(st.bikes + look.rate * offset, 0, st.docks));
    cross.setAttribute('x1', graphX(offset));
    cross.setAttribute('x2', graphX(offset));
    cross.setAttribute('visibility', 'visible');
    const when = offset === 0 ? 'Now' : offset < 0 ? `${ahead(-offset)} ago` : `Forecast in ${ahead(offset)}, without vans`;
    showTip(event, plural(bikes, 'bike'), `${plural(st.docks - bikes, 'free dock')}. ${when}.`);
  });
  svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); $('tip').hidden = true; });
  return svg;
}

function showTip(event, value, label) {
  const tip = $('tip');
  tip.replaceChildren(h('strong', {}, value), label);
  tip.hidden = false;
  tip.style.left = `${clamp(event.clientX + 14, 8, innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${clamp(event.clientY - tip.offsetHeight - 14, 8, innerHeight - tip.offsetHeight - 8)}px`;
}

/* ---------- planning a stop ---------- */

function openPlan(id, pickupOnly = false) {
  state.open = id;
  state.pickupOnly = pickupOnly;
  render();
  const row = document.querySelector('.plan-row');
  if (!row) return;
  (row.querySelector('input:checked') ?? row.querySelector('input:not(:disabled), .btn'))?.focus({ preventScroll: true });
  row.scrollIntoView({ block: 'nearest' });
  row.previousElementSibling?.scrollIntoView({ block: 'nearest' });
}

function closePlan() {
  const id = state.open;
  state.open = null;
  state.waiting ? receive(state.waiting) : render();
  document.querySelector(`[data-key="plan-${CSS.escape(id)}"]`)?.focus();
}

function planForm(st, look) {
  const level = levelAfter(st, visitsTo(st.id));
  const booked = new Set(state.plans.flatMap((p) => p.repairs));
  const broken = repairsAt(st.id).filter((r) => !booked.has(r.bike));
  const direction = look.kind ? (look.kind === 'empty' ? 1 : -1) : (level < half(st) ? 1 : -1);
  const target = state.pickupOnly ? 0 : Math.abs(half(st) - level);

  const vans = state.data.vans.map((van) => {
    const load = loadAfter(van);
    return { van, load, room: van.capacity - load, last: route(van).at(-1)?.station };
  });
  // Most a van can move here, limited by its load or room and by the station itself.
  const most = (v, dir, picked) => Math.max(0, dir > 0
    ? Math.min(v.load, st.docks - level + picked)
    : Math.min(v.room - picked, level - picked));
  const wanted = (v, dir) => Math.min(most(v, dir, 0), target);
  const best = [...vans].sort((a, b) =>
    wanted(b, direction) - wanted(a, direction) || (broken.length && (b.room > 0) - (a.room > 0)) || plansFor(a.van.id).length - plansFor(b.van.id).length)[0];

  const form = h('form', { class: 'plan', novalidate: true, 'aria-label': `Plan a van for ${st.name}` });
  if (!best) {
    form.append(h('p', {}, 'The feed lists no vans, so no stop can be planned.'));
    return form;
  }

  const vanInputs = vans.map((v) => h('input', { type: 'radio', name: 'van', value: v.van.id, checked: v === best }));
  const vanNotes = vans.map(() => h('span', { class: 'sub' }));
  const moveInputs = [-1, 1].map((dir) => h('input', { type: 'radio', name: 'dir', value: dir, checked: dir === direction }));
  const count = h('input', { type: 'number', id: 'plan-count', min: 0, step: 1, inputmode: 'numeric', 'aria-describedby': 'plan-error' });
  const picks = broken.map((r) => h('input', { type: 'checkbox', value: r.bike, checked: best.room > 0 }));
  const error = h('p', { class: 'field-error', id: 'plan-error', role: 'alert' });
  const result = h('p');
  const submit = h('button', { type: 'submit', class: 'btn btn-main' });

  const read = () => {
    const v = vans[Math.max(0, vanInputs.findIndex((i) => i.checked))];
    const dir = Number(moveInputs.find((i) => i.checked).value);
    const repairs = picks.filter((i) => i.checked).map((i) => i.value);
    return { v, dir, repairs, n: count.value === '' ? NaN : Number(count.value), most: most(v, dir, repairs.length) };
  };
  const propose = () => {
    const now = read();
    count.value = clamp(target - (now.dir < 0 ? now.repairs.length : 0), 0, now.most);
  };
  const problem = ({ v, dir, n, repairs, most: limit }) => {
    if (repairs.length > v.room) return `${v.van.driver} has no room for a broken bike at that point.`;
    if (!Number.isInteger(n) || n < 0) return 'Enter a whole number of bikes.';
    if (n > limit) {
      if (dir > 0) return n > v.load ? `${v.van.driver} will have ${v.load} on board. Enter ${limit} or less.` : `${st.name} has docks for ${limit} more. Enter ${limit} or less.`;
      return n > v.room - repairs.length ? `${v.van.driver} has room for ${limit}. Enter ${limit} or less.` : `${st.name} will have ${limit} to collect. Enter ${limit} or less.`;
    }
    if (n === 0 && !repairs.length) return 'Enter at least 1 bike, or tick a broken bike to pick up.';
    return '';
  };
  let touched = false;  // no complaint before the dispatcher has done anything
  const update = () => {
    const now = read();
    vans.forEach((v, i) => {
      const where = v.last ? `after ${v.last.name}` : 'right away';
      vanNotes[i].textContent = now.dir > 0 ? `About ${v.load} on board ${where}` : `Room for about ${v.room} ${where}`;
    });
    const text = problem(now);
    error.textContent = touched ? text : '';
    count.setAttribute('aria-invalid', String(Boolean(touched && text)));
    submit.textContent = `Add stop for ${now.v.van.driver}`;
    const left = level + now.dir * now.n - now.repairs.length;
    if (text) result.textContent = !touched && level === half(st) ? `The vans already assigned bring ${st.name} to ${level} of ${st.docks}.` : '';
    else result.textContent = `${st.name} then has ${clamp(left, 0, st.docks)} of ${st.docks} docks taken.`;
    return !text;
  };
  const step = (by) => {
    const now = read();
    count.value = clamp((Number.isFinite(now.n) ? now.n : 0) + by, 0, now.most);
    touched = true;
    update();
  };

  form.append(
    h('fieldset', {}, h('legend', {}, 'Van'),
      vans.map((v, i) => h('label', { class: 'pick' }, vanInputs[i], h('span', {}, `${v.van.driver} (${v.van.id})`, vanNotes[i])))),
    h('div', {},
      h('fieldset', {}, h('legend', {}, 'What to do'),
        h('div', { class: 'moves' },
          h('label', { class: 'pick' }, moveInputs[0], 'Collect bikes'),
          h('label', { class: 'pick' }, moveInputs[1], 'Bring bikes'))),
      h('label', { class: 'field-label', for: 'plan-count' }, 'How many'),
      h('div', { class: 'count' },
        h('button', { type: 'button', class: 'btn', 'aria-label': 'One less', onclick: () => step(-1) }, '−'),
        count,
        h('button', { type: 'button', class: 'btn', 'aria-label': 'One more', onclick: () => step(1) }, '+')),
      error,
      broken.map((r, i) => h('label', { class: 'pick' }, picks[i], `Also pick up ${r.bike} (${r.issue})`))),
    h('div', { class: 'plan-end' }, result,
      h('button', { type: 'button', class: 'btn', onclick: closePlan }, 'Cancel'), submit));

  form.addEventListener('change', (event) => {
    touched = true;
    if (event.target !== count) propose();
    update();
  });
  count.addEventListener('input', () => { touched = true; update(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    touched = true;
    if (!update()) { count.focus(); return; }
    const { v, dir, n, repairs } = read();
    // Planning more for a stop the van already makes extends that stop.
    const same = route(v.van).find((stop) => stop.station.id === st.id);
    const plan = {
      id: `${Date.now()}`, van: v.van.id, station: st.id, copied: false, atNext: v.van.next === st.id, made: Date.now(),
      move: (same?.move ?? 0) + dir * n, repairs: [...(same?.repairs ?? []), ...repairs],
    };
    savePlans(same?.planned ? state.plans.map((p) => (p === same.planned ? plan : p)) : [...state.plans, plan]);
    state.landed.add(st.id);
    closePlan();
    announce(`Stop at ${st.name} added for ${v.van.driver}. ${v.van.driver} is not told yet. Copy the message under Vans.`);
  });

  propose();
  update();
  return form;
}

/* ---------- vans ---------- */

function messageFor(van, stop, after) {
  const n = Math.abs(stop.move);
  const lines = [`${van.driver} (${van.id}): ${after ? `after ${after.name} ` : ''}please go to ${stop.station.name}.`];
  if (n) lines.push(`${stop.move > 0 ? 'Bring' : 'Collect'} ${plural(n, 'bike')}.`);
  for (const bike of stop.repairs) {
    const issue = state.data.repairs.find((r) => r.bike === bike)?.issue;
    lines.push(`Pick up broken bike ${bike}${issue ? ` (${issue})` : ''}.`);
  }
  return lines.join(' ');
}

async function copyMessage(plan, text) {
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch { /* shown for copying by hand below */ }
  if (copied) markCopied(plan);
  state.manualCopy = copied ? null : plan.id;
  announce(copied ? 'Message copied. Paste it to the driver.' : 'The browser blocked copying. The message is selected under the stop, copy it from there.');
  refresh();
  if (!copied) document.querySelector(`[data-key="text-${plan.id}"]`)?.focus();
}

function markCopied(plan) {
  savePlans(state.plans.map((p) => (p.id === plan.id ? { ...p, copied: true } : p)));
}

// Redraws around an open plan form without throwing away what was typed into it.
function refresh() {
  if (!state.open) { render(); return; }
  const focused = document.activeElement?.dataset?.key;
  renderVans();
  if (focused) document.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

function renderVans() {
  const { vans } = state.data;
  $('vans').replaceChildren(...(vans.length ? vans.map((van) => {
    const stops = route(van);
    return h('li', {},
      h('div', { class: 'van-head' },
        h('h3', {}, van.driver, h('span', {}, van.id)),
        h('p', {}, `${van.load} on board, room for ${van.capacity - van.load}`)),
      h('div', { class: 'slots', 'aria-hidden': 'true' }, Array.from({ length: van.capacity }, (_, i) => h('i', { class: i < van.load ? 'on' : null }))),
      stops.length ? h('ol', { class: 'stops' }, stops.map((stop, i) => vanStop(van, stop, i, stops[i - 1]?.station)))
        : h('p', { class: 'none' }, 'No stop yet. Choose “Plan a van” at a station.'));
  }) : [h('li', { class: 'none' }, 'The feed lists no vans.')]));
}

function vanStop(van, stop, index, after) {
  const plan = stop.planned;
  const text = plan && messageFor(van, stop, after);
  return h('li', {},
    h('span', { class: 'n' }, String(index + 1)),
    h('div', {},
      h('span', { class: 'van-name' }, stop.station.name),
      h('span', { class: 'sub' }, sentence(moveText(stop, plan))),
      plan ? [
        isOld(plan) ? h('span', { class: 'check' }, `Planned ${duration(Date.now() - plan.made)} ago and not confirmed by the feed. Still on?`) : null,
        h('span', { class: plan.copied ? 'sub' : 'check' }, plan.copied ? `Planned here, message copied for ${van.driver}` : `Planned here, ${van.driver} not told yet`),
        h('div', { class: 'stop-actions' },
          h('button', { type: 'button', class: `btn${plan.copied ? '' : ' btn-main'}`, 'data-key': `copy-${plan.id}`, onclick: () => copyMessage(plan, text) }, plan.copied ? 'Copy again' : 'Copy message'),
          h('button', {
            type: 'button', class: 'btn', 'data-key': `remove-${plan.id}`, 'aria-label': `${plan.atNext ? 'Clear plan for' : 'Remove'} stop at ${stop.station.name}`,
            onclick: () => {
              savePlans(state.plans.filter((p) => p.id !== plan.id));
              state.open = null;
              announce(`Plan for ${stop.station.name} removed.`);
              state.waiting ? receive(state.waiting) : render();
              document.querySelector(`[data-key="plan-${CSS.escape(stop.station.id)}"]`)?.focus();
            },
          }, plan.atNext ? 'Clear plan' : 'Remove')),
        state.manualCopy === plan.id ? h('textarea', { class: 'message', readonly: true, rows: 3, 'aria-label': 'Message to copy', 'data-key': `text-${plan.id}`,
          onfocus: (e) => e.target.select(),
          // After the browser has done its own copying.
          oncopy: () => setTimeout(() => { markCopied(plan); state.manualCopy = null; refresh(); }),
        }, text) : null,
      ] : null));
}

/* ---------- broken bikes ---------- */

function renderRepairs() {
  const now = Date.parse(state.data.updated);
  const list = [...state.data.repairs].sort((a, b) => Date.parse(a.since ?? state.data.updated) - Date.parse(b.since ?? state.data.updated));
  $('repairs').replaceChildren(...(list.length ? list.map((r) => {
    const st = station(r.station);
    const plan = state.plans.find((p) => p.repairs.includes(r.bike));
    const van = plan && state.data.vans.find((v) => v.id === plan.van);
    return h('li', {},
      h('div', {},
        h('h3', {}, `${r.bike}, ${r.issue}`),
        h('p', {}, st?.name ?? r.station),
        h('p', { class: 'sub' }, r.since ? `Since ${clock(r.since)}, ${duration(now - Date.parse(r.since))}` : 'No report time given'),
        van ? h('p', { class: 'sub' }, `Pickup planned with ${van.driver}`) : ''),
      !van && st ? h('button', {
        type: 'button', class: 'btn', 'data-key': `pickup-${r.bike}`, 'aria-label': `Plan pickup of ${r.bike} at ${st.name}`,
        onclick: () => { $('search').value = state.query = ''; state.calmHidden = false; openPlan(st.id, !outlook(st).kind); },
      }, 'Plan pickup') : '');
  }) : [h('li', { class: 'none' }, 'No broken bikes reported.')]));
}

/* ---------- when the feed cannot be read ---------- */

function renderProblem() {
  const local = location.protocol === 'file:';
  $('headline').textContent = 'No fleet data yet';
  $('totals').textContent = '';
  $('layout').hidden = true;
  $('problem').hidden = false;
  $('problem').replaceChildren(
    h('h2', {}, local ? 'Browsers block data files on pages opened by double-click' : state.loadError),
    local
      ? h('p', {}, 'Run ', h('code', {}, 'python3 -m http.server 8000'), ' in this folder and open ', h('code', {}, 'http://localhost:8000'), '.')
      : h('p', {}, `The page tries again every ${CONFIG.pollSeconds} seconds.`),
    h('label', {}, 'Or open a fleet file by hand. It will not update itself.',
      h('input', {
        type: 'file', accept: '.json,application/json',
        onchange: async (event) => {
          const file = event.target.files[0];
          if (!file) return;
          try { receive(parseFleet(await file.text())); } catch (error) {
            $('problem').querySelector('.field-error')?.remove();
            $('problem').append(h('p', { class: 'field-error', role: 'alert' }, error.message));
          }
        },
      })));
}

/* ---------- start ---------- */

function themeButton() {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  $('theme').textContent = dark ? 'Light view' : 'Dark view';
  return dark;
}

$('theme').addEventListener('click', () => {
  const next = themeButton() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('dispatch.theme', next); } catch { /* private window */ }
  themeButton();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeButton);
$('reload').addEventListener('click', load);
$('search').addEventListener('input', (event) => {
  state.query = event.target.value;
  state.open = null;
  if (state.data) state.waiting ? receive(state.waiting) : render();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.open) closePlan();
  if (event.key === '/' && !event.target.closest('input, textarea')) { event.preventDefault(); $('search').focus(); }
});
// The same plans in every tab of this browser.
addEventListener('storage', (event) => {
  if (event.key !== 'dispatch.plans' || !state.data) return;
  state.plans = store.get('plans', []);
  refresh();
});

themeButton();
load();
// Keeps polling in a background tab, so the count in the tab title stays right.
setInterval(load, CONFIG.pollSeconds * 1000);
let oldPlans = state.plans.filter(isOld).length;
setInterval(() => {
  renderFeed();
  const count = state.plans.filter(isOld).length;
  if (state.data && !state.open && count !== oldPlans) { oldPlans = count; render(); }
}, 30000);
