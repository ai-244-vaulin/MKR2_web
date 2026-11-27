function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatUtcTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (!Number.isFinite(parsed.getTime())) {
    return 'Невідома дата (UTC)';
  }
  const day = pad2(parsed.getUTCDate());
  const month = pad2(parsed.getUTCMonth() + 1);
  const year = parsed.getUTCFullYear();
  const hours = pad2(parsed.getUTCHours());
  const minutes = pad2(parsed.getUTCMinutes());
  const seconds = pad2(parsed.getUTCSeconds());
  return `${day}.${month}.${year}, ${hours}:${minutes}:${seconds} (UTC)`;
}
