const dateTime = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const dateOnly = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const sessionDateTimeParts = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatDateTime(
  value: string | Date | null | undefined,
): string {
  if (!value) return "—";
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "—";
  return dateTime.format(parsed);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "—";
  return dateOnly.format(parsed);
}

/** Compact, unambiguous timestamp used by the active-sessions table (e.g. 26 Nov 2026, 22:58). */
export function formatSessionDateTime(
  value: string | Date | null | undefined,
): string {
  if (!value) return "—";
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "—";
  const parts = Object.fromEntries(
    sessionDateTimeParts
      .formatToParts(parsed)
      .map(({ type, value: part }) => [type, part]),
  );
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute}`;
}

/** Turn a raw user-agent string into a short, human-readable device label. */
export function parseUserAgent(ua: string): string {
  if (!ua || !ua.trim()) return "Unknown device";

  const value = ua;
  let browser = "";
  if (/Edg(e|A|ios)?\//i.test(value)) browser = "Edge";
  else if (/OPR\/|Opera\//i.test(value)) browser = "Opera";
  else if (/Firefox\//i.test(value)) browser = "Firefox";
  else if (/CriOS\/|Chrome\//i.test(value)) browser = "Chrome";
  else if (/Safari\//i.test(value)) browser = "Safari";

  let os = "";
  if (/Windows NT/i.test(value)) os = "Windows";
  else if (/Android/i.test(value)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(value)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(value)) os = "macOS";
  else if (/Linux/i.test(value)) os = "Linux";

  if (browser && os) return `${browser} on ${os}`;
  return browser || os || "Unknown device";
}

/** Display loopback addresses with a readable label; leave other IPs untouched. */
export function formatIp(ip: string): string {
  const value = (ip ?? "").trim();
  if (!value) return "—";
  if (value === "::1") return `Localhost (${value})`;
  return value;
}

export function titleCaseEnum(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function newIdempotencyKey(prefix: string): string {
  const uuid = crypto.randomUUID().replaceAll("-", "");
  return `${prefix}.${uuid}`;
}
