// Two car cards for Home Assistant, for cars with OVMS. MIT licence.
//   custom:ovms-car-status-card  what matters now. mode: home (default) or out
//   custom:ovms-car-trips-card   trips and charts, from the PyOVMS sensors in ../trips
// Plain JavaScript, no build step.

// With `prefix: my_car`, these are read from the OVMS integration as sensor.my_car_battery_level and so on.
const OVMS = {
  battery: ['sensor', 'battery_level'],
  range: ['sensor', 'estimated_range'],
  speed: ['sensor', 'vehicle_speed'],
  location: ['device_tracker', 'location'],
  car_on: ['binary_sensor', 'vehicle_on'],
  preheat: ['switch', 'climate_control'],
  volts: ['sensor', '12v_battery_voltage'],
  volts_alert: ['binary_sensor', '12v_battery_voltage_alert'],
  tyre_alert: ['binary_sensor', 'tire_alerts'],
  door: ['binary_sensor', 'front_right_door'],
  trip_distance: ['sensor', 'trip_odometer'],
  trip_time: ['sensor', 'drive_time'],
  trip_used: ['sensor', 'battery_energy_used_trip'],
  trip_recovered: ['sensor', 'battery_energy_recovered_trip'],
};
// These come from trips/pyovms_trips.yaml.
const PYOVMS = {
  home: 'zone.home',
  charge: 'sensor.car_last_charge',
  charge_start: 'sensor.car_last_charge_start',
  trips: 'sensor.car_last_trip',
  totals: 'sensor.car_trips_recorded',
  energy_log: 'sensor.car_trip_energy_log',
};
const DEFAULTS = {
  mode: 'home',
  units: 'mi', // or 'km'
  price: 9.9, // what you pay to charge, per kWh, in hundredths of your currency
  currency: '£',
  price_unit: 'p', // hundredths, such as 'p' or ' ct'
  preheat: false, // true adds a button that switches the car's climate control
  kwh_per_percent: 0.17, // fitted on real trips in a smart EQ
  road_factor: 1.4, // road distance for each straight-line mile
  max_mi_per_kwh: 7, // above this, battery use was not fully recorded
  low_volts: 12.0,
  fair_volts: 12.4,
  show: 3, // trips listed before "Show all"
};
const MI = 0.621371; // miles in a kilometre. Everything is worked out in miles, then shown in your units
const GONE = ['unknown', 'unavailable', ''];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const mins = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (m < 1) return 'just now';
  return m < 60 ? `${m} min ago` : m < 2880 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`;
}
function milesBetween(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.latitude - a.latitude) * r) / 2) ** 2
    + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin(((b.longitude - a.longitude) * r) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.sqrt(h));
}

const STYLE = `
  ha-card{display:block;padding:16px;color:var(--primary-text-color);container-type:inline-size;font-variant-numeric:tabular-nums;overflow:hidden}
  h2{margin:0;font-family:var(--ha-font-family-heading,inherit);font-size:17px;font-weight:600;line-height:1.3}
  button{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer;min-width:0}
  button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
  small,.soft{font-size:13px;line-height:1.4;color:var(--secondary-text-color);font-weight:400}
  small{display:block}
  .tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
  .tiles.three{grid-template-columns:repeat(3,minmax(0,1fr))}
  .tile{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 12px;border-radius:10px;background:color-mix(in srgb,var(--divider-color) 42%,transparent)}
  .tile b{display:block;font-size:15px;line-height:1.3;font-weight:600}
  ha-icon{flex:none;color:var(--c,var(--secondary-text-color));--mdc-icon-size:22px}
  .ok{--c:var(--success-color)}.warn{--c:var(--warning-color)}.bad{--c:var(--error-color)}.run{--c:var(--accent-color)}
  .alert{display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:10px;font-size:15px;
    background:color-mix(in srgb,var(--c) 16%,transparent)}
  .top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:14px}
  .big{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .big b{display:block;font-family:var(--ha-font-family-heading,inherit);font-size:clamp(32px,11cqw,46px);font-weight:600;line-height:1.05}
  .big b i{font-size:.5em;font-style:normal;font-weight:500;margin-left:.2em}
  .bar{height:8px;border-radius:4px;margin:14px 0 6px;background:var(--divider-color);overflow:hidden}
  .bar div{height:100%;border-radius:4px;background:var(--c)}
  .facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:14px 0;padding:14px 0;border-block:1px solid var(--divider-color)}
  .facts b{display:block;font-size:18px;line-height:1.3;font-weight:600;white-space:nowrap}
  .out .tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
  .seg{display:flex;padding:3px;border-radius:10px;background:color-mix(in srgb,var(--divider-color) 42%,transparent)}
  .seg button{padding:0 14px;min-height:38px;border-radius:8px;font-size:14px;color:var(--secondary-text-color)}
  .seg [aria-pressed=true]{background:var(--divider-color);color:var(--primary-text-color)}
  .chart{display:flex;gap:4px;height:132px;margin-top:4px}
  .chart button{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;font-size:12px;color:var(--secondary-text-color)}
  .chart span{width:100%;max-width:44px;min-height:3px;border-radius:5px 5px 2px 2px;background:var(--primary-color);opacity:.38}
  .chart [aria-pressed=true]{color:var(--primary-text-color);font-weight:600}
  .chart [aria-pressed=true] span{opacity:1}
  .chart button:hover span{opacity:.7}.chart [aria-pressed=true]:hover span{opacity:1}
  .cols{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
  .trip{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;width:100%;padding:11px 0;border-top:1px solid var(--divider-color)}
  .trip b{font-size:15px;font-weight:600;line-height:1.4}
  .trip .r{text-align:right}
  .more{grid-column:1/-1;display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--divider-color) 42%,transparent)}
  .trip[aria-expanded=true] .more{display:grid}
  .more b{display:block;font-size:14px}
  .all{width:100%;min-height:44px;border-top:1px solid var(--divider-color);text-align:center;font-size:14px;color:var(--primary-color)}
  @container (max-width:520px){.tiles,.tiles.three{grid-template-columns:repeat(2,minmax(0,1fr))}.facts{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 8px}.tiles.three .tile:last-child,.out .tile:only-child{grid-column:1/-1}}
  @container (min-width:820px){.cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:36px}.cols .chart{height:200px}
    .outcols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 36px;align-items:start}.outcols .facts{margin-top:0;border-top:0;padding-top:0}}
`;

class Base extends HTMLElement {
  setConfig(config) {
    const { prefix } = config;
    const ovms = prefix ? Object.entries(OVMS).map(([key, [domain, name]]) => [key, `${domain}.${prefix}_${name}`]) : [];
    this._c = { ...DEFAULTS, ...config, entities: { ...PYOVMS, ...Object.fromEntries(ovms), ...config.entities } };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' }).innerHTML = `<style>${STYLE}</style><ha-card></ha-card>`;
      this._card = this.shadowRoot.querySelector('ha-card');
      this._card.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b) this._press(b.dataset);
      });
    }
    this._last = undefined;
    this._update();
  }

  set hass(hass) { this._h = hass; this._update(); }

  // The "min ago" text needs a refresh even when nothing changes.
  connectedCallback() { this._timer = setInterval(() => this._update(), 30000); }

  disconnectedCallback() { clearInterval(this._timer); }

  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 6 }; }

  getCardSize() { return 4; }

  _s(key) {
    const s = this._h.states[this._c.entities[key]];
    return s && !GONE.includes(s.state) ? s : undefined;
  }

  _n(key) { const n = parseFloat(this._s(key)?.state); return Number.isFinite(n) ? n : undefined; }

  _on(key) { return this._s(key)?.state === 'on'; }

  _mi(key) {
    const n = this._n(key);
    return n === undefined ? undefined : /^mi|^mph/.test(this._s(key).attributes.unit_of_measurement ?? '') ? n : n * MI;
  }

  // ---- how things are shown ----
  get _km() { return this._c.units === 'km'; }

  get _unit() { return this._km ? 'km' : 'mi'; }

  // The cards' own words are English, so the dates stay English too.
  get _lang() { return /^en/.test(this._h.locale?.language ?? '') ? this._h.locale.language : 'en-GB'; }

  _far(mi) { return this._km ? mi / MI : mi; }

  _speed(mph) { return `${Math.round(this._far(mph))} ${this._km ? 'km/h' : 'mph'}`; }

  // Miles per kWh, or kWh per 100 km.
  _eff(mi, kwh) { return this._km ? ((kwh * 100) / (mi / MI)).toFixed(1) : (mi / kwh).toFixed(1); }

  get _effUnit() { return this._km ? 'kWh per 100 km' : 'mi per kWh'; }

  _money(p) { return p < 99.5 ? `${Math.round(p)}${esc(this._c.price_unit)}` : `${esc(this._c.currency)}${(p / 100).toFixed(2)}`; }

  get _price() { return esc(`${this._c.price}${this._c.price_unit}`); }

  _date(d, options) { return d.toLocaleDateString(this._lang, options); }

  _clock(d) {
    const hour12 = { 12: true, 24: false }[this._h.locale?.time_format]; // otherwise the language decides
    return d.toLocaleTimeString(this._lang, { hour: '2-digit', minute: '2-digit', hour12 });
  }

  _day(d) {
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return this._date(d, { weekday: 'short', day: 'numeric', month: 'short' });
  }

  _info(key) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { bubbles: true, composed: true, detail: { entityId: this._c.entities[key] } }));
  }

  // Redraws only when the result differs, and keeps keyboard focus.
  _update() {
    if (!this._h || !this._card) return;
    const html = this._html();
    if (html === this._last) return;
    this._last = html;
    const id = this.shadowRoot.activeElement?.dataset.id;
    this._card.innerHTML = html;
    if (id) this._card.querySelector(`[data-id="${globalThis.CSS.escape(id)}"]`)?.focus();
  }
}

class CarStatusCard extends Base {
  _press({ info, act }) {
    if (info) this._info(info);
    if (act !== 'preheat' || !this._c.preheat) return;
    // Two taps, so a stray touch can't start it.
    if (!this._sure) {
      this._sure = setTimeout(() => { this._sure = undefined; this._update(); }, 5000);
    } else {
      clearTimeout(this._sure);
      this._sure = undefined;
      this._h.callService('switch', this._on('preheat') ? 'turn_off' : 'turn_on', { entity_id: this._c.entities.preheat });
    }
    this._update();
  }

  _tile(id, icon, tone, title, note, does = 'info') {
    return `<button class="tile ${tone}" data-id="${id}" data-${does}="${id}"><ha-icon icon="${icon}"></ha-icon><span><b>${title}</b><small>${note}</small></span></button>`;
  }

  // The only thing here that sends anything to the car.
  _preheat() {
    if (!this._c.preheat) return '';
    const on = this._on('preheat');
    const known = this._s('preheat');
    const title = this._sure ? `Tap again to ${on ? 'stop' : 'start'}` : 'Pre-heat';
    return this._tile('preheat', 'mdi:car-defrost-front', on || this._sure ? 'run' : '', title, !known ? 'Not available' : on ? 'Running' : 'Off', known ? 'act' : 'info');
  }

  _twelve() {
    const v = this._n('volts');
    if (v === undefined) return this._tile('volts', 'mdi:car-battery', '', '12V', 'No reading');
    const { low_volts: low, fair_volts: fair } = this._c;
    const [tone, word] = this._on('volts_alert') || v < low ? ['bad', 'Low'] : v < fair ? ['warn', 'A bit low'] : v > 13.2 ? ['ok', 'Charging'] : ['ok', 'Good'];
    return this._tile('volts', 'mdi:car-battery', tone, `12V ${word.toLowerCase()}`, `${v.toFixed(1)} V`);
  }

  _alerts(parked) {
    const out = [];
    if (this._on('tyre_alert')) out.push(['bad', 'mdi:car-tire-alert', 'Check the tyre pressures']);
    if (this._on('volts_alert')) out.push(['bad', 'mdi:car-battery', '12V battery is low']);
    if (parked && this._on('door')) out.push(['warn', 'mdi:car-door', 'Front right door is open']);
    return out.map(([tone, icon, text]) => `<div class="alert ${tone}"><ha-icon icon="${icon}"></ha-icon>${text}</div>`).join('');
  }

  _html() {
    return this._c.mode === 'out' ? this._outHtml() : this._homeHtml();
  }

  _homeHtml() {
    const { price, kwh_per_percent: per } = this._c;
    const soc = this._n('battery');
    const kwh = this._n('charge');
    const start = this._s('charge_start');
    const left = soc === undefined ? undefined : Math.max(0, 100 - soc);
    return `${this._alerts(true)}<div class="tiles${this._c.preheat ? '' : ' three'}">${this._preheat()}
      ${this._tile('battery', 'mdi:battery-charging-high', '', left === undefined ? 'Fill to 100%' : left < 1 ? 'Battery full' : `Fill up ≈${this._money(left * per * price)}`,
    left === undefined ? 'No reading' : left < 1 ? 'Nothing to add' : `${Math.round(left)}% at ${this._price}`)}
      ${this._tile('charge', 'mdi:ev-station', '', kwh === undefined ? 'Last charge' : `Charged ≈${this._money(kwh * price)}`,
    kwh === undefined ? 'None recorded' : `${kwh.toFixed(1)} kWh${start ? ` · ${this._date(new Date(start.state), { weekday: 'short' })}` : ''}`)}
      ${this._twelve()}</div>`;
  }

  _outHtml() {
    const { price, road_factor: road } = this._c;
    const mph = this._mi('speed') ?? 0;
    const moving = mph > 1.5;
    const soc = this._n('battery');
    const range = this._mi('range');
    const place = this._s('location');
    const zone = this._h.states[this._c.entities.home];
    const away = place?.state === 'home' ? 0
      : place?.attributes.latitude !== undefined && zone ? milesBetween(place.attributes, zone.attributes) : undefined;
    const spare = range !== undefined && away !== undefined ? range - away * road : undefined;
    const tone = spare === undefined ? '' : spare < 0 ? 'bad' : spare < 10 ? 'warn' : 'ok';
    const note = spare === undefined ? 'Distance home isn’t known' : spare < 0 ? 'May not reach home without a charge'
      : `Enough to get home, with about ${Math.round(this._far(spare))} ${this._unit} to spare`;
    const state = moving ? `Driving · ${this._speed(mph)}` : this._on('car_on') ? 'Stopped, switched on' : 'Parked';
    const seen = this._h.states[this._c.entities.speed];
    const dist = this._mi('trip_distance');
    const used = this._n('trip_used');
    const net = used === undefined ? undefined : used - (this._n('trip_recovered') ?? 0);
    const time = this._s('trip_time')?.state;
    const fact = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
    return `<div class="out">${this._alerts(!moving)}
      <div class="top"><h2>${state}</h2><span class="soft">${seen ? `Updated ${ago(seen.last_reported ?? seen.last_updated)}` : ''}</span></div>
      <div class="outcols"><div class="${tone}"><div class="big">
        <button data-id="range" data-info="range"><b>${range === undefined ? '–' : `${Math.round(this._far(range))}<i>${this._unit}</i>`}</b><small>Range left</small></button>
        <button data-id="location" data-info="location"><b>${away === undefined ? '–' : away < 0.1 ? 'Home' : `${this._far(away).toFixed(away < 10 ? 1 : 0)}<i>${this._unit}</i>`}</b><small>From home, straight line</small></button></div>
        <div class="bar"><div style="width:${Math.min(100, Math.max(0, soc ?? 0))}%"></div></div>
        <span class="soft">${soc === undefined ? '' : `${Math.round(soc)}% · `}${note}</span></div>
      <div><div class="facts">
        ${fact(dist ? `${this._far(dist).toFixed(1)} ${this._unit}` : '–', 'This drive')}
        ${fact(time && time !== '0.0s' ? esc(time.replace(/\s\d+(\.\d+)?s$/, '').replace(/h\b/, ' h').replace(/m$/, ' min')) : '–', 'Driving time')}
        ${fact(net > 0 ? this._money(net * price) : '–', net > 0 ? `${net.toFixed(2)} kWh at ${this._price}` : 'Cost')}
        ${fact(dist > 0.3 && net > 0.05 ? this._eff(dist, net) : '–', this._effUnit)}</div>
      <div class="tiles">${this._preheat()}${this._twelve()}</div></div></div></div>`;
  }
}

class CarTripsCard extends Base {
  _press({ span, bar, trip, all }) {
    if (span) { this._span = span; this._pick = undefined; }
    if (bar) this._pick = bar;
    if (trip) this._open = this._open === trip ? undefined : trip;
    if (all) this._all = !this._all;
    this._update();
  }

  // Cost and efficiency come from the battery % used. Too good to be true means some of it wasn't recorded.
  _period(p) {
    const mi = (p.total_distance_km ?? 0) * MI;
    const kwh = (p.total_soc_used ?? 0) * this._c.kwh_per_percent;
    const good = kwh > 0 && mi / kwh <= this._c.max_mi_per_kwh;
    return { mi, trips: Number(p.trip_count) || 0, cost: good ? kwh * this._c.price : undefined, eff: good && mi > 0 ? this._eff(mi, kwh) : undefined };
  }

  _chart() {
    const weeks = this._span === 'weekly';
    const list = (this._s('totals')?.attributes[weeks ? 'weekly' : 'monthly'] ?? []).slice(0, weeks ? 8 : 12).reverse();
    const seg = `<div class="seg">${[['weekly', 'Weeks'], ['monthly', 'Months']].map(([k, t]) => `<button data-id="${k}" data-span="${k}" aria-pressed="${(k === 'weekly') === weeks}">${t}</button>`).join('')}</div>`;
    if (!list.length) return `<div class="top"><h2>Trips</h2>${seg}</div><span class="soft">No totals from PyOVMS yet.</span>`;
    const at = Math.max(0, this._pick ? list.findIndex((p) => p.period === this._pick) : list.length - 1);
    const now = this._period(list[at]);
    const from = new Date(`${list[at].period.slice(0, 10)}T12:00`);
    const last = at === list.length - 1;
    const title = weeks ? (last ? 'This week' : `Week of ${this._date(from, { day: 'numeric', month: 'short' })}`)
      : last ? 'This month' : this._date(from, { month: 'long', year: 'numeric' });
    const top = Math.max(...list.map((p) => p.total_distance_km ?? 0), 1);
    const fact = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
    return `<div class="top" style="align-items:center"><h2>${title}</h2>${seg}</div>
      <div class="facts" style="margin-top:0;border:0;padding:0">
        ${fact(`${Math.round(this._far(now.mi))} ${this._unit}`, 'Driven')}${fact(now.trips, now.trips === 1 ? 'Trip' : 'Trips')}
        ${fact(now.cost === undefined ? '–' : `≈${this._money(now.cost)}`, now.cost === undefined ? 'Not fully recorded' : `Cost at ${this._price}`)}
        ${fact(now.eff === undefined ? '–' : `≈${now.eff}`, this._effUnit)}</div>
      <div class="chart">${list.map((p, i) => {
    const d = new Date(`${p.period.slice(0, 10)}T12:00`);
    const far = `${Math.round(this._far((p.total_distance_km ?? 0) * MI))} ${this._unit}`;
    const label = weeks ? ((list.length - 1 - i) % 2 ? '&nbsp;' : `${d.getDate()}/${d.getMonth() + 1}`) : this._date(d, { month: 'narrow' });
    const full = this._date(d, weeks ? { day: 'numeric', month: 'long' } : { month: 'long', year: 'numeric' });
    return `<button data-id="b${esc(p.period)}" data-bar="${esc(p.period)}" aria-pressed="${i === at}" aria-label="${full}, ${far}" title="${full}: ${far}">
        <span style="height:${((p.total_distance_km ?? 0) / top) * 100}%"></span>${label}</button>`;
  }).join('')}</div>`;
  }

  _trip(t, log) {
    const start = new Date(t.start_time);
    const mi = t.distance_miles ?? undefined;
    // The car's own kWh is best. If it gives an impossible mi/kWh, use the battery % instead.
    let x = log[t.start_time.slice(0, 16)];
    if (x && !(x[0] > x[1] && (mi ?? 0) / (x[0] - x[1]) <= this._c.max_mi_per_kwh)) x = undefined;
    const kwh = x ? x[0] - x[1] : t.soc_used ? t.soc_used * this._c.kwh_per_percent : undefined;
    const about = x ? '' : '≈';
    const open = this._open === t.start_time;
    const fact = (v, l) => `<span><b>${v}</b><small>${l}</small></span>`;
    return `<button class="trip" data-id="t${esc(t.start_time)}" data-trip="${esc(t.start_time)}" aria-expanded="${open}">
      <b>${this._day(start)}, ${this._clock(start)}</b><b class="r">${kwh === undefined ? '–' : about + this._money(kwh * this._c.price)}</b>
      <span class="soft">${mi === undefined ? '–' : `${this._far(mi).toFixed(1)} ${this._unit}`}${t.duration_seconds ? ` · ${mins(t.duration_seconds)}` : ''}</span>
      <span class="soft r">${kwh > 0 && mi ? `${about}${this._eff(mi, kwh)} ${this._km ? 'kWh/100 km' : 'mi/kWh'}` : ''}</span>
      ${open ? `<span class="more">${fact(t.average_speed_mph ? this._speed(t.average_speed_mph) : '–', 'Average')}
        ${fact(kwh === undefined ? '–' : `${about}${kwh.toFixed(2)} kWh`, x ? `${x[1].toFixed(2)} recovered` : 'Used')}
        ${fact(t.soc_used != null ? `${Math.round(t.soc_used)}%` : '–', t.start_soc != null && t.end_soc != null ? `${Math.round(t.start_soc)}% to ${Math.round(t.end_soc)}%` : 'Battery')}</span>` : ''}</button>`;
  }

  _html() {
    const trips = this._s('trips')?.attributes.trips ?? [];
    const log = this._h.states[this._c.entities.energy_log]?.attributes.log ?? {};
    const some = this._all ? trips : trips.slice(0, this._c.show);
    return `<div class="cols"><div>${this._chart()}</div><div>
      <h2 style="margin-bottom:10px">Latest trips</h2>
      ${some.map((t) => this._trip(t, log)).join('') || '<span class="soft">No trips from PyOVMS yet.</span>'}
      ${trips.length > this._c.show ? `<button class="all" data-id="all" data-all="1">${this._all ? 'Show fewer' : `Show last ${trips.length}`}</button>` : ''}</div></div>`;
  }
}

if (!customElements.get('ovms-car-status-card')) {
  customElements.define('ovms-car-status-card', CarStatusCard);
  customElements.define('ovms-car-trips-card', CarTripsCard);
  (window.customCards ||= []).push(
    { type: 'ovms-car-status-card', name: 'OVMS car status', description: 'What matters now, at home or out' },
    { type: 'ovms-car-trips-card', name: 'OVMS car trips', description: 'Trips and charts from PyOVMS' },
  );
}
