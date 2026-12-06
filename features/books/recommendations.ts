import { type Book } from "./catalog";
import { bookFeatures } from "./collections";
import { allBooks, type Profile } from "./profile";
export { allBooks, defaults, normalizeProfile } from "./profile";
export type { Entry, Preferences, Profile } from "./profile";
export function tasteWeights(
  profile: Profile,
  candidates: readonly Book[] = [],
) {
  // Provider subjects can be arbitrary strings, including object property names.
  const weights: Record<string, number> = Object.create(null);
  const add = (key: string, weightIncrement: number) =>
    (weights[key] = (weights[key] || 0) + weightIncrement);
  profile.preferences.genres.forEach((genre) => add(genre, 2));
  profile.preferences.moods.forEach((feature) => add(feature, 1.4));
  profile.preferences.avoid.forEach((feature) => add(feature, -4));
  const rated = profile.entries
    .filter((entry) => entry.rating > 0)
    .sort((leftEntry, rightEntry) =>
      rightEntry.updatedAt.localeCompare(leftEntry.updatedAt),
    );
  rated.forEach((entry, index) => {
    const book = allBooks(profile, candidates).find(
      (candidateBook) => candidateBook.id === entry.bookId,
    );
    if (!book) return;
    const strength = (entry.rating - 3) * Math.pow(0.97, index);
    add(book.genre, strength * 0.8);
    (book.collections || []).forEach((collection) =>
      add(collection, strength * 0.7),
    );
    (book.subjects || []).forEach((value) => add(value, strength * 0.7));
    book.tags.forEach((feature) =>
      add(feature, strength / Math.sqrt(book.tags.length)),
    );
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
    .filter((feature) => (weights[feature] || 0) > 0.3)
    .sort(
      (leftRecommendation, candidateBook) =>
        weights[candidateBook] - weights[leftRecommendation],
    );
  const negative = features.filter((feature) => (weights[feature] || 0) < -0.3);
  const raw = features.reduce(
    (weightIncrement, feature) => weightIncrement + (weights[feature] || 0),
    0,
  );
  const score = raw / Math.sqrt(features.length);
  const loved = profile.entries
    .filter((entry) => entry.rating >= 4)
    .map((entry) =>
      allBooks(profile, candidates).find(
        (candidateBook) => candidateBook.id === entry.bookId,
      ),
    )
    .filter((candidateBook): candidateBook is Book => !!candidateBook)
    .find((candidateBook) =>
      candidateBook.tags.some((feature) => book.tags.includes(feature)),
    );
  const reason = positive.length
    ? `It matches your interest in ${positive
        .slice(0, 2)
        .map((feature) => feature.toLowerCase())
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
      (feature) =>
        feature.length > 2 &&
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
        ].includes(feature),
    );
  const excluded = new Set([
    ...profile.entries.map((entry) => entry.bookId),
    ...(profile.dismissedBookIds || []),
  ]);
  // Stable sorting retains the provider's popularity order when taste scores tie.
  return allBooks(profile, candidates)
    .filter((book) => !excluded.has(book.id))
    .map((book) => {
      const result = assess(book, profile, candidates);
      const text = [book.title, book.author, ...bookFeatures(book)]
        .join(" ")
        .toLowerCase();
      return {
        ...result,
        score:
          result.score +
          tokens.reduce(
            (total, feature) => total + (text.includes(feature) ? 2 : 0),
            0,
          ),
      };
    })
    .sort(
      (leftRecommendation, rightRecommendation) =>
        rightRecommendation.score - leftRecommendation.score,
    );
}
