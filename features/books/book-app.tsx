import { BookOpen, CheckCircle2, LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { type Book, type Format } from "./catalog";
import { requestJson } from "./client-api";
import AppHeader from "./components/app-header";
import BookDetailsDialog from "./components/book-details-dialog";
import CatalogSection from "./components/catalog-section";
import DiscoveryHighlights from "./components/discovery-highlights";
import LeafChat from "./components/leaf-chat";
import PageHeading from "./components/page-heading";
import TastePreferences from "./components/taste-preferences";
import { selectVisibleBooks } from "./discovery";
import { useBookDetails } from "./hooks/use-book-details";
import { useBookOffers } from "./hooks/use-book-offers";
import { useBookSearch } from "./hooks/use-book-search";
import { useDialogAccessibility } from "./hooks/use-dialog-accessibility";
import { useLeafConversation } from "./hooks/use-leaf-conversation";
import { useReadingProfile } from "./hooks/use-reading-profile";
import { useTrendingCatalog } from "./hooks/use-trending-catalog";
import { allBooks, assess, recommend, tasteWeights } from "./recommendations";
("use client");
export default function BookApp({ name }: { name: string }) {
  const [view, setView] = useState("Discover"),
    [query, setQuery] = useState(""),
    [genre, setGenre] = useState("All books"),
    [selected, setSelected] = useState<Book | null>(null),
    [chat, setChat] = useState(false),
    [aiAvailable, setAiAvailable] = useState(false),
    [modalTab, setModalTab] = useState("About the book"),
    [offerFormat, setOfferFormat] = useState<Format>("Paperback"),
    [shelfTab, setShelfTab] = useState("All");
  const {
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
  } = useReadingProfile();
  const { trending, setTrending, catalogLoading, catalogError, loadCatalog } =
    useTrendingCatalog();
  const { searchResults, setSearchResults, searchNotice, searching } =
    useBookSearch(view, query);
  const {
    details,
    detailsLoading,
    detailsError,
    setDetails,
    setDetailsLoading,
    setDetailsError,
    setDetailsRetry,
  } = useBookDetails(
    selected,
    setSelected,
    setTrending,
    setSearchResults,
    setProfile,
  );
  const { prices, priceLoading, priceError, setPrices, setPriceError } =
    useBookOffers(selected, modalTab, profile);
  const { messages, message, setMessage, thinking, chatEnd, ask } =
    useLeafConversation(ready);
  useDialogAccessibility(selected, chat, setSelected, setChat);

  useEffect(() => {
    load();
    loadCatalog();
    const refresh = setInterval(loadCatalog, 60 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") loadCatalog();
    };
    document.addEventListener("visibilitychange", onVisible);
    requestJson<{ aiAvailable: boolean }>("/api/agent")
      .then((data) => setAiAvailable(data.aiAvailable))
      .catch(() => {});
    return () => {
      clearInterval(refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  async function dismissRecommendation(book: Book) {
    const saved = await save(
      {
        ...profile,
        dismissedBookIds: [
          ...new Set([...(profile.dismissedBookIds || []), book.id]),
        ],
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
  const recommended = useMemo(
    () => recommend(profile, "", candidates),
    [profile, trending],
  );
  const display = useMemo(
    () =>
      selectVisibleBooks({
        ready,
        view,
        library,
        profile,
        shelfTab,
        query,
        searchResults,
        recommended,
        genre,
      }),
    [
      ready,
      profile,
      recommended,
      view,
      query,
      genre,
      shelfTab,
      library,
      searchResults,
    ],
  );
  const rated = profile.entries.filter((entry) => entry.rating > 0),
    finished = profile.entries.filter((entry) => entry.status === "finished");
  const featured = recommended[0]?.book;
  const featuredFit = featured ? assess(featured, profile, candidates) : null;
  const weights = tasteWeights(profile, candidates);
  const traits = Object.entries(weights)
    .filter(([, weight]) => weight > 0.3)
    .sort((leftTrait, rightTrait) => rightTrait[1] - leftTrait[1])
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
  const busy = !ready || saving;
  return (
    <div className="app-shell">
      <AppHeader
        view={view}
        setView={setView}
        setQuery={setQuery}
        setGenre={setGenre}
        profile={profile}
        setChat={setChat}
        name={name}
      />
      <div className="main-shell">
        <main>
          <PageHeading view={view} name={name} />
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
            <DiscoveryHighlights
              ready={ready}
              featured={featured}
              featuredFit={featuredFit}
              rated={rated}
              profile={profile}
              busy={busy}
              update={update}
              dismissRecommendation={dismissRecommendation}
              openBook={openBook}
              setView={setView}
            />
          )}
          {view !== "My taste" && (
            <CatalogSection
              view={view}
              query={query}
              trending={trending}
              profile={profile}
              setQuery={setQuery}
              shelfTab={shelfTab}
              setShelfTab={setShelfTab}
              genre={genre}
              setGenre={setGenre}
              searching={searching}
              catalogLoading={catalogLoading}
              display={display}
              catalogError={catalogError}
              loadCatalog={loadCatalog}
              searchNotice={searchNotice}
              candidates={candidates}
              openBook={openBook}
              busy={busy}
              update={update}
              dismissRecommendation={dismissRecommendation}
              ready={ready}
              setView={setView}
            />
          )}
          {view === "My taste" && (
            <TastePreferences
              busy={busy}
              profile={profile}
              save={save}
              aiAvailable={aiAvailable}
              ready={ready}
              setError={setError}
              traits={traits}
              rated={rated}
              finished={finished}
              setView={setView}
            />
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
        <BookDetailsDialog
          setSelected={setSelected}
          selected={selected}
          busy={busy}
          update={update}
          profile={profile}
          recommended={recommended}
          dismissRecommendation={dismissRecommendation}
          modalTab={modalTab}
          setModalTab={setModalTab}
          error={error}
          detailsLoading={detailsLoading}
          detailsError={detailsError}
          details={details}
          setDetailsRetry={setDetailsRetry}
          candidates={candidates}
          setChat={setChat}
          ask={ask}
          prices={prices}
          offerFormat={offerFormat}
          setOfferFormat={setOfferFormat}
          priceLoading={priceLoading}
          priceError={priceError}
          save={save}
        />
      )}
      {chat && (
        <LeafChat
          setChat={setChat}
          aiAvailable={aiAvailable}
          profile={profile}
          messages={messages}
          library={library}
          openBook={openBook}
          thinking={thinking}
          chatEnd={chatEnd}
          ready={ready}
          ask={ask}
          message={message}
          setMessage={setMessage}
        />
      )}
    </div>
  );
}
