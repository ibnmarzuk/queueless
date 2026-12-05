// Nigerian postcodes are six digits and hierarchical: the leading digits narrow down the area, so two
// codes that share more leading digits are closer in the postal system. This ranks branches by that,
// and is not a measured distance. (Use "Use my location" for real distance.)
export type PostcodeMatch = "exact" | "area" | "town";

export const validPostcodeQuery = (s: string) => /^\d{3,6}$/.test(s);

export function postcodeMatch(query: string, branch: string | null): PostcodeMatch | null {
  if (!branch || !validPostcodeQuery(query)) return null;
  if (branch === query) return "exact";
  const shared = (n: number) => query.length >= n && branch.slice(0, n) === query.slice(0, n);
  if (shared(4)) return "area"; // same first four digits
  if (shared(3)) return "town"; // same first three digits
  return null;
}

export const MATCH_RANK: Record<PostcodeMatch, number> = { exact: 3, area: 2, town: 1 };
export const MATCH_LABEL: Record<PostcodeMatch, string> = { exact: "Same postcode", area: "Same area", town: "Same town" };
