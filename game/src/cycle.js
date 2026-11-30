// cycle.js — the day/night clock and the weather. The rhythm of the game:
// days are for gathering, nights are for surviving.

import { CONFIG } from './config.js';

export function createCycle() {
  return {
    day: 1,
    time: 0, // seconds into the current day/night cycle
    raining: false,
    rainUntil: 0,
    rainNextCheck: 8,
    fog: 0, // 0..1 dawn fog strength
  };
}

export function cycleLength() {
  return CONFIG.cycle.daySeconds + CONFIG.cycle.nightSeconds;
}

export function isNight(cycle) {
  return cycle.time >= CONFIG.cycle.daySeconds;
}

// 0 = noon, 1 = midnight. Drives light, sky colour and spawns.
export function darkness(cycle) {
  const dayLen = CONFIG.cycle.daySeconds;
  const nightLen = CONFIG.cycle.nightSeconds;
  if (cycle.time < dayLen) {
    // Dawn brightens fast, dusk fades at the end of the day.
    const t = cycle.time / dayLen;
    if (t < 0.08) return 0.55 * (1 - t / 0.08);
    if (t > 0.88) return 0.55 * ((t - 0.88) / 0.12);
    return 0;
  }
  const t = (cycle.time - dayLen) / nightLen;
  if (t < 0.08) return 0.55 + 0.45 * (t / 0.08);
  if (t > 0.9) return 1 - 0.45 * ((t - 0.9) / 0.1);
  return 1;
}

// Human-readable clock for the HUD dial.
export function clockLabel(cycle) {
  const dayLen = CONFIG.cycle.daySeconds;
  if (cycle.time < dayLen) {
    const h = 6 + Math.floor((cycle.time / dayLen) * 12);
    const m = Math.floor((((cycle.time / dayLen) * 12) % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const h = 18 + Math.floor(((cycle.time - dayLen) / CONFIG.cycle.nightSeconds) * 12);
  const m = Math.floor(((((cycle.time - dayLen) / CONFIG.cycle.nightSeconds) * 12) % 1) * 60);
  return `${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function updateCycle(cycle, dt, now) {
  cycle.time += dt;
  const len = cycleLength();
  if (cycle.time >= len) {
    cycle.time -= len;
    cycle.day += 1;
  }
  // Rain comes and goes on its own schedule.
  if (now > cycle.rainNextCheck) {
    cycle.rainNextCheck = now + 5;
    if (!cycle.raining && Math.random() < CONFIG.weather.rainChancePerSecond * 5) {
      cycle.raining = true;
      cycle.rainUntil = now + CONFIG.weather.rainMinSeconds
        + Math.random() * (CONFIG.weather.rainMaxSeconds - CONFIG.weather.rainMinSeconds);
    }
  }
  if (cycle.raining && now > cycle.rainUntil) cycle.raining = false;
  // Dawn fog: strongest just after sunrise.
  const dayT = cycle.time / CONFIG.cycle.daySeconds;
  cycle.fog = cycle.time < CONFIG.cycle.daySeconds
    ? Math.max(0, 0.5 - Math.abs(dayT - 0.06) * 6)
    : 0;
}
