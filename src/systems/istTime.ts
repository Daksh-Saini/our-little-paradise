const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+05:30 (Asia/Kolkata, zero DST)

export interface IstParts {
  year: number;
  month: number; // 0-11
  day: number; // 1-31
  hours: number; // 0-23
  minutes: number; // 0-59
  seconds: number; // 0-59
  ms: number; // 0-999
  fractionalHour: number; // 0.0 - 24.0
}

export const istClockControl: {
  mode: 'live' | 'timelapse';
  timelapseStartMs: number;
  startHour: number;
} = {
  mode: 'live',
  timelapseStartMs: 0,
  startHour: 5.2,
};

export function getIstDateParts(nowMs = Date.now()): IstParts {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const hours = ist.getUTCHours();
  const minutes = ist.getUTCMinutes();
  const seconds = ist.getUTCSeconds();
  const ms = ist.getUTCMilliseconds();
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth(),
    day: ist.getUTCDate(),
    hours,
    minutes,
    seconds,
    ms,
    fractionalHour: hours + minutes / 60 + seconds / 3600 + ms / 3_600_000,
  };
}

/** Returns the active fractional IST hour (0..24), supporting optional timelapse preview. */
export function getEffectiveIstHour(nowMs = Date.now()): number {
  if (istClockControl.mode === 'timelapse') {
    const elapsedSec = Math.max(0, (nowMs - istClockControl.timelapseStartMs) / 1000);
    // 24 hours in 36 seconds (~1.5s per hour) for a smooth sunrise -> day -> sunset -> moonrise tour
    return (istClockControl.startHour + elapsedSec * (24 / 36)) % 24;
  }
  return getIstDateParts(nowMs).fractionalHour;
}

export function formatIstClock(nowMs = Date.now()): string {
  if (istClockControl.mode === 'timelapse') {
    const hFloat = getEffectiveIstHour(nowMs);
    const h = Math.floor(hFloat) % 24;
    const m = Math.floor((hFloat - Math.floor(hFloat)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} DEMO`;
  }
  const p = getIstDateParts(nowMs);
  return `${String(p.hours).padStart(2, '0')}:${String(p.minutes).padStart(2, '0')} IST`;
}

export function getTimePhaseLabel(istHour: number): string {
  if (istHour >= 5.3 && istHour < 7.0) return 'Sunrise';
  if (istHour >= 7.0 && istHour < 12.0) return 'Morning';
  if (istHour >= 12.0 && istHour < 16.5) return 'Afternoon';
  if (istHour >= 16.5 && istHour < 18.7) return 'Sunset';
  return 'Moonlit Night';
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/** Formats countdown to next Jan 1, 00:00:00 IST as "DDd:HHh:MMm:SSs". */
export function formatNewYearCountdownIst(nowMs = Date.now()): {
  text: string;
  isCelebration: boolean;
} {
  const p = getIstDateParts(nowMs);
  const isCelebration = p.month === 0 && p.day === 1 && p.hours === 0 && p.minutes < 15;
  if (isCelebration) {
    return { text: '00d:00h:00m:00s', isCelebration: true };
  }

  const targetYear = p.year + 1;
  // Target UTC epoch corresponding to Jan 1, 00:00:00 IST
  const targetUtcMs = Date.UTC(targetYear, 0, 1, 0, 0, 0, 0) - IST_OFFSET_MS;
  const diffSec = Math.max(0, Math.floor((targetUtcMs - nowMs) / 1000));

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  return {
    text: `${pad2(days)}d:${pad2(hours)}h:${pad2(minutes)}m:${pad2(seconds)}s`,
    isCelebration: false,
  };
}

/** Returns true strictly from 12:00 AM to 12:15 AM IST every day. */
export function isIstMidnightFireworksTime(nowMs = Date.now()): boolean {
  const p = getIstDateParts(nowMs);
  return p.hours === 0 && p.minutes < 15;
}
