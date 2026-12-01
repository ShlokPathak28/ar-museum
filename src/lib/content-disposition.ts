/**
 * An `inline` Content-Disposition value that is safe for any stored filename.
 *
 * Header values must be ByteStrings, so a name with a curly quote, CJK text or
 * an emoji would make `new NextResponse(...)` throw and the asset would 500 for
 * every visitor. The plain `filename` carries an ASCII fallback and
 * `filename*` (RFC 5987) carries the real name, percent-encoded.
 */
export function inlineDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\%]/g, "_");
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `inline; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
