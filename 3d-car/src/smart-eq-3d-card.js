// 3D smart EQ card for Home Assistant. MIT licence, except the 3D model.
// three.js and the meshoptimizer decoder are MIT licensed. See CREDITS.md.
// Build: npm install && npm run build
// 3D model: "Smart EQ Fortwo" (https://skfb.ly/pQGrv) by Nieve5677, CC BY 4.0
// (http://creativecommons.org/licenses/by/4.0/). Recoloured, simplified and cleaned up.
import {
  ACESFilmicToneMapping, Box3, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene,
  Sprite, SpriteMaterial, TubeGeometry, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import carGlb from './smart-car.glb';
// With `prefix: my_car`, these are read from the OVMS integration as sensor.my_car_battery_level and so on.
const OVMS = {
  battery: ['sensor', 'battery_level'],
  range: ['sensor', 'estimated_range'],
  car_charging: ['binary_sensor', 'charging_status'],
  car_power: ['sensor', 'charge_power'],
  front_right_door: ['binary_sensor', 'front_right_door'],
  headlights: ['binary_sensor', 'headlights'],
  tyre_front_left: ['sensor', 'tire_pressure_front_left'],
  tyre_front_right: ['sensor', 'tire_pressure_front_right'],
  tyre_rear_left: ['sensor', 'tire_pressure_rear_left'],
  tyre_rear_right: ['sensor', 'tire_pressure_rear_right'],
  tyre_alert: ['binary_sensor', 'tire_alerts'],
  location: ['device_tracker', 'location'],
  speed: ['sensor', 'vehicle_speed'],
  driving: ['binary_sensor', 'vehicle_on'],
};
const DEFAULTS = {
  speed_unit: 'mph', // or 'km/h'
  range_unit: undefined, // 'mi' or 'km'. Left out, the range shows as the car reports it
  tyre_unit: 'psi', // or 'bar'
  rate_unit: 'p', // hundredths of your currency, such as 'p' or 'ct'
  cheap_below: 0.15, // rates under this are shown in green
};
const START_EL = 0.2;
const START_AZ = -0.62;
const SIDE_AZ = -1.05; // turned further, so the charge port or open door is in view
const KPA = { kPa: 1, bar: 100, psi: 6.89476, hPa: 0.1, Pa: 0.001 };
// Positions in the model, in metres: +z is the front, +x is the car's left, y = 0 is the ground.
const PORT = new Vector3(-0.765, 0.81, -0.86);
const POST = new Vector3(-1.45, 0, -1.2);
const TYRES = {
  tyre_front_left: new Vector3(0.93, 0.08, 0.891),
  tyre_front_right: new Vector3(-0.93, 0.08, 0.891),
  tyre_rear_left: new Vector3(0.93, 0.08, -0.937),
  tyre_rear_right: new Vector3(-0.93, 0.08, -0.937),
};
const HINGE = new Vector3(-0.735, 0, 0.545); // front edge of the right door
const DOOR_OPEN = 1.0; // radians
const LAMPS = [[-0.57, 0.75, 1.27], [0.57, 0.75, 1.27]];
const FOV = 26;

const CSS = `
  ha-card{overflow:hidden;color:var(--primary-text-color)}
  .stage{position:relative;height:clamp(210px,56cqw,400px)}
  .wrap{container-type:inline-size}
  canvas,.fallback{position:absolute;inset:0;width:100%;height:100%}
  canvas{touch-action:pan-y;cursor:grab;outline-offset:-3px}
  .fallback{object-fit:contain}
  div.fallback{display:grid;place-items:center;color:var(--secondary-text-color)}
  .tyre{position:absolute;left:0;top:0;min-height:0;padding:3px 8px;border-radius:11px;font-size:13px;font-weight:600;
    white-space:nowrap;color:#fff;background:rgba(20,24,30,.78);visibility:hidden}
  .tyre.alert{background:#c5221f}
  .head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:40px;padding:8px 10px 0 16px}
  .status{font-size:15px;font-weight:500;pointer-events:none}
  .charging .status{color:var(--success-color,#34a853)}
  .info{padding:4px 16px 12px}
  .bar{height:8px;border-radius:4px;background:var(--divider-color,rgba(127,127,127,.3));overflow:hidden}
  .fill{height:100%;border-radius:4px;background:var(--success-color,#34a853);transition:width .6s}
  .fill.low{background:var(--error-color,#db4437)}
  .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
  button{font:inherit;color:inherit;background:none;border:0;padding:4px 0;text-align:left;cursor:pointer;min-height:44px}
  .v{display:block;font-size:clamp(20px,6.4cqw,28px);font-weight:600;line-height:1.15;white-space:nowrap}
  .l{display:block;font-size:13px;color:var(--secondary-text-color)}
  .cheap .v{color:var(--success-color,#34a853)}
  .credit{margin-top:8px;font-size:11px;color:var(--secondary-text-color)}
  .credit a{color:inherit}
  @media (prefers-reduced-motion:reduce){.fill{transition:none}}
`;

class SmartEq3dCard extends HTMLElement {
  static getStubConfig() { return {}; }

  setConfig(config) {
    const { prefix } = config;
    const ovms = prefix ? Object.entries(OVMS).map(([key, [domain, name]]) => [key, `${domain}.${prefix}_${name}`]) : [];
    this._config = { ...DEFAULTS, ...Object.fromEntries(ovms), ...config };
    if (!this.shadowRoot) this._build();
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() { return 7; }
  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 6 }; }

  connectedCallback() {
    if (this.shadowRoot) this._start3d();
  }

  disconnectedCallback() { this._stop3d(); }

  _build() {
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${CSS}</style>
      <ha-card><div class="wrap">
        <div class="head"><div class="status"></div></div>
        <div class="stage"><div class="view"></div>
          ${Object.keys(TYRES).map((k) => `<button class="tyre" data-key="${k}" aria-label="${k.replaceAll('_', ' ')}"></button>`).join('')}</div>
        <div class="info">
          <div class="bar"><div class="fill"></div></div>
          <div class="stats">
            <button data-key="battery"><span class="v"></span><span class="l">Battery</span></button>
            <button data-key="range"><span class="v"></span><span class="l">Range</span></button>
            <button data-key="rate"><span class="v"></span><span class="l">per kWh<span class="now"> now</span></span></button>
          </div>
          <div class="credit">3D model: <a href="https://skfb.ly/pQGrv" target="_blank" rel="noopener">Smart EQ Fortwo</a>
            by Nieve5677, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, modified</div>
        </div>
      </div></ha-card>`;
    this._wrap = this.shadowRoot.querySelector('.wrap');
    this._view = this.shadowRoot.querySelector('.view');
    for (const b of this.shadowRoot.querySelectorAll('button[data-key]')) {
      b.addEventListener('click', () => this.dispatchEvent(new CustomEvent('hass-more-info', {
        bubbles: true, composed: true, detail: { entityId: this._config[b.dataset.key] },
      })));
    }
    if (this.isConnected) this._start3d();
  }

  // ---- numbers ----
  _state(key) {
    const s = this._hass?.states[this._config[key]];
    return s && !['unknown', 'unavailable', ''].includes(s.state) ? s : undefined;
  }

  _num(key) {
    const n = parseFloat(this._state(key)?.state);
    return Number.isFinite(n) ? n : undefined;
  }

  _kw(key) {
    const n = this._num(key);
    if (n === undefined) return undefined;
    return this._state(key).attributes.unit_of_measurement === 'W' ? n / 1000 : n;
  }

  _update() {
    if (!this._hass || !this._wrap) return;
    const soc = this._num('battery');
    const range = this._num('range');
    const rate = this._num('rate');
    const charger = this._state('charger_status')?.state;
    const homePower = this._kw('charger_power');
    const carCharging = this._state('car_charging')?.state === 'on';
    const pluggedHome = charger !== undefined && charger !== 'unplugged';
    const home = charger === 'charging' || (pluggedHome && carCharging);
    // The car's own flag can lag, so away from home it only counts with real power behind it.
    const away = charger === 'unplugged' && carCharging && (this._kw('car_power') ?? 0) > 0.1;
    const charging = home || away || (charger === undefined && carCharging);

    // Out only when the tracker says so. A missing reading, or a charger with a car on it, counts as home.
    const place = this._state('location')?.state;
    const out = place !== undefined && place !== 'home' && !pluggedHome;

    let text = 'Not plugged in';
    if (away) text = `Charging away from home · ${this._kw('car_power').toFixed(1)} kW`;
    else if (charging) {
      text = 'Charging';
      if (home && homePower !== undefined) {
        text += ` · ${homePower.toFixed(1)} kW`;
        if (rate !== undefined) text += ` · ${(homePower * rate * 100).toFixed(0)}${this._config.rate_unit}/h`;
      }
    } else if (out) text = this._whereabouts(place);
    else if (charger === 'finished') text = 'Plugged in · finished';
    else if (charger === 'paused') text = 'Plugged in · paused';
    else if (charger === 'pending_approval') text = 'Plugged in · needs approval';
    else if (pluggedHome) text = 'Plugged in · waiting';
    else if (charger === undefined && this._config.charger_status) text = 'Charger offline';
    else if (charger === undefined) text = 'Not charging';

    const $ = (q) => this.shadowRoot.querySelector(q);
    this._wrap.classList.toggle('charging', charging);
    const lights = this._state('headlights')?.state === 'on';
    const door = this._state('front_right_door')?.state === 'on';
    const plugged = pluggedHome || away || (charger === undefined && carCharging);
    if (charging !== this._charging || lights !== this._lights || plugged !== this._plugged || door !== this._door || away !== this._away
      || out !== this._out) {
      const moved = plugged !== this._plugged || door !== this._door || out !== this._out;
      Object.assign(this, { _away: away, _charging: charging, _lights: lights, _plugged: plugged, _door: door, _out: out });
      this._applyLook(moved);
    }
    this._updateTyres();
    $('.status').textContent = door ? `${text} · door open` : text;
    $('.fill').style.width = `${Math.min(100, Math.max(0, soc ?? 0))}%`;
    $('.fill').classList.toggle('low', soc !== undefined && soc < 20);
    $('[data-key=battery] .v').textContent = soc === undefined ? '–' : `${Math.round(soc)}%`;
    const from = this._state('range')?.attributes.unit_of_measurement ?? '';
    const unit = ['km', 'mi'].includes(from) ? this._config.range_unit ?? from : from;
    const shown = unit === from ? range : unit === 'mi' ? range / 1.609 : range * 1.609;
    $('[data-key=range] .v').textContent = range === undefined ? '–' : `${Math.round(shown)} ${unit}`;
    $('[data-key=rate] .v').textContent = rate === undefined ? '–' : `${(rate * 100).toFixed(1)}${this._config.rate_unit}`;
    $('[data-key=rate]').classList.toggle('cheap', rate !== undefined && rate < this._config.cheap_below);
  }

  _whereabouts(place) {
    const speed = this._num('speed') ?? 0;
    if (speed > 2) {
      const kmh = this._state('speed').attributes.unit_of_measurement === 'mph' ? speed * 1.609 : speed;
      const { speed_unit: unit } = this._config;
      return `Out · driving at ${Math.round(unit === 'mph' ? kmh / 1.609 : kmh)} ${unit}`;
    }
    if (this._state('driving')?.state === 'on') return 'Out · stopped, switched on';
    return place === 'not_home' ? 'Out · parked' : `Out · parked at ${place}`;
  }

  _updateTyres() {
    const alert = this._state('tyre_alert')?.state === 'on';
    const unit = this._config.tyre_unit;
    for (const k of Object.keys(TYRES)) {
      const el = this.shadowRoot.querySelector(`.tyre[data-key=${k}]`);
      const n = this._num(k);
      const from = KPA[this._state(k)?.attributes.unit_of_measurement];
      const value = n === undefined || !from ? undefined : (n * from) / KPA[unit];
      el.textContent = value === undefined ? '' : `${value.toFixed(unit === 'bar' ? 1 : 0)} ${unit}`;
      el.classList.toggle('alert', alert);
    }
  }

  _applyLook(moved) {
    const gl = this._gl;
    if (!gl?.size) return;
    gl.canvas.setAttribute('aria-label', '3D smart car. Drag or use the left and right arrow keys to spin it.');
    gl.lead.visible = this._plugged;
    gl.flow.visible = this._charging;
    const swing = this._door ? DOOR_OPEN : 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) gl.door.rotation.y = swing;
    gl.swing = swing;
    this._routeLead(gl);
    for (const h of gl.halos) h.visible = this._lights;
    if (gl.lamp) { gl.lamp.emissive.set('#fff6e0'); gl.lamp.emissiveIntensity = this._lights ? 3 : 0; }
    if (gl.red) { gl.red.emissive.set('#ff0000'); gl.red.emissiveIntensity = this._lights ? 0.8 : 0; }
    if (moved) {
      this._resize(gl);
      if (!gl.touched) this._turnTo(gl, this._homeAz());
    }
    this._draw();
  }

  _homeAz() { return this._plugged || this._door ? SIDE_AZ : START_AZ; }

  _turnTo(gl, az) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) gl.az = az;
    else gl.intro = az;
  }

  // ---- 3D: draws only when something moves ----
  async _start3d() {
    if (this._gl || this._failed) return;
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    let renderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (e) {
      this._showFallback(e);
      return;
    }
    const gl = { renderer, canvas, az: this._homeAz(), el: START_EL, v: 0, radius: 1, zoom: 1, visible: true, target: new Vector3() };
    this._gl = gl;
    this._view.replaceChildren(canvas);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = ACESFilmicToneMapping;
    gl.camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
    gl.scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    gl.env = pmrem.fromScene(room, 0.04);
    gl.scene.environment = gl.env.texture;
    room.dispose();
    pmrem.dispose();
    this._bindSpin(gl);
    gl.resize = new ResizeObserver(() => this._resize(gl));
    gl.resize.observe(canvas);
    gl.seen = new IntersectionObserver(([e]) => { gl.visible = e.isIntersecting; if (gl.visible) this._draw(); });
    gl.seen.observe(canvas);
    gl.onShow = () => { if (!document.hidden) this._draw(); };
    document.addEventListener('visibilitychange', gl.onShow);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this._gl === gl) { this._stop3d(); this._showFallback(new Error('3D view was closed by the browser')); }
    });
    try {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const { scene: car } = await loader.parseAsync(carGlb.slice().buffer, '');
      if (this._gl !== gl) return;
      const box = new Box3().setFromObject(car);
      car.position.sub(box.getCenter(new Vector3()));
      gl.size = box.getSize(new Vector3());
      gl.scene.add(car);
      gl.floor = this._makeFloor(gl.size);
      gl.scene.add(gl.floor);
      car.traverse((o) => { if (o.isMesh && ['lamp', 'red'].includes(o.material.name)) gl[o.material.name] = o.material; });
      gl.car = car;
      gl.door = new Group();
      gl.door.position.copy(HINGE);
      car.add(gl.door);
      car.updateMatrixWorld(true);
      const doorParts = [];
      car.traverse((o) => { if (o.name.startsWith('door__')) doorParts.push(o); });
      for (const o of doorParts) if (!doorParts.includes(o.parent)) gl.door.attach(o);
      this._addLead(gl);
      this._addHalos(gl);
      this._resize(gl);
      this._applyLook(false);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { gl.az += 1.1; gl.intro = this._homeAz(); }
      this._draw();
    } catch (e) {
      if (this._gl === gl) { this._stop3d(); this._showFallback(e); }
    }
  }

  // Soft shadow under the car, which turns into a green glow while charging.
  _makeFloor(size) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const floor = new Mesh(
      new PlaneGeometry(size.x * 1.3, size.z * 1.2),
      new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -size.y / 2;
    return floor;
  }

  // Charge lead from the port (rear right). It runs to a small charging post.
  _addLead(gl) {
    const lead = new Group();
    const dark = new MeshStandardMaterial({ color: '#15171a', roughness: 0.55 });
    const add = (geometry, material, x, y, z) => {
      const m = new Mesh(geometry, material);
      m.position.set(x, y, z);
      lead.add(m);
      return m;
    };
    add(new CylinderGeometry(0.05, 0.058, 0.09, 24), dark, PORT.x - 0.035, PORT.y, PORT.z).rotation.z = Math.PI / 2;
    add(new CylinderGeometry(0.032, 0.04, 0.13, 20), dark, PORT.x - 0.135, PORT.y - 0.02, PORT.z).rotation.z = Math.PI / 2 + 0.3;
    add(new BoxGeometry(0.07, 0.8, 0.07), dark, POST.x, 0.4, POST.z);
    add(new BoxGeometry(0.13, 0.3, 0.24), new MeshStandardMaterial({ color: '#23262b', roughness: 0.35 }), POST.x, 0.85, POST.z);
    gl.led = add(new BoxGeometry(0.008, 0.025, 0.16), new MeshBasicMaterial({ color: '#4da3ff' }), POST.x + 0.067, 0.93, POST.z);
    gl.cable = add(new BufferGeometry(), dark, 0, 0, 0);
    // Pulses of light that run from the post to the car while charging.
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 1;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(70,255,130,.25)');
    g.addColorStop(0.5, 'rgba(70,255,130,1)');
    g.addColorStop(1, 'rgba(70,255,130,.25)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 1);
    const map = new CanvasTexture(c);
    map.wrapS = RepeatWrapping;
    map.repeat.x = 6;
    gl.flow = add(new BufferGeometry(),
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }), 0, 0, 0);
    gl.lead = lead;
    gl.car.add(lead);
  }

  _routeLead(gl) {
    if (!this._plugged) return;
    const start = [[PORT.x - 0.19, PORT.y - 0.035, PORT.z], [PORT.x - 0.27, 0.6, PORT.z + 0.03], [PORT.x - 0.3, 0.2, PORT.z + 0.1]];
    const rest = [[-1.13, 0.022, -0.66], [-1.33, 0.022, -0.62], [-1.47, 0.022, -0.82], [-1.4, 0.06, -1.03], [-1.4, 0.4, -1.1],
      [POST.x, 0.7, POST.z + 0.08]];
    const path = new CatmullRomCurve3([...start, ...rest].map((p) => new Vector3(...p)));
    gl.cable.geometry.dispose();
    gl.cable.geometry = new TubeGeometry(path, 140, 0.017, 10);
    gl.flow.geometry.dispose();
    gl.flow.geometry = new TubeGeometry(path, 140, 0.024, 10);
  }

  _addHalos(gl) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,235,.95)');
    g.addColorStop(0.25, 'rgba(255,245,215,.5)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const map = new CanvasTexture(c);
    gl.halos = LAMPS.map((p) => {
      const s = new Sprite(new SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
      s.position.set(...p);
      s.scale.setScalar(0.5);
      gl.car.add(s);
      return s;
    });
  }

  _placeTyres(gl) {
    const { clientWidth: w, clientHeight: h } = gl.canvas;
    const side = Math.sin(gl.az);
    const p = new Vector3();
    for (const [k, at] of Object.entries(TYRES)) {
      const el = this.shadowRoot.querySelector(`.tyre[data-key=${k}]`);
      const show = el.textContent && Math.sign(at.x) * side > 0.2;
      el.style.visibility = show ? 'visible' : 'hidden';
      if (!show) continue;
      gl.car.localToWorld(p.copy(at)).project(gl.camera);
      const x = Math.min(w - 32, Math.max(32, ((p.x + 1) / 2) * w));
      const y = Math.min(h - 13, ((1 - p.y) / 2) * h);
      el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    }
  }

  _stop3d() {
    const gl = this._gl;
    if (!gl) return;
    this._gl = undefined;
    cancelAnimationFrame(gl.frame);
    clearTimeout(gl.timer);
    gl.resize.disconnect();
    gl.seen.disconnect();
    document.removeEventListener('visibilitychange', gl.onShow);
    gl.scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); });
    for (const el of this.shadowRoot.querySelectorAll('.tyre')) el.style.visibility = 'hidden';
    gl.env.dispose();
    gl.renderer.dispose();
    gl.renderer.forceContextLoss();
    gl.canvas.remove();
  }

  _showFallback(error) {
    console.warn('smart-eq-3d-card: showing the picture instead.', error);
    this._failed = true;
    const { fallback_image: src } = this._config;
    const el = document.createElement(src ? 'img' : 'div');
    el.className = 'fallback';
    if (src) Object.assign(el, { src, alt: 'Smart car' });
    else el.textContent = "The 3D view isn't available on this device.";
    this._view.replaceChildren(el);
  }

  _resize(gl) {
    const { clientWidth: w, clientHeight: h } = gl.canvas;
    if (!w || !h) return;
    gl.renderer.setSize(w, h, false);
    gl.camera.aspect = w / h;
    gl.camera.updateProjectionMatrix();
    if (gl.size) {
      // Far enough back that the car fits at every angle.
      const t = Math.tan((FOV * Math.PI) / 360);
      const turn = (Math.hypot(gl.size.x, gl.size.z) / 2) * (this._plugged ? 1.22 : this._door ? 1.1 : 1);
      gl.radius = Math.max(turn / (t * gl.camera.aspect), (gl.size.y * 0.72) / t) * 0.93 + turn * 0.55;
    }
    this._draw();
  }

  _bindSpin(gl) {
    const c = gl.canvas;
    let last;
    let pinch;
    const fingers = new Map();
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    c.addEventListener('pointerdown', (e) => {
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      c.setPointerCapture(e.pointerId);
      gl.v = 0;
      gl.intro = undefined;
      gl.touched = true;
      if (fingers.size === 2) pinch = { from: spread(), zoom: gl.zoom };
      if (fingers.size > 1) return;
      last = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    c.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (pinch) {
        if (fingers.size === 2) gl.zoom = Math.min(2.5, Math.max(0.7, (pinch.zoom * spread()) / Math.max(pinch.from, 1)));
        this._draw(true);
        return;
      }
      if (!last || e.pointerId !== last.id) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last.x = e.clientX;
      last.y = e.clientY;
      last.t = e.timeStamp;
      gl.v = -dx * 0.009;
      gl.az += gl.v;
      gl.el = Math.min(1.2, Math.max(0.02, gl.el + dy * 0.006));
      this._draw(true);
    });
    const end = (e) => {
      fingers.delete(e.pointerId);
      if (pinch) {
        if (!fingers.size) pinch = undefined;
        last = undefined;
        return;
      }
      if (!last || e.pointerId !== last.id) return;
      if (e.timeStamp - (last.t ?? 0) > 80) gl.v = 0; // held still before letting go
      last = undefined;
      this._draw();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', () => {
      Object.assign(gl, { zoom: 1, az: this._homeAz(), el: START_EL, v: 0, intro: undefined, touched: false });
      this._draw();
    });
    c.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key];
      if (!step) return;
      e.preventDefault();
      gl.intro = undefined;
      gl.touched = true;
      gl.az += step;
      this._draw();
    });
  }

  _draw(dragging = false) {
    const gl = this._gl;
    if (!gl || gl.frame) return;
    gl.frame = requestAnimationFrame(() => {
      gl.frame = undefined;
      if (this._gl !== gl || !gl.size) return;
      if (gl.intro !== undefined) {
        gl.az += (gl.intro - gl.az) * 0.06;
        if (Math.abs(gl.intro - gl.az) < 0.003) { gl.az = gl.intro; gl.intro = undefined; }
      } else if (!dragging && gl.v) {
        gl.az += gl.v;
        gl.v = Math.abs(gl.v) < 0.001 ? 0 : gl.v * 0.93;
      }
      const left = gl.swing - gl.door.rotation.y;
      gl.door.rotation.y = Math.abs(left) < 0.004 ? gl.swing : gl.door.rotation.y + left * 0.1;
      const away = gl.radius / gl.zoom;
      const flat = away * Math.cos(gl.el);
      gl.camera.position.set(flat * Math.sin(gl.az), away * Math.sin(gl.el), flat * Math.cos(gl.az)).add(gl.target);
      gl.camera.lookAt(gl.target);
      gl.camera.updateMatrixWorld();
      gl.floor.material.color.set(this._charging ? '#34c759' : '#000000');
      gl.floor.material.opacity = this._charging ? 0.8 : 0.5;
      const flowing = this._charging && gl.visible && !document.hidden
        && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this._charging) gl.flow.material.map.offset.x = (performance.now() / 1400) % 1;
      gl.led.material.color.set(this._charging ? '#34e070' : '#4da3ff');
      gl.renderer.render(gl.scene, gl.camera);
      this._placeTyres(gl);
      // The moving glow only needs about 20 frames a second.
      clearTimeout(gl.timer);
      if (flowing) gl.timer = setTimeout(() => this._draw(), 50);
      if (gl.intro !== undefined || gl.door.rotation.y !== gl.swing || (!dragging && gl.v)) this._draw();
    });
  }
}

if (!customElements.get('smart-eq-3d-card')) {
  customElements.define('smart-eq-3d-card', SmartEq3dCard);
  (window.customCards ||= []).push({
    type: 'smart-eq-3d-card',
    name: 'Smart EQ 3D',
    description: 'A smart car you can spin, with battery, range, charging and cost.',
  });
}
