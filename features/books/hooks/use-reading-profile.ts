import { useState } from "react";
import type { Book } from "../catalog";
import { requestJson } from "../client-api";
import {
  defaults,
  normalizeProfile,
  type Entry,
  type Profile,
} from "../recommendations";
const initial: Profile = { preferences: { ...defaults }, entries: [] };

export function useReadingProfile() {
  const [profile, setProfile] = useState<Profile>(initial);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  async function load() {
    setLoadError("");
    try {
      const data = await requestJson<{ profile: Profile }>("/api/profile");
      setProfile(normalizeProfile(data.profile));
      setReady(true);
    } catch (caughtError) {
      setLoadError((caughtError as Error).message);
    }
  }
  async function save(
    next: Profile,
    message = "Your shelf and recommendations are up to date.",
  ) {
    if (!ready || saving) return false;
    setSaving(true);
    setError("");
    try {
      const result = await requestJson<{ profile: Profile }>("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      setProfile(normalizeProfile(result.profile));
      setStatus(message);
      setTimeout(() => setStatus(""), 3500);
      return true;
    } catch (caughtError) {
      setError((caughtError as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  }
  function update(book: Book, patch: Partial<Entry>, message?: string) {
    const existingEntry = profile.entries.find(
      (candidateEntry) => candidateEntry.bookId === book.id,
    );
    const entry: Entry = {
      bookId: book.id,
      status: "saved",
      rating: 0,
      format: profile.preferences.formats[0],
      note: "",
      ...existingEntry,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return save(
      {
        ...profile,
        customBooks: !(profile.customBooks || []).some(
          (candidateBook) => candidateBook.id === book.id,
        )
          ? [...(profile.customBooks || []), book]
          : profile.customBooks,
        entries: [
          ...profile.entries.filter(
            (candidateEntry) => candidateEntry.bookId !== book.id,
          ),
          entry,
        ],
      },
      message,
    );
  }
  return {
    profile,
    setProfile,
    ready,
    loadError,
    saving,
    error,
    setError,
    status,
    load,
    save,
    update,
  };
}
