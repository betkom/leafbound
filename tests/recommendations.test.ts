import { strict as assert } from "node:assert";
import {
  assess as assessFrom,
  defaults,
  normalizeProfile,
  recommend as recommendFrom,
  tasteWeights as weightsFrom,
  type Profile,
} from "../features/books/recommendations";
import { catalog } from "./fixtures/catalog";
const fresh = (): Profile => ({
  preferences: { ...defaults, genres: [], moods: [], avoid: [] },
  entries: [],
});
const recommend = (profile: Profile) => recommendFrom(profile, "", catalog);
const assess = (book: (typeof catalog)[number], profile: Profile) =>
  assessFrom(book, profile, catalog);
const tasteWeights = (profile: Profile) => weightsFrom(profile, catalog);
assert.deepEqual(recommendFrom(fresh()), []);
assert.deepEqual(
  recommend(fresh()).map((recommendation) => recommendation.book.id),
  catalog.map((book) => book.id),
);
const profile = fresh();
assert.equal(recommend(profile).length, catalog.length);
profile.entries.push({
  bookId: "martian",
  status: "finished",
  rating: 5,
  format: "Audiobook",
  note: "",
  updatedAt: "2026-12-04T00:00:00.000Z",
});
assert.ok(
  !recommend(profile).some(
    (candidateBook) => candidateBook.book.id === "martian",
  ),
);
assert.equal(recommend(profile)[0].book.id, "hail-mary");
const liked = assess(catalog[0], profile).score;
profile.entries[0].rating = 1;
assert.ok(assess(catalog[0], profile).score < liked);
assert.ok(assess(catalog[0], profile).negative.includes("science"));
profile.entries = [];
assert.equal(tasteWeights(profile).science, undefined);
profile.preferences.genres = ["Fantasy"];
assert.equal(recommend(profile)[0].book.genre, "Fantasy");
profile.preferences.avoid = ["mythology"];
assert.ok(
  assess(
    catalog.find((book) => book.id === "circe")!,
    profile,
  ).caution.includes("mythology"),
);
profile.entries.push({
  bookId: "hail-mary",
  status: "saved",
  rating: 0,
  format: "Paperback",
  note: "",
  updatedAt: "2026-12-04T00:00:00.000Z",
});
assert.ok(
  !recommend(profile).some(
    (candidateBook) => candidateBook.book.id === "hail-mary",
  ),
);
profile.entries[0].status = "reading";
assert.ok(
  !recommend(profile).some(
    (candidateBook) => candidateBook.book.id === "hail-mary",
  ),
);
console.log(
  "Recommendation checks passed: cold start, positive/negative feedback, exclusions, removal, preferences, and cautions.",
);

const imported = {
  ...catalog[0],
  id: "openlibrary-OL1W",
  title: "An imported discovery",
  tags: [],
};
const custom = fresh();
custom.customBooks = [imported];
custom.preferences.genres = [imported.genre];
assert.ok(recommend(custom).some((pick) => pick.book.id === imported.id));
custom.entries = [
  {
    bookId: imported.id,
    status: "finished",
    rating: 5,
    format: "Audiobook",
    note: "",
    updatedAt: "2026-12-04T00:00:00.000Z",
  },
];
assert.ok(!recommend(custom).some((pick) => pick.book.id === imported.id));
assert.ok(tasteWeights(custom)[imported.genre] > 2);
custom.preferences.avoid = ["science"];
assert.ok(tasteWeights(custom).science <= -4);
console.log("Imported-book learning and explicit exclusions passed.");

const subjectProfile = fresh();
subjectProfile.preferences.genres = ["greek mythology"];
assert.equal(recommend(subjectProfile)[0].book.id, "circe");
subjectProfile.preferences.genres = ["constructor", "__proto__"];
const arbitrarySubject = {
  ...catalog[0],
  subjects: ["constructor", "__proto__"],
};
assert.ok(Number.isFinite(assessFrom(arbitrarySubject, subjectProfile).score));
assert.equal(weightsFrom(subjectProfile).constructor, 2);
console.log(
  "Live candidates retain popularity order and support general subject preferences.",
);

const decisions = fresh();
const firstPick = recommend(decisions)[0].book;
const nextPick = recommend(decisions)[1].book;
decisions.dismissedBookIds = [firstPick.id];
assert.equal(recommend(decisions)[0].book.id, nextPick.id);
assert.ok(
  !recommendFrom(decisions, firstPick.title, catalog).some(
    (pick) => pick.book.id === firstPick.id,
  ),
);
assert.equal(
  decisions.entries.length,
  0,
  "Dismiss does not add a book to the shelf",
);
assert.ok(recommend(fresh()).some((pick) => pick.book.id === firstPick.id));
const restoredDecisions = normalizeProfile(
  JSON.parse(JSON.stringify(decisions)),
);
restoredDecisions.preferences.genres = [firstPick.genre];
assert.ok(
  !recommendFrom(restoredDecisions, "", [...catalog].reverse()).some(
    (pick) => pick.book.id === firstPick.id,
  ),
);
assert.deepEqual(
  normalizeProfile({ dismissedBookIds: [firstPick.id, firstPick.id] })
    .dismissedBookIds,
  [firstPick.id],
);
decisions.dismissedBookIds = catalog.map((book) => book.id);
assert.deepEqual(
  recommend(decisions),
  [],
  "Exhausted recommendations stay empty instead of repeating dismissed books",
);
custom.entries = [];
custom.dismissedBookIds = [imported.id];
assert.ok(!recommend(custom).some((pick) => pick.book.id === imported.id));
console.log(
  "Recommendation decisions passed: accept/save, dismiss/replacement, persistence, preference/catalog changes, per-reader exclusions, imported books, and exhaustion.",
);
