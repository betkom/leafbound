import { useEffect, useState } from "react";
import type { Book } from "../catalog";
import { requestJson } from "../client-api";

export function useBookSearch(view: string, query: string) {
  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [searchNotice, setSearchNotice] = useState("");
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (view !== "Discover" || query.trim().length < 2) {
      setSearchResults([]);
      setSearchNotice("");
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = setTimeout(
      () =>
        requestJson<{ books: Book[]; notice?: string }>(
          `/api/books?q=${encodeURIComponent(query)}`,
        )
          .then((data) => {
            if (active) {
              setSearchResults(data.books);
              setSearchNotice(data.notice || "");
            }
          })
          .catch(() => {
            if (active)
              setSearchNotice("Live search is unavailable. Please try again.");
          })
          .finally(() => {
            if (active) setSearching(false);
          }),
      400,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, view]);
  return { searchResults, setSearchResults, searchNotice, searching };
}
