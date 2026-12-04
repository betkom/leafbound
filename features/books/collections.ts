import type { Book } from "./catalog";
// Editorial author list. Do not infer nationality or heritage from a person's name.
const africanAuthors = [
  "Chinua Achebe",
  "Chimamanda Ngozi Adichie",
  "Yaa Gyasi",
  "Ngũgĩ wa Thiong’o",
  "Ngugi wa Thiongo",
  "Ngugi wa Thiong'o",
  "Tsitsi Dangarembga",
  "Maaza Mengiste",
  "Jennifer Nansubuga Makumbi",
  "Trevor Noah",
  "Buchi Emecheta",
  "Bessie Head",
  "Wole Soyinka",
  "Ngugi wa Thiong’o",
  "Ayi Kwei Armah",
  "Naguib Mahfouz",
  "Nadine Gordimer",
  "J. M. Coetzee",
  "Abdulrazak Gurnah",
];
const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .toLowerCase();
export function classifyCollections(
  author: string,
  genre: string,
  subjects = "",
): string[] {
  const known = africanAuthors.some((name) =>
    normalize(author).includes(normalize(name)),
  );
  const fiction = !["Memoir", "Nonfiction"].includes(genre);
  return [
    ...(known ? ["African authors"] : []),
    ...((known && fiction) ||
    /african fiction|african literature/i.test(subjects)
      ? ["African fiction"]
      : []),
  ];
}
export function bookFeatures(book: Book) {
  return [book.genre, ...(book.collections || []), ...book.tags];
}
export function matchesCategory(book: Book, category: string) {
  return (
    category === "All books" ||
    book.genre === category ||
    (book.collections || []).includes(category)
  );
}
