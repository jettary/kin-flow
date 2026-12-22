// Query strings carry invite codes and family ids, so only campaign tags may leave the browser.
export function redactUrl(value: string) {
  const url = new URL(value);
  for (const key of [...url.searchParams.keys()])
    if (!key.startsWith('utm_')) url.searchParams.delete(key);
  url.hash = '';
  return url.toString();
}
