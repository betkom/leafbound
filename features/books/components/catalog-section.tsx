import {
  BookOpen,
  Check,
  ChevronRight,
  X as CloseIcon,
  Headphones,
  Leaf,
  Plus,
  Search,
  Star,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { genres, type Book, type TrendingCatalog } from "../catalog";
import Cover from "../components/book-cover";
import { assess, type Entry, type Profile } from "../recommendations";

type CatalogSectionProps = {
  view: string;
  query: string;
  trending: TrendingCatalog | null;
  profile: Profile;
  setQuery: Dispatch<SetStateAction<string>>;
  shelfTab: string;
  setShelfTab: Dispatch<SetStateAction<string>>;
  genre: string;
  setGenre: Dispatch<SetStateAction<string>>;
  searching: boolean;
  catalogLoading: boolean;
  display: Book[];
  catalogError: string;
  loadCatalog: () => Promise<void>;
  searchNotice: string;
  candidates: Book[];
  openBook: (book: Book, tab?: string) => void;
  busy: boolean;
  update: (
    book: Book,
    patch: Partial<Entry>,
    message?: string,
  ) => Promise<boolean>;
  dismissRecommendation: (book: Book) => Promise<void>;
  ready: boolean;
  setView: Dispatch<SetStateAction<string>>;
};

export default function CatalogSection({
  view,
  query,
  trending,
  profile,
  setQuery,
  shelfTab,
  setShelfTab,
  genre,
  setGenre,
  searching,
  catalogLoading,
  display,
  catalogError,
  loadCatalog,
  searchNotice,
  candidates,
  openBook,
  busy,
  update,
  dismissRecommendation,
  ready,
  setView,
}: CatalogSectionProps) {
  return (
    <section className="catalog-section">
      <div className="section-heading">
        <div>
          <h2>
            {view === "My shelf"
              ? "Your collection"
              : query
                ? "Your discoveries"
                : trending?.stale
                  ? "Trending books"
                  : "Trending today"}
          </h2>
          <p>
            {view === "My shelf"
              ? `${profile.entries.length} ${profile.entries.length === 1 ? "book" : "books"} in your corner of the world.`
              : "Popular on Open Library, ordered for your taste."}
          </p>
        </div>
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search books, authors, or moods"
            value={query}
            onChange={(inputEvent) => setQuery(inputEvent.target.value)}
            placeholder="Search books, authors, moods…"
          />
          {query && (
            <button aria-label="Clear search" onClick={() => setQuery("")}>
              <CloseIcon size={15} />
            </button>
          )}
        </label>
      </div>
      <div className="filter-row">
        {view === "My shelf"
          ? ["All", "Saved", "Reading", "Finished"].map((tab) => (
              <button
                key={tab}
                className={`filter ${shelfTab === tab ? "selected" : ""}`}
                aria-pressed={shelfTab === tab}
                onClick={() => setShelfTab(tab)}
              >
                {tab}
              </button>
            ))
          : ["All books", ...genres.slice(0, 3)].map((selectedGenre) => (
              <button
                key={selectedGenre}
                className={`filter ${genre === selectedGenre ? "selected" : ""}`}
                aria-pressed={genre === selectedGenre}
                onClick={() => setGenre(selectedGenre)}
              >
                {selectedGenre}
              </button>
            ))}
        {view !== "My shelf" && (
          <select
            aria-label="More genres"
            value={
              [
                "Fantasy",
                "Mystery",
                "Memoir",
                "Romance",
                "Nonfiction",
              ].includes(genre)
                ? genre
                : ""
            }
            onChange={(inputEvent) =>
              setGenre(inputEvent.target.value || "All books")
            }
          >
            <option value="">More genres</option>
            <option>Fantasy</option>
            <option>Mystery</option>
            <option>Memoir</option>
            <option>Nonfiction</option>
            <option>Romance</option>
          </select>
        )}
        <span className="result-count">
          {searching || (view === "Discover" && catalogLoading)
            ? searching
              ? "Searching…"
              : "Loading trending books…"
            : `${display.length} ${display.length === 1 ? "book" : "books"}`}
        </span>
      </div>
      {view === "Discover" && !query && (
        <div className="search-notice" role="status">
          {trending && (
            <p>
              <a
                href={trending.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Library · Global daily trending
              </a>
              {trending.fetchedAt &&
                ` · Retrieved ${new Date(trending.fetchedAt).toLocaleString()}`}
            </p>
          )}
          {(catalogError || trending?.notice) && (
            <p>{catalogError || trending?.notice}</p>
          )}
          {(catalogError || trending?.stale) && (
            <button disabled={catalogLoading} onClick={loadCatalog}>
              Try again
            </button>
          )}
        </div>
      )}
      {searchNotice && (
        <p className="search-notice" role="status">
          {searchNotice}
        </p>
      )}
      <div className="book-grid">
        {display.map((book) => {
          const fit = assess(book, profile, candidates),
            entry = profile.entries.find(
              (candidateEntry) => candidateEntry.bookId === book.id,
            );
          return (
            <article className="book-card" key={book.id}>
              <div className="book-art">
                <button
                  className="cover-button"
                  onClick={() => openBook(book)}
                  aria-label={`Explore ${book.title}`}
                >
                  <Cover book={book} />
                </button>
                <button
                  className={`save-book ${entry ? "is-saved" : ""}`}
                  disabled={busy}
                  aria-label={
                    entry
                      ? `${book.title} is on your shelf`
                      : `Save ${book.title}`
                  }
                  onClick={() =>
                    update(book, { status: entry?.status || "saved" })
                  }
                >
                  {entry ? <Check size={17} /> : <Plus size={17} />}
                </button>
              </div>
              <div className="book-meta">
                <span>{book.genre}</span>
                {entry?.rating ? (
                  <span className="card-stars">
                    <Star size={12} fill="currentColor" />
                    {entry.rating}
                  </span>
                ) : (
                  <span className="format-icons">
                    <BookOpen size={13} />
                    <Headphones size={13} />
                  </span>
                )}
              </div>
              <button className="book-title" onClick={() => openBook(book)}>
                {book.title}
              </button>
              <p className="book-author">{book.author}</p>
              <p className="book-match">
                <Leaf size={13} />
                {entry
                  ? entry.status[0].toUpperCase() + entry.status.slice(1)
                  : fit.positive.length
                    ? `For your ${fit.positive[0].toLowerCase()} side`
                    : "A fresh discovery"}
              </p>
              {view === "Discover" && query.trim().length < 2 && (
                <div className="recommendation-actions">
                  <button
                    className="button secondary"
                    disabled={busy}
                    aria-label={`Accept ${book.title} and save to my shelf`}
                    onClick={() =>
                      update(
                        book,
                        { status: "saved" },
                        `${book.title} accepted and added to your shelf.`,
                      )
                    }
                  >
                    <Check size={15} /> Accept
                  </button>
                  <button
                    className="button secondary"
                    disabled={busy}
                    aria-label={`Dismiss ${book.title} recommendation`}
                    onClick={() => dismissRecommendation(book)}
                  >
                    <CloseIcon size={15} /> Dismiss
                  </button>
                </div>
              )}
              <button
                className="compare-link"
                onClick={() => openBook(book, "Compare formats")}
              >
                Compare formats
                <ChevronRight size={14} />
              </button>
            </article>
          );
        })}
      </div>
      {display.length === 0 &&
        ready &&
        !searching &&
        !(view === "Discover" && catalogLoading) && (
          <div className="empty-state">
            <BookOpen size={34} />
            <h3>
              {view === "My shelf"
                ? "A good story starts here."
                : !query && genre === "All books" && candidates.length > 0
                  ? "You’re all caught up."
                  : "No books found just yet."}
            </h3>
            <p>
              {view === "My shelf"
                ? "Save a book from Discover to start your collection."
                : !query && genre === "All books" && candidates.length > 0
                  ? "You’ve accepted or dismissed every current pick. Search for another book or check back for fresh recommendations."
                  : "Try another title, author, mood, or genre."}
            </p>
            <button
              className="button primary"
              onClick={() => {
                if (
                  view === "Discover" &&
                  !query &&
                  genre === "All books" &&
                  candidates.length > 0
                ) {
                  loadCatalog();
                  return;
                }
                setQuery("");
                setGenre("All books");
                setShelfTab("All");
                if (view === "My shelf") setView("Discover");
              }}
            >
              {view === "My shelf"
                ? "Discover books"
                : !query && genre === "All books" && candidates.length > 0
                  ? "Check for new picks"
                  : "Clear filters"}
            </button>
          </div>
        )}
    </section>
  );
}
