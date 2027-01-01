// A made-up minute of driving that repeats without a seam: the video, the HUD record and the vehicle record all come from here.
export const MINUTE = 60, HZ = 20, LANE = 3.3, HEIGHT = 1.33;
const TAU = Math.PI * 2, wave = (t, n, p = 0) => Math.sin(TAU * n * t / MINUTE + p);
export const CAL = [0, 0.012, 0, HEIGHT];
const STEP = [0, .75, 3, 6.75, 12, 18.75, 27, 36.75, 48, 60.75, 75, 90.75, 108, 126.75, 147, 168.75, 192];

const BASE = 62; // km/h
export const kph = t => BASE + 9 * wave(t, 1, -.6) + 3 * wave(t, 2, .8);
const accel = t => (kph(t + .05) - kph(t - .05)) / 3.6 / .1;
// Distance driven at t: the integral of kph.
export const LAP = BASE / 3.6 * MINUTE;
const prim = (n, p) => t => -Math.cos(TAU * n * t / MINUTE + p) * MINUTE / (TAU * n);
const P1 = prim(1, -.6), P2 = prim(2, .8);
export const distance = t => (BASE * t + 9 * (P1(t) - P1(0)) + 3 * (P2(t) - P2(0))) / 3.6;
// Curvature along the road, positive to the right. Whole waves per lap, so the road closes on itself.
export const curvature = s => .0013 * Math.sin(TAU * s / LAP) + .0011 * Math.sin(TAU * 2 * s / LAP + 1.1);

const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
// To the left lane at 30 s and back at 49 s.
export const offset = t => -LANE * (ease((t - 30.5) / 4) - ease((t - 49.5) / 4));

// Where the road centre of the right lane is, seen from the vehicle.
export function roadAhead(t, far = 200, step = 1.5) {
  const s = distance(t), points = [[0, 0, 0]]; let x = 0, y = 0, a = 0;
  for (let u = 0; u < far; u += step) { a += curvature(s + u) * step; x += Math.cos(a) * step; y += Math.sin(a) * step; points.push([x, y, a]); }
  return {s, step, at(u, side) { const i = Math.max(0, Math.min(points.length - 2, Math.floor(u / step))), k = u / step - i, [p, q] = [points[i], points[i + 1]], m = n => p[n] + (q[n] - p[n]) * k;
    return [m(0) - Math.sin(m(2)) * (side - offset(t)), m(1) + Math.cos(m(2)) * (side - offset(t))]; }};
}
const kmh = v => +v.toFixed(1);

// The other vehicles: distance ahead of the camera and lane (0 = right, -1 = left).
export function traffic(t) {
  const slow = t < 48 ? 36 - 9 * ease(t / 24) - 46 * ease((t - 29) / 19) : 64 - 28 * ease((t - 48) / 12);
  return [
    {id: 11, lane: 0, ahead: slow, color: '#c9ced6', kind: 'car'},
    {id: 23, lane: -1, ahead: 47 + 5 * wave(t, 1, 2), color: '#3a5f8f', kind: 'car'},
    {id: 37, lane: 1, ahead: 74 + 8 * wave(t, 1, .4), color: '#e6e2d8', kind: 'truck'},
  ].filter(c => c.ahead > 3);
}
const speedOf = (id, t) => { const d = .25, get = x => traffic((x + MINUTE) % MINUTE).find(c => c.id === id)?.ahead; const a = get(t - d), b = get(t + d); return a == null || b == null || Math.abs(b - a) > 12 ? 0 : (b - a) / (2 * d); };

export function hudRow(t) {
  const road = roadAhead(t), v = kph(t), o = offset(t), lane = o < -LANE / 2 ? -1 : 0, turn = curvature(road.s + 4);
  const line = (side, z = HEIGHT) => STEP.flatMap(u => { const [x, y] = road.at(u, side); return [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)]; });
  // The planned path: from where the vehicle is to the middle of the lane it is going to.
  const goal = t >= 30.5 && t < 49.5 ? -LANE : 0, path = STEP.flatMap(u => { const [x, y] = road.at(u, o + (goal - o) * ease(u / 45)); return [Math.round(x * 100), Math.round(y * 100), 0]; });
  const left = (lane - .5) * LANE, right = (lane + .5) * LANE;
  const cars = traffic(t), lead = cars.find(c => c.lane === lane), side = cars.filter(c => c.lane !== lane && Math.abs(c.lane - lane) === 1 && c.ahead < 60);
  const lateral = (c) => +(-(c.lane * LANE - o)).toFixed(2);
  const change = (t > 29.5 && t < 34.5) ? 'left' : (t > 48.5 && t < 53.5) ? 'right' : '', moving = (t > 30.5 && t < 34.5) || (t > 49.5 && t < 53.5);
  const a = accel(t);
  return [+t.toFixed(2), kmh(v), kmh(turn * 2.9 * 16 * 57.3), +a.toFixed(2), 0, 0, 1, 1, +a.toFixed(3), null,
    lead ? +lead.ahead.toFixed(2) : null, lead ? +speedOf(lead.id, t).toFixed(2) : null, CAL, path, line(left), line(right), lead ? lateral(lead) : null,
    {version: 2, outer: [line(left - LANE), line(right + LANE)], laneLineProbs: [lane === -1 ? .1 : .9, .97, .97, lane === 1 ? .1 : .9], edges: [line(-1.5 * LANE - 1), line(1.5 * LANE + 1)], edgeStd: [.55, .5],
      accel: Array(9).fill(+a.toFixed(2)), laneChangeState: change ? moving ? 'laneChangeStarting' : 'preLaneChange' : 'off', laneChangeDirection: change || 'none', hasLong: true, vCruise: 70, vCruiseCluster: 70, clusterKph: kmh(v * 1.02),
      leftBlinker: change === 'left', rightBlinker: change === 'right', leftBlindspot: false, rightBlindspot: cars.some(c => c.id === 11 && lane === -1 && c.ahead < 7), standstill: false, enabled: true, state: 'enabled',
      alertSize: 0, alertStatus: 0, alertText1: '', alertText2: '', alertType: '', leadTwo: null, side: side.map(c => [c.lane < lane ? -1 : 1, c.id, +c.ahead.toFixed(2), lateral(c), +speedOf(c.id, t).toFixed(2)]),
      cam: null}];
}
export const COLS = ['t', 'power_kw', 'gear', 'hv_voltage', 'pedal_pct', 'brake_pct', 'soc', 'batt_c', 'batt_min_c', 'batt_max_c', 'lat_g', 'lon_g', 'cell_mv', 'aux_kw', 'outside_c',
  'torque_nm', 'charge_limit_kw', 'discharge_limit_kw', 'steer_rate', 'steer_torque_nm', 'abs', 'asr', 'wheel_fl_kph', 'wheel_fr_kph', 'wheel_rl_kph', 'wheel_rr_kph', 'yaw_dps', 'lat_ms2', 'lon_ms2',
  'mass_kg', 'slope_pct', 'bms_soc', 'bms_kwh', 'bms_max_kwh', 'current_a', 'coolant_target_c', 'coolant_return_c', 'pump1_pct', 'pump2_pct', 'insulation_kohm', 'balancing', 'brake_fl', 'brake_fr', 'brake_rl', 'brake_rr'];
// The left rear wheel slips for a moment on a wet patch while speeding up, and traction control brakes it.
const slip = t => Math.max(0, Math.sin(Math.PI * (t - 8) / 2)) * (t > 8 && t < 10);
export function vehicleRow(t) {
  const v = kph(t) / 3.6, a = accel(t), turn = curvature(distance(t)), lat = v * v * turn, r = (x, d = 1) => +x.toFixed(d);
  const force = 2150 * a + 210 + .42 * v * v, power = force * v / 1000 * (force > 0 ? 1.1 : .85) + 1.1, volt = 362 - power * .22, yaw = v * turn * 57.3, wheel = side => r(v * 3.6 * (1 - side * turn * .78), 1);
  return [r(t), r(power), 'D', r(volt), r(Math.max(0, 9 + a * 22)), 0, r(72 - t / 60 * .2), 24.5, 24, 25.5, r(lat / 9.81, 2), r(a / 9.81, 2), 8, r(1 + .1 * wave(t, 3), 2), 18.5,
    Math.round(force * .36 / 11.5), 124, 176, r(6 * wave(t, 3)), r(.18 * wave(t, 4), 2), 0, slip(t) ? 1 : 0, wheel(-1), wheel(1), r(wheel(-1) + 7 * slip(t)), wheel(1), r(yaw), r(lat, 2), r(a, 2),
    2150, r(.8 * wave(t, 1), 1), r(74.6 - t / 60 * .2), r(54.1 - t / 60 * .15, 2), 77.2, r(power * 1000 / volt), 24, 24.5, 35, 20, 4200, 2, 0, 0, r(18 * slip(t)), 0];
}
export const hud = () => Array.from({length: MINUTE * HZ}, (_, i) => hudRow((i + .5) / HZ));
export const vehicle = () => ({hz: 5, cols: COLS, rows: Array.from({length: MINUTE * 5}, (_, i) => vehicleRow(i / 5))});
