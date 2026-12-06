import type { Book, Format } from "./catalog";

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
      [...candidates, ...(profile.customBooks || [])].map((book) => [
        book.id,
        book,
      ]),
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

export function normalizeProfile(value: unknown): Profile {
  const data = (
    value && typeof value === "object" ? value : {}
  ) as Partial<Profile>;
  const preferences = (data.preferences || {}) as Partial<Preferences>;
  const allowed: Format[] = ["Paperback", "Ebook", "Audiobook"];
  const formats = Array.isArray(preferences.formats)
    ? preferences.formats.filter((format) => allowed.includes(format))
    : defaults.formats;
  return {
    preferences: {
      ...defaults,
      ...preferences,
      formats: [...new Set(formats.length ? formats : defaults.formats)],
    },
    entries: data.entries || [],
    customBooks: data.customBooks || [],
    dismissedBookIds: Array.isArray(data.dismissedBookIds)
      ? [
          ...new Set(
            data.dismissedBookIds.filter((id) => typeof id === "string"),
          ),
        ]
      : [],
  };
}
