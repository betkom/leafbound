import { catalog, type Book, type Format } from "./catalog";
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
};
export function allBooks(profile: Profile): Book[] {
  return [
    ...catalog,
    ...(profile.customBooks || []).filter(
      (b) => !catalog.some((c) => c.id === b.id),
    ),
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
export function tasteWeights(profile: Profile) {
  const weights: Record<string, number> = {};
  const add = (key: string, n: number) =>
    (weights[key] = (weights[key] || 0) + n);
  profile.preferences.genres.forEach((g) => add(g, 2));
  profile.preferences.moods.forEach((t) => add(t, 1.4));
  profile.preferences.avoid.forEach((t) => add(t, -4));
  const rated = profile.entries
    .filter((e) => e.rating > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  rated.forEach((e, i) => {
    const b = allBooks(profile).find((x) => x.id === e.bookId);
    if (!b) return;
    const strength = (e.rating - 3) * Math.pow(0.97, i);
    add(b.genre, strength * 0.8);
    (b.collections || []).forEach((c) => add(c, strength * 0.7));
    b.tags.forEach((t) => add(t, strength / Math.sqrt(b.tags.length)));
  });
  // Explicit exclusions stay effective even after many positive ratings.
  profile.preferences.avoid.forEach((tag) => {
    weights[tag] = Math.min(-4, weights[tag] || 0);
  });
  return weights;
}
export function assess(book: Book, profile: Profile) {
  const weights = tasteWeights(profile);
  const features = bookFeatures(book);
  const positive = features
    .filter((t) => (weights[t] || 0) > 0.3)
    .sort((a, b) => weights[b] - weights[a]);
  const negative = features.filter((t) => (weights[t] || 0) < -0.3);
  const raw = features.reduce((n, t) => n + (weights[t] || 0), 0);
  const score = raw / Math.sqrt(features.length);
  const loved = profile.entries
    .filter((e) => e.rating >= 4)
    .map((e) => allBooks(profile).find((b) => b.id === e.bookId))
    .filter((b): b is Book => !!b)
    .find((b) => b.tags.some((t) => book.tags.includes(t)));
  const reason = positive.length
    ? `It matches your interest in ${positive
        .slice(0, 2)
        .map((x) => x.toLowerCase())
        .join(
          " and ",
        )}${loved ? `, including what you enjoyed in ${loved.title}` : ""}.`
    : book.tags.length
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
export function recommend(profile: Profile, query = "") {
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
    profile.entries
      .filter((e) => e.status === "finished" || e.rating > 0)
      .map((e) => e.bookId),
  );
  return allBooks(profile)
    .filter((b) => !excluded.has(b.id))
    .map((b) => {
      const result = assess(b, profile);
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
    .sort(
      (a, b) =>
        b.score - a.score ||
        allBooks(profile).indexOf(a.book) - allBooks(profile).indexOf(b.book),
    );
}

// Preserve older exports that stored just one preferred format.
export function normalizeProfile(value: unknown): Profile {
  const data = (
    value && typeof value === "object" ? value : {}
  ) as Partial<Profile>;
  const p = (data.preferences || {}) as Partial<Preferences> & {
    format?: Format;
  };
  const allowed: Format[] = ["Paperback", "Ebook", "Audiobook"];
  const formats = Array.isArray(p.formats)
    ? p.formats.filter((f) => allowed.includes(f))
    : p.format && allowed.includes(p.format)
      ? [p.format]
      : defaults.formats;
  return {
    preferences: {
      ...defaults,
      ...p,
      formats: [...new Set(formats.length ? formats : defaults.formats)],
    },
    entries: data.entries || [],
    customBooks: data.customBooks || [],
  };
}
