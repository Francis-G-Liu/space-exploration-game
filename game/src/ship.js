// ship.js — the survey ship: thrust-and-drift physics, fuel model, autopilot course.
// The ship is a plain object; stepShip advances it one frame.

import { WORLD_RADIUS, dist } from './world.js';

export const FUEL_MAX = 100;
const THRUST = 260;          // px/s^2 at full stick
const BOOST_MULT = 1.9;
const DRAG = 0.55;           // velocity retained per second when drifting
const BRAKE_DRAG = 0.06;
const FUEL_CRUISE = 2.6;     // fuel per second at full thrust
const FUEL_BOOST = 6.5;
const MAX_SPEED = 520;

export function makeShip() {
  return {
    x: 0, y: 160, vx: 0, vy: 0,
    angle: -Math.PI / 2, bank: 0,
    fuel: FUEL_MAX, thrusting: 0, boosting: false,
    course: null,           // {x,y} autopilot target or null
    docked: true,
  };
}

// input: {tx, ty} thrust vector in -1..1, boost, brake booleans. dt seconds.
// Returns the fuel burned this frame so the caller can react to an empty tank.
export function stepShip(ship, input, dt, wind) {
  let tx = input.tx, ty = input.ty;
  const mag = Math.hypot(tx, ty);
  if (mag > 1) { tx /= mag; ty /= mag; }

  // autopilot: steer toward the course point, easing off near it
  if (ship.course && mag < 0.05) {
    const d = dist(ship.x, ship.y, ship.course.x, ship.course.y);
    if (d < 60) ship.course = null;
    else {
      const want = Math.min(1, d / 420);
      tx = (ship.course.x - ship.x) / d * want;
      ty = (ship.course.y - ship.y) / d * want;
    }
  }

  const burnRate = input.boost ? FUEL_BOOST : FUEL_CRUISE;
  const wantThrust = Math.hypot(tx, ty);
  let burned = 0;
  if (wantThrust > 0.02 && ship.fuel > 0) {
    const power = THRUST * (input.boost ? BOOST_MULT : 1);
    ship.vx += tx * power * dt;
    ship.vy += ty * power * dt;
    burned = Math.min(ship.fuel, burnRate * wantThrust * dt);
    ship.fuel -= burned;
    ship.thrusting = wantThrust;
    ship.boosting = input.boost;
    ship.docked = false;
  } else {
    ship.thrusting = 0;
    ship.boosting = false;
  }

  // solar wind gust pushes regardless of fuel
  if (wind) { ship.vx += wind.x * dt; ship.vy += wind.y * dt; }

  const keep = Math.pow(input.brake ? BRAKE_DRAG : DRAG, dt);
  ship.vx *= keep; ship.vy *= keep;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) { ship.vx *= MAX_SPEED / speed; ship.vy *= MAX_SPEED / speed; }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // soft world edge: nudge back inside the Drift
  const fromHome = Math.hypot(ship.x, ship.y);
  if (fromHome > WORLD_RADIUS) {
    ship.x *= WORLD_RADIUS / fromHome;
    ship.y *= WORLD_RADIUS / fromHome;
  }

  // face the direction of travel; bank into turns for the renderer's tilt
  if (speed > 12) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 6);
    ship.bank += ((Math.max(-1, Math.min(1, diff * 2))) - ship.bank) * Math.min(1, dt * 5);
  } else {
    ship.bank *= Math.pow(0.2, dt);
  }
  return burned;
}

export function shipSpeed(ship) { return Math.hypot(ship.vx, ship.vy); }

// Fuel a straight flight home would burn from here (matches world.fuelForLeg's model).
export function fuelToHome(ship) {
  return Math.hypot(ship.x, ship.y) * 0.0042;
}

export function refuel(ship, amount) {
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + amount);
}
