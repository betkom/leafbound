import { strict as assert } from "node:assert";
import { catalog } from "./fixtures/catalog";
import {
  defaults,
  recommend as recommendFrom,
  assess as assessFrom,
  tasteWeights as weightsFrom,
  normalizeProfile,
  type Profile,
} from "../features/books/recommendations";
const fresh = (): Profile => ({
  preferences: { ...defaults, genres: [], moods: [], avoid: [] },
  entries: [],
});
const recommend = (p: Profile) => recommendFrom(p, "", catalog);
const assess = (book: (typeof catalog)[number], p: Profile) =>
  assessFrom(book, p, catalog);
const tasteWeights = (p: Profile) => weightsFrom(p, catalog);
assert.deepEqual(recommendFrom(fresh()), []);
assert.deepEqual(
  recommend(fresh()).map((r) => r.book.id),
  catalog.map((b) => b.id),
);
const p = fresh();
assert.equal(recommend(p).length, catalog.length);
p.entries.push({
  bookId: "martian",
  status: "finished",
  rating: 5,
  format: "Audiobook",
  note: "",
  updatedAt: "2026-12-04T00:00:00.000Z",
});
assert.ok(!recommend(p).some((x) => x.book.id === "martian"));
assert.equal(recommend(p)[0].book.id, "hail-mary");
const liked = assess(catalog[0], p).score;
p.entries[0].rating = 1;
assert.ok(assess(catalog[0], p).score < liked);
assert.ok(assess(catalog[0], p).negative.includes("science"));
p.entries = [];
assert.equal(tasteWeights(p).science, undefined);
p.preferences.genres = ["Fantasy"];
assert.equal(recommend(p)[0].book.genre, "Fantasy");
p.preferences.avoid = ["mythology"];
assert.ok(
  assess(
    catalog.find((b) => b.id === "circe")!,
    p,
  ).caution.includes("mythology"),
);
p.entries.push({
  bookId: "hail-mary",
  status: "saved",
  rating: 0,
  format: "Paperback",
  note: "",
  updatedAt: "2026-12-04T00:00:00.000Z",
});
assert.ok(!recommend(p).some((x) => x.book.id === "hail-mary"));
p.entries[0].status = "reading";
assert.ok(!recommend(p).some((x) => x.book.id === "hail-mary"));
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
assert.ok(!recommendFrom(decisions, firstPick.title, catalog).some((pick) => pick.book.id === firstPick.id));
assert.equal(decisions.entries.length, 0, "Dismiss does not add a book to the shelf");
assert.ok(recommend(fresh()).some((pick) => pick.book.id === firstPick.id));
const restoredDecisions = normalizeProfile(JSON.parse(JSON.stringify(decisions)));
restoredDecisions.preferences.genres = [firstPick.genre];
assert.ok(!recommendFrom(restoredDecisions, "", [...catalog].reverse()).some((pick) => pick.book.id === firstPick.id));
assert.deepEqual(normalizeProfile({ dismissedBookIds: [firstPick.id, firstPick.id] }).dismissedBookIds, [firstPick.id]);
decisions.dismissedBookIds = catalog.map((book) => book.id);
assert.deepEqual(recommend(decisions), [], "Exhausted recommendations stay empty instead of repeating dismissed books");
custom.entries = [];
custom.dismissedBookIds = [imported.id];
assert.ok(!recommend(custom).some((pick) => pick.book.id === imported.id));
console.log("Recommendation decisions passed: accept/save, dismiss/replacement, persistence, preference/catalog changes, per-reader exclusions, imported books, and exhaustion.");
