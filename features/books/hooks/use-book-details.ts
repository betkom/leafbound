import type { Dispatch, SetStateAction } from "react";
import { useEffect, useState } from "react";
import type { Book, BookDetails, TrendingCatalog } from "../catalog";
import { requestJson } from "../client-api";
import { type Profile } from "../recommendations";

export function useBookDetails(
  selected: Book | null,
  setSelected: Dispatch<SetStateAction<Book | null>>,
  setTrending: Dispatch<SetStateAction<TrendingCatalog | null>>,
  setSearchResults: Dispatch<SetStateAction<Book[]>>,
  setProfile: Dispatch<SetStateAction<Profile>>,
) {
  const [details, setDetails] = useState<BookDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [detailsRetry, setDetailsRetry] = useState(0);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    let active = true;
    setDetailsLoading(true);
    setDetailsError("");
    requestJson<BookDetails>(
      `/api/books/details?id=${encodeURIComponent(selected.id)}`,
      {
        signal: controller.signal,
      },
    )
      .then((result) => {
        if (!active) return;
        setDetails(result);
        setSelected((current) =>
          current?.id === result.book.id ? result.book : current,
        );
        const replace = (book: Book) =>
          book.id === result.book.id ? result.book : book;
        setTrending((current) =>
          current ? { ...current, books: current.books.map(replace) } : current,
        );
        setSearchResults((current) => current.map(replace));
        setProfile((current) => ({
          ...current,
          customBooks: current.customBooks?.map(replace),
        }));
      })
      .catch((error: Error) => {
        if (active) setDetailsError(error.message);
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [selected?.id, detailsRetry]);
  return {
    details,
    detailsLoading,
    detailsError,
    setDetails,
    setDetailsLoading,
    setDetailsError,
    setDetailsRetry,
  };
}
