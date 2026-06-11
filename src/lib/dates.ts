// Shift a UTC instant by the WHOOP timezone_offset (e.g. "-05:00") and return
// the local calendar date, so days line up with what the WHOOP app shows.
export function localDate(iso: string, offset: string | null): string {
  let ms = 0;
  if (offset) {
    const m = offset.match(/^([+-])(\d{2}):(\d{2})/);
    if (m) ms = (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
  }
  return new Date(new Date(iso).getTime() + ms).toISOString().slice(0, 10);
}

// Monday of the week containing `date`, as "YYYY-MM-DD" (UTC-based).
export function mondayOf(date: Date): string {
  const d = new Date(date);
  const dow = (d.getUTCDay() + 6) % 7; // Mon=0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function addDays(ymd: string, days: number): string {
  const d = new Date(ymd + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
