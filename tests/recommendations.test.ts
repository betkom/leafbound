import { strict as assert } from "node:assert";
import { catalog } from "../features/books/catalog";
import {
  defaults,
  recommend,
  assess,
  tasteWeights,
  type Profile,
} from "../features/books/recommendations";
const fresh = (): Profile => ({
  preferences: { ...defaults, genres: [], moods: [], avoid: [] },
  entries: [],
});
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
  assess(catalog.find((b) => b.id === "circe")!, p).caution.includes(
    "mythology",
  ),
);
p.entries.push({
  bookId: "hail-mary",
  status: "saved",
  rating: 0,
  format: "Paperback",
  note: "",
  updatedAt: "2026-12-04T00:00:00.000Z",
});
assert.ok(recommend(p).some((x) => x.book.id === "hail-mary"));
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
