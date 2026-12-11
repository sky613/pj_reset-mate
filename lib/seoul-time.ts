const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });

export function seoulDay(date = new Date()) {
  const parts = dayFormatter.formatToParts(date);
  return ["year", "month", "day"].map((part) => parts.find(({ type }) => type === part)?.value).join("-");
}

export function nextSeoulMidnight(date = new Date()) {
  return new Date(Date.parse(seoulDay(date) + "T00:00:00+09:00") + 86_400_000).toISOString();
}
