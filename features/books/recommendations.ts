import { type Book, type Format } from "./catalog";
import { bookFeatures } from "./collections";
export type Entry = {
  bookId: string;
  status: "saved" | "reading" | "finished";
  rating: number;
  format: Format;
  note: string;
  updatedAt: string;
};
export type Preferences = {
  genres: string[];
  moods: string[];
  formats: Format[];
  country: "CA" | "US" | "GB";
  avoid: string[];
  aiConsent: boolean;
};
export type Profile = {
  preferences: Preferences;
  entries: Entry[];
  customBooks?: Book[];
  dismissedBookIds?: string[];
};
export function allBooks(
  profile: Profile,
  candidates: readonly Book[] = [],
): Book[] {
  return [
    ...new Map(
      [...candidates, ...(profile.customBooks || [])].map((b) => [b.id, b]),
    ).values(),
  ];
}
export const defaults: Preferences = {
  genres: [],
  moods: [],
  formats: ["Paperback"],
  country: "CA",
  avoid: [],
  aiConsent: false,
};
export function tasteWeights(
  profile: Profile,
  candidates: readonly Book[] = [],
) {
  // Provider subjects can be arbitrary strings, including object property names.
  const weights: Record<string, number> = Object.create(null);
  const add = (key: string, n: number) =>
    (weights[key] = (weights[key] || 0) + n);
  profile.preferences.genres.forEach((g) => add(g, 2));
  profile.preferences.moods.forEach((t) => add(t, 1.4));
  profile.preferences.avoid.forEach((t) => add(t, -4));
  const rated = profile.entries
    .filter((e) => e.rating > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  rated.forEach((e, i) => {
    const b = allBooks(profile, candidates).find((x) => x.id === e.bookId);
    if (!b) return;
    const strength = (e.rating - 3) * Math.pow(0.97, i);
    add(b.genre, strength * 0.8);
    (b.collections || []).forEach((c) => add(c, strength * 0.7));
    (b.subjects || []).forEach((s) => add(s, strength * 0.7));
    b.tags.forEach((t) => add(t, strength / Math.sqrt(b.tags.length)));
  });
  // Explicit exclusions stay effective even after many positive ratings.
  profile.preferences.avoid.forEach((tag) => {
    weights[tag] = Math.min(-4, weights[tag] || 0);
  });
  return weights;
}
export function assess(
  book: Book,
  profile: Profile,
  candidates: readonly Book[] = [],
) {
  const weights = tasteWeights(profile, candidates);
  const features = bookFeatures(book);
  const positive = features
    .filter((t) => (weights[t] || 0) > 0.3)
    .sort((a, b) => weights[b] - weights[a]);
  const negative = features.filter((t) => (weights[t] || 0) < -0.3);
  const raw = features.reduce((n, t) => n + (weights[t] || 0), 0);
  const score = raw / Math.sqrt(features.length);
  const loved = profile.entries
    .filter((e) => e.rating >= 4)
    .map((e) => allBooks(profile, candidates).find((b) => b.id === e.bookId))
    .filter((b): b is Book => !!b)
    .find((b) => b.tags.some((t) => book.tags.includes(t)));
  const reason = positive.length
    ? `It matches your interest in ${positive
        .slice(0, 2)
        .map((x) => x.toLowerCase())
        .join(
          " and ",
        )}${loved ? `, including what you enjoyed in ${loved.title}` : ""}.`
    : book.tags.length || book.subjects?.length
      ? "A discovery pick to help you explore your taste. Rate a few books for a more personal recommendation."
      : "A genre-based discovery. Detailed themes are not available for this title yet.";
  return {
    book,
    score,
    positive,
    negative,
    verdict:
      negative.length && score < 0
        ? "May not be for you"
        : positive.length
          ? "Worth your next chapter"
          : "Worth exploring",
    reason,
    caution: negative.length
      ? `Includes ${negative.join(" and ").toLowerCase()}, which you have tended to avoid.`
      : book.pages > 450
        ? "A longer read. Best when you have room for an immersive story."
        : "No clear mismatch with your current preferences.",
  };
}
export function recommend(
  profile: Profile,
  query = "",
  candidates: readonly Book[] = [],
) {
  const tokens = query
    .toLowerCase()
    .split(/\W+/)
    .filter(
      (t) =>
        t.length > 2 &&
        ![
          "something",
          "book",
          "read",
          "want",
          "with",
          "that",
          "the",
          "and",
          "for",
          "like",
          "recommend",
        ].includes(t),
    );
  const excluded = new Set(
    [
      ...profile.entries.map((e) => e.bookId),
      ...(profile.dismissedBookIds || []),
    ],
  );
  // Stable sorting retains the provider's popularity order when taste scores tie.
  return allBooks(profile, candidates)
    .filter((b) => !excluded.has(b.id))
    .map((b) => {
      const result = assess(b, profile, candidates);
      const text = [b.title, b.author, ...bookFeatures(b)]
        .join(" ")
        .toLowerCase();
      return {
        ...result,
        score:
          result.score +
          tokens.reduce((n, t) => n + (text.includes(t) ? 2 : 0), 0),
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function normalizeProfile(value: unknown): Profile {
  const data = (
    value && typeof value === "object" ? value : {}
  ) as Partial<Profile>;
  const p = (data.preferences || {}) as Partial<Preferences>;
  const allowed: Format[] = ["Paperback", "Ebook", "Audiobook"];
  const formats = Array.isArray(p.formats)
    ? p.formats.filter((f) => allowed.includes(f))
    : defaults.formats;
  return {
    preferences: {
      ...defaults,
      ...p,
      formats: [...new Set(formats.length ? formats : defaults.formats)],
    },
    entries: data.entries || [],
    customBooks: data.customBooks || [],
    dismissedBookIds: Array.isArray(data.dismissedBookIds)
      ? [...new Set(data.dismissedBookIds.filter((id) => typeof id === "string"))]
      : [],
  };
}
