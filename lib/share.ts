/** 20 hex characters (80 random bits), matching the check on wishlists.share_token. */
export const SHARE_TOKEN_PATTERN = /^[0-9a-f]{20}$/;

/** "Home office" → "home-office". Only for readable links; lookups use the token. */
function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** /l/home-office-<token>, or /l/<token> when the name has no usable characters. */
export function sharePath(name: string, token: string): string {
  const slug = slugify(name);
  return `/l/${slug ? `${slug}-` : ""}${token}`;
}

/** The token at the end of a share link segment, or null if there isn't a valid one. */
export function tokenFromSlug(segment: string): string | null {
  const token = segment.slice(-20);
  const rest = segment.slice(0, -20);
  if (!SHARE_TOKEN_PATTERN.test(token) || (rest !== "" && !rest.endsWith("-"))) return null;
  return token;
}
