"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Search,
  Sparkles,
  Plus,
  Check,
  X,
  Headphones,
  Tablet,
  Star,
  ChevronRight,
  MessageCircle,
  Send,
  Leaf,
  Heart,
  ExternalLink,
  LoaderCircle,
  Trash2,
  Download,
  LogOut,
  CheckCircle2,
} from "lucide-react";
import {
  genres,
  type TrendingCatalog,
  type BookDetails,
  type Book,
  type Format,
} from "./catalog";
import {
  defaults,
  recommend,
  assess,
  tasteWeights,
  allBooks,
  normalizeProfile,
  type Profile,
  type Entry,
} from "./recommendations";
import { matchesCategory } from "./collections";
import StoryWorld from "./story-world";
const moods = [
  "hopeful",
  "reflective",
  "fast-paced",
  "cozy",
  "emotional",
  "lyrical",
  "science",
  "adventure",
];
const formats: Format[] = ["Paperback", "Ebook", "Audiobook"];
const initial: Profile = { preferences: { ...defaults }, entries: [] };
type Offer = {
  retailer: string;
  format: Format;
  amount: number;
  currency: string;
  url: string;
  shipping?: number;
};
type PriceResult = {
  offers: Offer[];
  currency: string;
  checkedAt: string;
  errors: string[];
  retailerFeedConnected: boolean;
};
type Message = {
  role: "user" | "assistant";
  content: string;
  books?: string[];
  mode?: string;
};
function Cover({ book, className = "" }: { book: Book; className?: string }) {
  const [failed, setFailed] = useState(false);
  const cover = book.coverId
    ? `https://covers.openlibrary.org/b/id/${book.coverId}-L.jpg?default=false`
    : book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg?default=false`
      : undefined;
  return (
    <div className={`cover ${className}`} style={{ background: book.color }}>
      {cover && !failed ? (
        <img
          src={cover}
          alt={`${book.title} cover`}
          onError={() => setFailed(true)}
          loading="lazy"
        />
      ) : (
        <div className="cover-fallback">
          <span>{book.author}</span>
          <strong>{book.title}</strong>
          <BookOpen />
        </div>
      )}
    </div>
  );
}
function FormatIcon({ format }: { format: Format }) {
  return format === "Audiobook" ? (
    <Headphones size={16} />
  ) : format === "Ebook" ? (
    <Tablet size={16} />
  ) : (
    <BookOpen size={16} />
  );
}
async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(url, options);
  const d = (await r.json()) as { error?: string };
  if (!r.ok) throw Error(d.error || "Something went wrong. Please try again.");
  return d as T;
}
export default function BookApp({ name }: { name: string }) {
  const [profile, setProfile] = useState<Profile>(initial),
    [ready, setReady] = useState(false),
    [loadError, setLoadError] = useState(""),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [trending, setTrending] = useState<TrendingCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [details, setDetails] = useState<BookDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [detailsRetry, setDetailsRetry] = useState(0);
  async function loadCatalog() {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      setTrending(await api<TrendingCatalog>("/api/catalog"));
    } catch (e) {
      setCatalogError((e as Error).message);
      setTrending((previous) =>
        previous ? { ...previous, stale: true } : null,
      );
    } finally {
      setCatalogLoading(false);
    }
  }
  const [searchResults, setSearchResults] = useState<Book[]>([]),
    [searchNotice, setSearchNotice] = useState(""),
    [searching, setSearching] = useState(false);
  const [view, setView] = useState("Discover"),
    [query, setQuery] = useState(""),
    [genre, setGenre] = useState("All books"),
    [selected, setSelected] = useState<Book | null>(null),
    [chat, setChat] = useState(false),
    [aiAvailable, setAiAvailable] = useState(false),
    [modalTab, setModalTab] = useState("About the book"),
    [offerFormat, setOfferFormat] = useState<Format>("Paperback"),
    [prices, setPrices] = useState<PriceResult | null>(null),
    [priceLoading, setPriceLoading] = useState(false),
    [priceError, setPriceError] = useState(""),
    [shelfTab, setShelfTab] = useState("All"),
    [status, setStatus] = useState("");
  const [messages, setMessages] = useState<Message[]>([
      {
        role: "assistant",
        content:
          "Hi, I’m Leaf. Tell me what you’re in the mood for, or ask whether a particular book is right for you. Your ratings and preferences help me choose.",
      },
    ]),
    [message, setMessage] = useState(""),
    [thinking, setThinking] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null),
    selectedBefore = useRef<HTMLElement | null>(null);
  async function load() {
    setLoadError("");
    try {
      const d = await api<{ profile: Profile }>("/api/profile");
      setProfile(normalizeProfile(d.profile));
      setReady(true);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }
  useEffect(() => {
    load();
    loadCatalog();
    const refresh = setInterval(loadCatalog, 60 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") loadCatalog();
    };
    document.addEventListener("visibilitychange", onVisible);
    api<{ aiAvailable: boolean }>("/api/agent")
      .then((d) => setAiAvailable(d.aiAvailable))
      .catch(() => {});
    return () => {
      clearInterval(refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, thinking]);
  useEffect(() => {
    if (!selected && !chat) return;
    selectedBefore.current = document.activeElement as HTMLElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(
      () =>
        document.querySelector<HTMLElement>("[data-dialog] button")?.focus(),
      0,
    );
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(null);
        setChat(false);
      }
      if (e.key === "Tab") {
        const nodes = Array.from(
          document.querySelectorAll<HTMLElement>(
            "[data-dialog] button, [data-dialog] a, [data-dialog] input, [data-dialog] select, [data-dialog] textarea",
          ),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (!nodes.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = before;
      document.removeEventListener("keydown", key);
      selectedBefore.current?.focus();
    };
  }, [!!selected, chat]);
  async function save(
    next: Profile,
    message = "Your shelf and recommendations are up to date.",
  ) {
    if (!ready || saving) return false;
    setSaving(true);
    setError("");
    try {
      const result = await api<{ profile: Profile }>("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      setProfile(normalizeProfile(result.profile));
      setStatus(message);
      setTimeout(() => setStatus(""), 3500);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  }
  function update(book: Book, patch: Partial<Entry>, message?: string) {
    const old = profile.entries.find((e) => e.bookId === book.id);
    const entry: Entry = {
      bookId: book.id,
      status: "saved",
      rating: 0,
      format: profile.preferences.formats[0],
      note: "",
      ...old,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return save({
      ...profile,
      customBooks: !(profile.customBooks || []).some((b) => b.id === book.id)
        ? [...(profile.customBooks || []), book]
        : profile.customBooks,
      entries: [...profile.entries.filter((e) => e.bookId !== book.id), entry],
    }, message);
  }
  async function dismissRecommendation(book: Book) {
    const saved = await save(
      {
        ...profile,
        dismissedBookIds: [...new Set([...(profile.dismissedBookIds || []), book.id])],
      },
      `${book.title} dismissed. It won’t be recommended again.`,
    );
    if (saved && selected?.id === book.id) setSelected(null);
  }
  const candidates = trending?.books || [];
  const library = useMemo(
    () => allBooks(profile, candidates),
    [profile, trending],
  );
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
        api<{ books: Book[]; notice?: string }>(
          `/api/books?q=${encodeURIComponent(query)}`,
        )
          .then((d) => {
            if (active) {
              setSearchResults(d.books);
              setSearchNotice(d.notice || "");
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
  const recommended = useMemo(
    () => recommend(profile, "", candidates),
    [profile, trending],
  );
  const display = useMemo(() => {
    if (!ready) return [];
    const source =
      view === "My shelf"
        ? library.filter((b) =>
            profile.entries.some(
              (e) =>
                e.bookId === b.id &&
                (shelfTab === "All" || e.status === shelfTab.toLowerCase()),
            ),
          )
        : query.trim().length >= 2
          ? [
              ...library.filter((b) =>
                `${b.title} ${b.author} ${b.genre}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ),
              ...searchResults.filter(
                (b) =>
                  !library.some(
                    (x) => x.id === b.id || (b.isbn && x.isbn === b.isbn),
                  ),
              ),
            ]
          : recommended.map((r) => r.book);
    return source.filter(
      (b) =>
        matchesCategory(b, genre) &&
        ((view === "Discover" && searchResults.some((x) => x.id === b.id)) ||
          `${b.title} ${b.author} ${b.genre} ${(b.subjects || []).join(" ")} ${(b.collections || []).join(" ")} ${b.tags.join(" ")}`
            .toLowerCase()
            .includes(query.toLowerCase())),
    );
  }, [
    ready,
    profile,
    recommended,
    view,
    query,
    genre,
    shelfTab,
    library,
    searchResults,
  ]);
  const rated = profile.entries.filter((e) => e.rating > 0),
    finished = profile.entries.filter((e) => e.status === "finished");
  const featured = recommended[0]?.book;
  const featuredFit = featured ? assess(featured, profile, candidates) : null;
  const weights = tasteWeights(profile, candidates);
  const traits = Object.entries(weights)
    .filter(([, n]) => n > 0.3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  function openBook(book: Book, tab = "About the book") {
    setSelected(book);
    setDetails(null);
    setDetailsLoading(true);
    setDetailsError("");
    setModalTab(tab);
    setPrices(null);
    setPriceError("");
    setOfferFormat(profile.preferences.formats[0]);
  }
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    let active = true;
    setDetailsLoading(true);
    setDetailsError("");
    api<BookDetails>(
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
  useEffect(() => {
    if (!selected || modalTab !== "Compare formats") return;
    let active = true;
    setPriceLoading(true);
    setPrices(null);
    setPriceError("");
    api<PriceResult>(
      `/api/offers?id=${selected.id}&country=${profile.preferences.country}`,
    )
      .then((d) => {
        if (active) setPrices(d);
      })
      .catch((e) => {
        if (active) setPriceError(e.message);
      })
      .finally(() => {
        if (active) setPriceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    selected?.id,
    modalTab,
    profile.preferences.country,
    profile.customBooks?.length,
  ]);
  async function ask(text = message) {
    if (!text.trim() || thinking || !ready) return;
    const history = messages
      .filter((_, i) => i > 0)
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: text }]);
    setMessage("");
    setThinking(true);
    try {
      const d = await api<{
        answer: string;
        books: string[];
        mode: string;
        notice?: string;
      }>("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: d.answer + (d.notice ? `\n\n${d.notice}` : ""),
          books: d.books,
          mode: d.mode,
        },
      ]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: (e as Error).message },
      ]);
    } finally {
      setThinking(false);
    }
  }
  const busy = !ready || saving;
  return (
    <div className="app-shell">
      <header className="sidebar">
        <a href="/" className="brand">
          leafbound.
        </a>
        <nav aria-label="Main navigation">
          {["Discover", "My shelf", "My taste"].map((item) => (
            <button
              key={item}
              className={`nav-item ${view === item ? "active" : ""}`}
              aria-current={view === item ? "page" : undefined}
              onClick={() => {
                setView(item);
                setQuery("");
                setGenre("All books");
              }}
            >
              {item}
              {item === "My shelf" && profile.entries.length > 0 && (
                <span className="nav-count">{profile.entries.length}</span>
              )}
            </button>
          ))}
          <button className="nav-item ask-nav" onClick={() => setChat(true)}>
            Ask Leaf
          </button>
        </nav>
        <div className="profile-nav">
          <button
            className="profile-name"
            onClick={() => setView("My taste")}
            aria-label="Open your taste preferences"
          >
            Hello, {name}
          </button>
          <a
            href="/"
            aria-label="Sign out"
            onClick={async (e) => {
              e.preventDefault();
              await fetch("/api/logout", { method: "POST" });
              location.reload();
            }}
          >
            <LogOut size={17} />
          </a>
        </div>
      </header>
      <div className="main-shell">
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {view === "Discover"
                  ? "LESS SEARCHING. MORE READING."
                  : view === "My shelf"
                    ? "THE STORIES YOU KEEP"
                    : "A TASTE THAT’S ALL YOURS"}
              </div>
              <h1>
                {view === "Discover"
                  ? "Your next good book."
                  : view === "My shelf"
                    ? "A shelf full of stories."
                    : "Your kind of story."}
              </h1>
              <p>
                {view === "Discover"
                  ? `A few thoughtful picks for you, ${name}. Find a story worth getting lost in.`
                  : view === "My shelf"
                    ? "Your reading, listening, and someday pile, all in one place."
                    : "Tell Leaf what you love. Your recommendations will grow with you."}
              </p>
            </div>
          </div>
          {loadError && (
            <div className="alert" role="alert">
              {loadError}
              <button onClick={load}>Try again</button>
            </div>
          )}
          {error && (
            <div className="alert" role="alert">
              {error}
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}
          {!ready && !loadError && (
            <div className="loading-state">
              <LoaderCircle className="spin" size={20} />
              Finding your reading corner…
            </div>
          )}
          {view === "Discover" && (
            <>
              {ready && featured && featuredFit && (
                <section className="featured" aria-label="Your featured book">
                  <div className="feature-copy">
                    <div className="feature-label">
                      <Sparkles size={16} />
                      {rated.length || profile.preferences.genres.length
                        ? "PICKED FOR YOUR TASTE"
                        : "TRENDING ON OPEN LIBRARY"}
                    </div>
                    <h2>{featured.title}</h2>
                    <p className="feature-author">by {featured.author}</p>
                    <p className="feature-description">
                      {featured.description ||
                        "Open this book to explore its synopsis and subjects."}
                    </p>
                    <div className="feature-reason">
                      <span>
                        <Leaf size={16} />
                        {featuredFit.verdict}
                      </span>
                      <p>
                        {featuredFit.positive.length
                          ? featuredFit.reason
                          : "A little adventure, a little discovery. Tell us what you love to make these picks your own."}
                      </p>
                    </div>
                    <div className="feature-actions">
                      <button
                        className="button primary"
                        disabled={busy}
                        aria-label={`Accept ${featured.title} and save to my shelf`}
                        onClick={() => update(
                          featured,
                          { status: "saved" },
                          `${featured.title} accepted and added to your shelf.`,
                        )}
                      >
                        <Check size={17} />
                        Accept &amp; save
                      </button>
                      <button
                        className="button secondary"
                        disabled={busy}
                        aria-label={`Dismiss ${featured.title} recommendation`}
                        onClick={() => dismissRecommendation(featured)}
                      >
                        <X size={17} />
                        Dismiss
                      </button>
                      <button
                        className="button feature-save"
                        onClick={() => openBook(featured)}
                      >
                        Explore this book
                      </button>
                    </div>
                  </div>
                  <div className="feature-art">
                    <StoryWorld className="feature-world" caption={false} />

                    <div className="feature-cover-wrap">
                      <Cover
                        key={featured.id}
                        book={featured}
                        className="hero-cover"
                      />
                    </div>
                    <div className="feature-art-caption">
                      <span>One more</span>
                      <span>chapter.</span>
                    </div>
                  </div>
                </section>
              )}
              <section className="taste-strip">
                <span className="taste-strip-icon">
                  <Sparkles size={20} />
                </span>
                <div>
                  <strong>
                    {rated.length
                      ? `Your taste, shaped by ${rated.length} ${rated.length === 1 ? "rating" : "ratings"}`
                      : "Good recommendations start with you."}
                  </strong>
                  <p>
                    {rated.length
                      ? "Every rating helps Leaf find more of what you love."
                      : "Pick a few favourite genres or rate a book you’ve read."}
                  </p>
                </div>
                <button onClick={() => setView("My taste")}>
                  {rated.length ? "Refine your taste" : "Make it personal"}
                  <ChevronRight size={17} />
                </button>
              </section>
            </>
          )}
          {view !== "My taste" && (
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
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search books, authors, moods…"
                  />
                  {query && (
                    <button
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
                    >
                      <X size={15} />
                    </button>
                  )}
                </label>
              </div>
              <div className="filter-row">
                {view === "My shelf"
                  ? ["All", "Saved", "Reading", "Finished"].map((t) => (
                      <button
                        key={t}
                        className={`filter ${shelfTab === t ? "selected" : ""}`}
                        aria-pressed={shelfTab === t}
                        onClick={() => setShelfTab(t)}
                      >
                        {t}
                      </button>
                    ))
                  : ["All books", ...genres.slice(0, 3)].map((g) => (
                      <button
                        key={g}
                        className={`filter ${genre === g ? "selected" : ""}`}
                        aria-pressed={genre === g}
                        onClick={() => setGenre(g)}
                      >
                        {g}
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
                    onChange={(e) => setGenre(e.target.value || "All books")}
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
                {display.map((b) => {
                  const fit = assess(b, profile, candidates),
                    entry = profile.entries.find((e) => e.bookId === b.id);
                  return (
                    <article className="book-card" key={b.id}>
                      <div className="book-art">
                        <button
                          className="cover-button"
                          onClick={() => openBook(b)}
                          aria-label={`Explore ${b.title}`}
                        >
                          <Cover book={b} />
                        </button>
                        <button
                          className={`save-book ${entry ? "is-saved" : ""}`}
                          disabled={busy}
                          aria-label={
                            entry
                              ? `${b.title} is on your shelf`
                              : `Save ${b.title}`
                          }
                          onClick={() =>
                            update(b, { status: entry?.status || "saved" })
                          }
                        >
                          {entry ? <Check size={17} /> : <Plus size={17} />}
                        </button>
                      </div>
                      <div className="book-meta">
                        <span>{b.genre}</span>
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
                      <button
                        className="book-title"
                        onClick={() => openBook(b)}
                      >
                        {b.title}
                      </button>
                      <p className="book-author">{b.author}</p>
                      <p className="book-match">
                        <Leaf size={13} />
                        {entry
                          ? entry.status[0].toUpperCase() +
                            entry.status.slice(1)
                          : fit.positive.length
                            ? `For your ${fit.positive[0].toLowerCase()} side`
                            : "A fresh discovery"}
                      </p>
                      {view === "Discover" && query.trim().length < 2 && (
                        <div className="recommendation-actions">
                          <button
                            className="button secondary"
                            disabled={busy}
                            aria-label={`Accept ${b.title} and save to my shelf`}
                            onClick={() => update(
                              b,
                              { status: "saved" },
                              `${b.title} accepted and added to your shelf.`,
                            )}
                          >
                            <Check size={15} /> Accept
                          </button>
                          <button
                            className="button secondary"
                            disabled={busy}
                            aria-label={`Dismiss ${b.title} recommendation`}
                            onClick={() => dismissRecommendation(b)}
                          >
                            <X size={15} /> Dismiss
                          </button>
                        </div>
                      )}
                      <button
                        className="compare-link"
                        onClick={() => openBook(b, "Compare formats")}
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
                        if (view === "Discover" && !query && genre === "All books" && candidates.length > 0) {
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
          )}
          {view === "My taste" && (
            <div className="taste-layout">
              <div className="preferences">
                <section className="settings-section">
                  <h2>Your favourite genres</h2>
                  <p>
                    Choose the genres you reach for. You can change these
                    anytime.
                  </p>
                  <div className="choice-grid">
                    {genres.map((g) => (
                      <button
                        disabled={busy}
                        key={g}
                        className={`choice ${profile.preferences.genres.includes(g) ? "chosen" : ""}`}
                        aria-pressed={profile.preferences.genres.includes(g)}
                        onClick={() =>
                          save({
                            ...profile,
                            preferences: {
                              ...profile.preferences,
                              genres: profile.preferences.genres.includes(g)
                                ? profile.preferences.genres.filter(
                                    (x) => x !== g,
                                  )
                                : [...profile.preferences.genres, g],
                            },
                          })
                        }
                      >
                        {g}
                        {profile.preferences.genres.includes(g) && (
                          <Check size={16} />
                        )}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="settings-section">
                  <h2>How do you want a book to feel?</h2>
                  <p>A mood is a good place to start.</p>
                  <div className="choice-grid">
                    {moods.map((m) => (
                      <button
                        disabled={busy}
                        key={m}
                        className={`choice ${profile.preferences.moods.includes(m) ? "chosen" : ""}`}
                        aria-pressed={profile.preferences.moods.includes(m)}
                        onClick={() =>
                          save({
                            ...profile,
                            preferences: {
                              ...profile.preferences,
                              moods: profile.preferences.moods.includes(m)
                                ? profile.preferences.moods.filter(
                                    (x) => x !== m,
                                  )
                                : [...profile.preferences.moods, m],
                            },
                          })
                        }
                      >
                        {m[0].toUpperCase() + m.slice(1)}
                        {profile.preferences.moods.includes(m) && (
                          <Check size={16} />
                        )}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="settings-section">
                  <h2>A few things you’d rather skip</h2>
                  <div className="choice-grid">
                    {[
                      "dark",
                      "emotional",
                      "slow",
                      "mythology",
                      "psychological",
                    ].map((m) => (
                      <button
                        disabled={busy}
                        key={m}
                        className={`choice ${profile.preferences.avoid.includes(m) ? "chosen" : ""}`}
                        aria-pressed={profile.preferences.avoid.includes(m)}
                        onClick={() =>
                          save({
                            ...profile,
                            preferences: {
                              ...profile.preferences,
                              avoid: profile.preferences.avoid.includes(m)
                                ? profile.preferences.avoid.filter(
                                    (x) => x !== m,
                                  )
                                : [...profile.preferences.avoid, m],
                            },
                          })
                        }
                      >
                        {m[0].toUpperCase() + m.slice(1)}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="settings-section">
                  <h2>Make yourself comfortable</h2>
                  <fieldset className="format-preferences">
                    <legend>Your preferred formats</legend>
                    <p>Choose all the ways you enjoy a book.</p>
                    <div className="choice-grid">
                      {formats.map((f) => (
                        <label
                          className={`format-choice ${profile.preferences.formats.includes(f) ? "chosen" : ""}`}
                          key={f}
                        >
                          <input
                            type="checkbox"
                            checked={profile.preferences.formats.includes(f)}
                            disabled={
                              busy ||
                              (profile.preferences.formats.length === 1 &&
                                profile.preferences.formats.includes(f))
                            }
                            onChange={() =>
                              save({
                                ...profile,
                                preferences: {
                                  ...profile.preferences,
                                  formats: profile.preferences.formats.includes(
                                    f,
                                  )
                                    ? profile.preferences.formats.filter(
                                        (x) => x !== f,
                                      )
                                    : [...profile.preferences.formats, f],
                                },
                              })
                            }
                          />
                          <FormatIcon format={f} />
                          {f}
                        </label>
                      ))}
                    </div>
                    <small>Keep at least one format selected.</small>
                  </fieldset>
                  <label className="field-label">
                    Bookshop region
                    <select
                      disabled={busy}
                      value={profile.preferences.country}
                      onChange={(e) =>
                        save({
                          ...profile,
                          preferences: {
                            ...profile.preferences,
                            country: e.target.value as "CA" | "US" | "GB",
                          },
                        })
                      }
                    >
                      <option value="CA">Canada · CAD</option>
                      <option value="US">United States · USD</option>
                      <option value="GB">United Kingdom · GBP</option>
                    </select>
                  </label>
                </section>
                <section className="settings-section">
                  <h2>Your data, your choice</h2>
                  <p>
                    Your ratings and preferences are saved to your signed-in
                    account. Personalization learns from this history; it does
                    not train a language model.
                  </p>
                  <label className="consent">
                    <input
                      type="checkbox"
                      disabled={busy || !aiAvailable}
                      checked={profile.preferences.aiConsent}
                      onChange={(e) =>
                        save({
                          ...profile,
                          preferences: {
                            ...profile.preferences,
                            aiConsent: e.target.checked,
                          },
                        })
                      }
                    />
                    <span>
                      Use AI conversations with Leaf
                      <small>
                        {aiAvailable
                          ? "When you ask Leaf, your preferences, ratings, notes, and recent conversation are sent to the configured AI provider to answer. Choose a local model to keep this processing on your own server."
                          : "AI conversations need a configured model. Personalized recommendations already work with your ratings."}
                      </small>
                    </span>
                  </label>
                  <button
                    className="button secondary"
                    disabled={!ready}
                    onClick={() => {
                      const blob = new Blob(
                        [JSON.stringify(profile, null, 2)],
                        { type: "application/json" },
                      );
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob);
                      a.download = "leafbound-reading-profile.json";
                      a.click();
                      URL.revokeObjectURL(a.href);
                    }}
                  >
                    <Download size={16} />
                    Export my reading profile
                  </button>
                  <label className="button secondary import-profile">
                    Import reading profile
                    <input
                      type="file"
                      accept="application/json,.json"
                      disabled={busy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          if (file.size > 1500000)
                            throw Error(
                              "Choose a reading profile smaller than 1.5 MB.",
                            );
                          await save(
                            normalizeProfile(JSON.parse(await file.text())),
                          );
                        } catch {
                          setError(
                            "This reading profile could not be imported. Choose a valid Leafbound profile export.",
                          );
                        } finally {
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </section>
              </div>
              <aside className="taste-summary">
                <span className="summary-icon">
                  <Leaf size={28} />
                </span>
                <h2>Your reading fingerprint</h2>
                <p>
                  {traits.length
                    ? "The threads running through your favourite stories."
                    : "A blank page, full of possibility. Your fingerprint grows as you rate books."}
                </p>
                <div className="trait-tags">
                  {traits.map(([t]) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="summary-stats">
                  <div>
                    <strong>{rated.length}</strong>
                    <span>{rated.length === 1 ? "book" : "books"} rated</span>
                  </div>
                  <div>
                    <strong>{finished.length}</strong>
                    <span>
                      {finished.length === 1 ? "book" : "books"} finished
                    </span>
                  </div>
                </div>
                <p className="summary-tip">
                  <Heart size={16} />
                  Loved it or left it? Both help Leaf get to know you.
                </p>
                <button
                  className="button primary"
                  onClick={() => setView("My shelf")}
                >
                  Rate a book on your shelf
                </button>
              </aside>
            </div>
          )}
          <footer>
            <div className="footer-brand">
              <BookOpen size={16} />A good book changes everything.
            </div>
            <span>Thoughtful picks. Your own pace.</span>
          </footer>
        </main>
      </div>
      {status && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {status}
        </div>
      )}
      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <section
            data-dialog
            className="book-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="dialog-close icon-button"
              onClick={() => setSelected(null)}
              aria-label="Close book details"
            >
              <X />
            </button>
            <div className="dialog-head">
              <Cover key={selected.id} book={selected} />
              <div>
                <span className="genre-label">{selected.genre}</span>
                <h2>{selected.title}</h2>
                <p>by {selected.author}</p>
                <span className="book-facts">
                  {selected.year || "Publication date unavailable"}
                  {selected.pages ? ` · ${selected.pages} pages` : ""}
                </span>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    update(selected, {
                      status:
                        profile.entries.find((e) => e.bookId === selected.id)
                          ?.status || "saved",
                    })
                  }
                >
                  {profile.entries.some((e) => e.bookId === selected.id) ? (
                    <Check size={16} />
                  ) : (
                    <Plus size={16} />
                  )}{" "}
                  {profile.entries.some((e) => e.bookId === selected.id)
                    ? "On your shelf"
                    : "Save to my shelf"}
                </button>
                {recommended.some((pick) => pick.book.id === selected.id) && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    aria-label={`Dismiss ${selected.title} recommendation`}
                    onClick={() => dismissRecommendation(selected)}
                  >
                    <X size={16} /> Dismiss recommendation
                  </button>
                )}
              </div>
            </div>
            <div className="dialog-tabs">
              {["About the book", "Compare formats", "My reading"].map((t) => (
                <button
                  key={t}
                  className={modalTab === t ? "active" : ""}
                  onClick={() => setModalTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="dialog-body">
              {error && (
                <div className="alert" role="alert">
                  {error}
                </div>
              )}
              {modalTab === "About the book" && (
                <>
                  {detailsLoading && <p role="status">Loading book details…</p>}
                  <p className="synopsis">
                    {selected.description ||
                      (detailsLoading
                        ? ""
                        : "A synopsis is not available from the catalog sources for this book.")}
                  </p>
                  {(detailsError || details?.notice) && (
                    <p role="status">{detailsError || details?.notice}</p>
                  )}
                  {(detailsError || details?.stale || details?.notice) && (
                    <button
                      className="button secondary"
                      disabled={detailsLoading}
                      onClick={() => setDetailsRetry((value) => value + 1)}
                    >
                      Try book details again
                    </button>
                  )}
                  {details?.sources.length ? (
                    <p className="search-notice">
                      {details.sources.map((source, index) => (
                        <span key={source.url}>
                          {index > 0 && " · "}
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {source.name}
                          </a>
                        </span>
                      ))}
                      {details.fetchedAt &&
                        ` · ${details.stale ? "Last updated" : "Updated"} ${new Date(details.fetchedAt).toLocaleDateString()}`}
                    </p>
                  ) : null}
                  <div className="fit-card">
                    <h3>
                      <Sparkles size={18} />
                      {assess(selected, profile, candidates).verdict}
                    </h3>
                    <p>{assess(selected, profile, candidates).reason}</p>
                    <span>{assess(selected, profile, candidates).caution}</span>
                  </div>
                  <h3>Subjects and themes</h3>
                  <div className="trait-tags">
                    {[
                      ...new Set([
                        ...(selected.subjects || []),
                        ...selected.tags,
                      ]),
                    ].map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                  {!detailsLoading &&
                    !(selected.subjects?.length || selected.tags.length) && (
                      <p>
                        No subjects or themes are listed by the catalog sources
                        yet.
                      </p>
                    )}
                  <button
                    className="button secondary"
                    onClick={() => {
                      setSelected(null);
                      setChat(true);
                      ask(`Should I read ${selected.title}?`);
                    }}
                  >
                    <MessageCircle size={17} />
                    Talk it through with Leaf
                  </button>
                </>
              )}
              {modalTab === "Compare formats" && (
                <>
                  <div className="price-top">
                    <h3>Find your way to the story</h3>
                    <span>
                      {profile.preferences.country} ·{" "}
                      {prices?.currency ||
                        { CA: "CAD", US: "USD", GB: "GBP" }[
                          profile.preferences.country
                        ]}
                    </span>
                  </div>
                  <div className="format-tabs">
                    {formats.map((f) => (
                      <button
                        key={f}
                        className={offerFormat === f ? "selected" : ""}
                        onClick={() => setOfferFormat(f)}
                      >
                        <FormatIcon format={f} />
                        {f}
                      </button>
                    ))}
                  </div>
                  {priceLoading ? (
                    <div className="loading-state">
                      <LoaderCircle className="spin" size={20} />
                      Checking available prices…
                    </div>
                  ) : priceError ? (
                    <div className="alert">
                      {priceError}
                      <button
                        onClick={() => {
                          setModalTab("About the book");
                          setTimeout(() => setModalTab("Compare formats"), 0);
                        }}
                      >
                        Retry
                      </button>
                    </div>
                  ) : (
                    <>
                      {prices?.offers
                        .filter((o) => o.format === offerFormat)
                        .sort(
                          (a, b) =>
                            a.amount +
                            (a.shipping || 0) -
                            (b.amount + (b.shipping || 0)),
                        )
                        .map((o, i) => (
                          <div className="offer" key={`${o.retailer}-${i}`}>
                            <div>
                              <strong>{o.retailer}</strong>
                              <small>
                                {i === 0 ? "Lowest connected offer" : ""}{" "}
                                {o.shipping === undefined
                                  ? "· Shipping not confirmed"
                                  : o.shipping === 0
                                    ? "· No shipping fee"
                                    : `· ${new Intl.NumberFormat("en", { style: "currency", currency: o.currency }).format(o.shipping)} shipping`}
                              </small>
                            </div>
                            <strong>
                              {new Intl.NumberFormat("en", {
                                style: "currency",
                                currency: o.currency,
                              }).format(o.amount)}
                            </strong>
                            <a
                              className="button primary"
                              target="_blank"
                              rel="noopener noreferrer"
                              href={o.url}
                            >
                              View offer
                              <ExternalLink size={14} />
                            </a>
                          </div>
                        ))}
                      {!prices?.offers.some(
                        (o) => o.format === offerFormat,
                      ) && (
                        <div className="price-empty">
                          <BookOpen size={24} />
                          <h4>
                            No verified {offerFormat.toLowerCase()} prices right
                            now.
                          </h4>
                          <p>You can still check these stores directly.</p>
                        </div>
                      )}
                      <p className="price-disclaimer">
                        {prices?.retailerFeedConnected
                          ? "Prices cover connected stores only."
                          : "Google Books is connected. Full retailer comparison requires additional price feeds."}{" "}
                        Taxes, memberships, and delivery may change the total.{" "}
                        {prices &&
                          `Checked ${new Date(prices.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`}
                      </p>
                      {prices?.errors.map((e) => (
                        <p className="provider-error" key={e}>
                          {e}
                        </p>
                      ))}
                    </>
                  )}
                  <h4 className="store-heading">Check more places</h4>
                  <div className="store-links">
                    {(offerFormat === "Audiobook"
                      ? [
                          {
                            name: "Audible",
                            url: `https://${profile.preferences.country === "CA" ? "www.audible.ca" : profile.preferences.country === "GB" ? "www.audible.co.uk" : "www.audible.com"}/search?keywords=${encodeURIComponent(selected.title + " " + selected.author)}`,
                          },
                          {
                            name: "Libro.fm",
                            url: `https://libro.fm/search?q=${encodeURIComponent(selected.title)}`,
                          },
                        ]
                      : offerFormat === "Ebook"
                        ? [
                            {
                              name: "Kobo",
                              url: `https://www.kobo.com/${profile.preferences.country.toLowerCase()}/en/search?query=${encodeURIComponent(selected.title)}`,
                            },
                            {
                              name: "Google Play Books",
                              url: `https://play.google.com/store/search?q=${encodeURIComponent(selected.title)}&c=books`,
                            },
                          ]
                        : [
                            {
                              name: "Amazon",
                              url: `https://${profile.preferences.country === "CA" ? "www.amazon.ca" : profile.preferences.country === "GB" ? "www.amazon.co.uk" : "www.amazon.com"}/s?k=${encodeURIComponent(selected.isbn || selected.title + " " + selected.author)}`,
                            },
                            {
                              name: "WorldCat libraries",
                              url: `https://search.worldcat.org/search?q=${encodeURIComponent(selected.isbn ? "bn:" + selected.isbn : selected.title + " " + selected.author)}`,
                            },
                          ]
                    ).map((s) => (
                      <a
                        key={s.name}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>
                          {s.name}
                          <small>Price and availability at store</small>
                        </span>
                        <ExternalLink size={17} />
                      </a>
                    ))}
                    <a
                      href={`https://search.overdrive.com/search?query=${encodeURIComponent(selected.title)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>
                        Your library, via OverDrive
                        <small>
                          Borrow if your library offers it; holds may apply
                        </small>
                      </span>
                      <ExternalLink size={17} />
                    </a>
                  </div>
                </>
              )}
              {modalTab === "My reading" && (
                <>
                  <h3>Your experience matters.</h3>
                  <p className="muted">
                    A rating of 4 or 5 tells Leaf you liked it. A 1 or 2 helps
                    it learn what to avoid.
                  </p>
                  <div className="rating-stars" aria-label="Rate this book">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        disabled={busy}
                        key={n}
                        aria-label={`Rate ${n} ${n === 1 ? "star" : "stars"}`}
                        aria-pressed={
                          (profile.entries.find((e) => e.bookId === selected.id)
                            ?.rating || 0) === n
                        }
                        onClick={() =>
                          update(selected, { rating: n, status: "finished" })
                        }
                      >
                        <Star
                          size={32}
                          fill={
                            (profile.entries.find(
                              (e) => e.bookId === selected.id,
                            )?.rating || 0) >= n
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                    ))}
                    {profile.entries.find((e) => e.bookId === selected.id)
                      ?.rating ? (
                      <button
                        className="clear-rating"
                        disabled={busy}
                        onClick={() => update(selected, { rating: 0 })}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                  <label className="field-label">
                    Reading status
                    <select
                      disabled={busy}
                      value={
                        profile.entries.find((e) => e.bookId === selected.id)
                          ?.status || "saved"
                      }
                      onChange={(e) =>
                        update(selected, {
                          status: e.target.value as Entry["status"],
                        })
                      }
                    >
                      <option value="saved">Want to read</option>
                      <option value="reading">
                        Currently reading / listening
                      </option>
                      <option value="finished">Finished</option>
                    </select>
                  </label>
                  <label className="field-label">
                    How you experienced it
                    <select
                      disabled={busy}
                      value={
                        profile.entries.find((e) => e.bookId === selected.id)
                          ?.format || profile.preferences.formats[0]
                      }
                      onChange={(e) =>
                        update(selected, { format: e.target.value as Format })
                      }
                    >
                      {formats.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    What worked for you? What didn’t?
                    <textarea
                      disabled={busy}
                      key={`${selected.id}-${profile.entries.find((e) => e.bookId === selected.id)?.note || ""}`}
                      placeholder="Your own notes about the story, writing, or narration…"
                      maxLength={1000}
                      defaultValue={
                        profile.entries.find((e) => e.bookId === selected.id)
                          ?.note || ""
                      }
                      onBlur={(e) => {
                        if (
                          e.target.value !==
                          (profile.entries.find((e) => e.bookId === selected.id)
                            ?.note || "")
                        )
                          update(selected, { note: e.target.value });
                      }}
                    />
                  </label>
                  <small className="muted">
                    Notes save when you leave the field. Ratings and themes
                    shape automatic picks; AI can consider notes when enabled.
                  </small>
                  {profile.entries.some((e) => e.bookId === selected.id) && (
                    <button
                      className="remove-book"
                      disabled={busy}
                      onClick={() =>
                        save({
                          ...profile,
                          entries: profile.entries.filter(
                            (e) => e.bookId !== selected.id,
                          ),
                        })
                      }
                    >
                      <Trash2 size={15} />
                      Remove book and its rating from my shelf
                    </button>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {chat && (
        <div className="overlay chat-overlay" onClick={() => setChat(false)}>
          <aside
            data-dialog
            className="chat-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Ask Leaf"
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <span className="chat-logo">
                <Sparkles size={22} />
              </span>
              <div>
                <h2>Ask Leaf</h2>
                <p>Your personal reading companion</p>
              </div>
              <button
                className="icon-button"
                onClick={() => setChat(false)}
                aria-label="Close Leaf"
              >
                <X />
              </button>
            </header>
            <div className="agent-mode">
              <Leaf size={15} />
              {aiAvailable && profile.preferences.aiConsent
                ? "AI + your taste profile"
                : "Your taste profile · personalized suggestions"}
            </div>
            <div className="chat-messages">
              {messages.map((m, i) => (
                <div key={i} className={`message ${m.role}`}>
                  <span className="message-label">
                    {m.role === "assistant" ? "Leaf" : "You"}
                  </span>
                  <p>{m.content}</p>
                  {m.books && (
                    <div className="chat-books">
                      {m.books.filter((id) => !profile.dismissedBookIds?.includes(id)).map((id) => {
                        const b = library.find((x) => x.id === id);
                        return b ? (
                          <button
                            key={id}
                            onClick={() => {
                              setChat(false);
                              openBook(b);
                            }}
                          >
                            <Cover book={b} />
                            <span>
                              <strong>{b.title}</strong>
                              <small>{b.author}</small>
                            </span>
                            <ChevronRight size={15} />
                          </button>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              ))}
              {thinking && (
                <div className="thinking">
                  <LoaderCircle size={17} className="spin" />
                  Leaf is finding your next chapter…
                </div>
              )}
              <div ref={chatEnd} />
            </div>
            <div className="chat-suggestions">
              {[
                "Something hopeful",
                "A cozy mystery",
                "Should I read Circe?",
              ].map((q) => (
                <button
                  key={q}
                  disabled={thinking || !ready}
                  onClick={() => ask(q)}
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask();
              }}
            >
              <label className="chat-input">
                <input
                  aria-label="Message Leaf"
                  value={message}
                  maxLength={2000}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="What are you in the mood for?"
                  disabled={thinking || !ready}
                />
                <button
                  disabled={thinking || !ready || !message.trim()}
                  aria-label="Send message"
                >
                  <Send size={19} />
                </button>
              </label>
              <p>
                {aiAvailable
                  ? profile.preferences.aiConsent
                    ? "AI uses your saved taste profile. Your next choice is always yours."
                    : "Enable AI conversations in My taste to use your configured model."
                  : "AI chat is not connected. Suggestions use your saved ratings and preferences."}
              </p>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
