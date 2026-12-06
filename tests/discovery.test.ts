import assert from "node:assert/strict";
import { selectVisibleBooks } from "../features/books/discovery";
import {
  defaults,
  recommend,
  type Profile,
} from "../features/books/recommendations";
import { catalog } from "./fixtures/catalog";

const profile: Profile = { preferences: { ...defaults }, entries: [] };
const selection = {
  ready: true,
  view: "Discover",
  library: catalog,
  profile,
  shelfTab: "All",
  query: "",
  searchResults: [],
  recommended: recommend(profile, "", catalog),
  genre: "All books",
};
assert.deepEqual(selectVisibleBooks(selection), catalog);
assert.deepEqual(selectVisibleBooks({ ...selection, ready: false }), []);
assert.deepEqual(selectVisibleBooks({ ...selection, genre: "Fantasy" }), [
  catalog[2],
]);
const shelfProfile: Profile = {
  ...profile,
  entries: [
    {
      bookId: catalog[1].id,
      status: "reading",
      rating: 0,
      format: "Paperback",
      note: "",
      updatedAt: "2026-12-04T12:00:00.000Z",
    },
  ],
};
assert.deepEqual(
  selectVisibleBooks({ ...selection, view: "My shelf", profile: shelfProfile }),
  [catalog[1]],
);
assert.deepEqual(
  selectVisibleBooks({
    ...selection,
    view: "My shelf",
    profile: shelfProfile,
    shelfTab: "Saved",
  }),
  [],
);
const duplicateEdition = { ...catalog[0], id: "google-duplicate" };
const importedBook = { ...catalog[2], id: "google-new-discovery", isbn: "" };
assert.deepEqual(
  selectVisibleBooks({
    ...selection,
    query: "Circe",
    searchResults: [duplicateEdition, importedBook],
  }),
  [catalog[2], importedBook],
);
const dismissedProfile = { ...profile, dismissedBookIds: [catalog[0].id] };
assert.ok(
  !selectVisibleBooks({
    ...selection,
    recommended: recommend(dismissedProfile, "", catalog),
  }).some((book) => book.id === catalog[0].id),
);
console.log(
  "Discovery selection checks passed: readiness, recommendation order, genre, shelf status, search deduplication, and dismissed books.",
);
