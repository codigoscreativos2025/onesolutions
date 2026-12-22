const NY_TZ = "America/New_York";

const nyFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: NY_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function parseParts(date: Date) {
  const parts = nyFormatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = parseInt(p.value, 10);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Converts a wall-clock date/time in America/New_York to an exact UTC Date,
 * independent of the server's OS timezone.
 */
export function nyWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const p1 = parseParts(new Date(guess));
  const asUtc1 = Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, p1.second, ms);
  const offset1 = asUtc1 - guess;
  let result = guess - offset1;

  // Refinement pass in case guess crossed a DST transition
  const p2 = parseParts(new Date(result));
  const asUtc2 = Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, p2.second, ms);
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  if (asUtc2 !== targetAsUtc) {
    result += targetAsUtc - asUtc2;
  }

  return new Date(result);
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Returns the YYYY-MM-DD key of a timestamp in America/New_York.
 */
export function getNYDateKey(date: Date): string {
  const p = parseParts(date);
  return formatDateKey(p.year, p.month, p.day);
}

/**
 * Returns the YYYY-MM-DD key in UTC (used for pure date-only fields like closingDate
 * stored at 00:00:00.000Z from <input type="date">).
 */
export function getUTCDateKey(date: Date): string {
  return formatDateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export interface RankingDateRange {
  rangeStart: Date | null;
  rangeEnd: Date | null;
  startDateKey: string | null;
  endDateKey: string | null;
}

export function getRankingDateRange(
  period: string,
  startDateParam?: string | null,
  endDateParam?: string | null,
  now: Date = new Date()
): RankingDateRange {
  const p = parseParts(now);
  const nyDateUtc = new Date(Date.UTC(p.year, p.month - 1, p.day));

  let startY = p.year;
  let startM = p.month;
  let startD = p.day;
  let endY = p.year;
  let endM = p.month;
  let endD = p.day;

  if (period === "day") {
    // Already today in NY
  } else if (period === "week") {
    const dow = nyDateUtc.getUTCDay(); // 0 = Sunday
    const s = new Date(Date.UTC(p.year, p.month - 1, p.day - dow));
    const e = new Date(Date.UTC(p.year, p.month - 1, p.day - dow + 6));
    startY = s.getUTCFullYear();
    startM = s.getUTCMonth() + 1;
    startD = s.getUTCDate();
    endY = e.getUTCFullYear();
    endM = e.getUTCMonth() + 1;
    endD = e.getUTCDate();
  } else if (period === "month") {
    const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
    startD = 1;
    endD = lastDay;
  } else if (period === "quarter") {
    const quarterStartMonth = Math.floor((p.month - 1) / 3) * 3 + 1; // 1, 4, 7, 10
    const quarterEndMonth = quarterStartMonth + 2; // 3, 6, 9, 12
    const lastDay = new Date(Date.UTC(p.year, quarterEndMonth, 0)).getUTCDate();
    startM = quarterStartMonth;
    startD = 1;
    endM = quarterEndMonth;
    endD = lastDay;
  } else if (period === "year") {
    startM = 1;
    startD = 1;
    endM = 12;
    endD = 31;
  } else if (period === "custom") {
    const parseIsoDate = (val?: string | null) => {
      if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return null;
      const [y, m, d] = val.trim().split("-").map(Number);
      return { y, m, d };
    };
    const s = parseIsoDate(startDateParam);
    const e = parseIsoDate(endDateParam);
    const rangeStart = s ? nyWallClockToUtc(s.y, s.m, s.d, 0, 0, 0, 0) : null;
    const rangeEnd = e ? nyWallClockToUtc(e.y, e.m, e.d, 23, 59, 59, 999) : null;
    return {
      rangeStart,
      rangeEnd,
      startDateKey: s ? formatDateKey(s.y, s.m, s.d) : null,
      endDateKey: e ? formatDateKey(e.y, e.m, e.d) : null,
    };
  } else {
    // "all" or unknown -> unbounded
    return {
      rangeStart: null,
      rangeEnd: null,
      startDateKey: null,
      endDateKey: null,
    };
  }

  return {
    rangeStart: nyWallClockToUtc(startY, startM, startD, 0, 0, 0, 0),
    rangeEnd: nyWallClockToUtc(endY, endM, endD, 23, 59, 59, 999),
    startDateKey: formatDateKey(startY, startM, startD),
    endDateKey: formatDateKey(endY, endM, endD),
  };
}

export function isTimestampInRange(
  value: Date | string | null | undefined,
  range: RankingDateRange
): boolean {
  if (!value) return false;
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return false;
  if (range.rangeStart && d < range.rangeStart) return false;
  if (range.rangeEnd && d > range.rangeEnd) return false;
  return true;
}

export function isCalendarDateInRange(
  value: Date | string | null | undefined,
  range: RankingDateRange
): boolean {
  if (!value) return false;
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return false;
  const key = getUTCDateKey(d);
  if (range.startDateKey && key < range.startDateKey) return false;
  if (range.endDateKey && key > range.endDateKey) return false;
  return true;
}
