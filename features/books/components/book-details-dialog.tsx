import { Check, X as CloseIcon, Plus } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { PriceResult } from "../book-app.types";
import { type Book, type BookDetails, type Format } from "../catalog";
import Cover from "../components/book-cover";
import { type Entry, type Profile } from "../recommendations";
import BookFormatOffers from "./book-format-offers";
import BookReadingProgress from "./book-reading-progress";
import BookSynopsis from "./book-synopsis";

type BookDetailsDialogProps = {
  setSelected: Dispatch<SetStateAction<Book | null>>;
  selected: Book;
  busy: boolean;
  update: (
    book: Book,
    patch: Partial<Entry>,
    message?: string,
  ) => Promise<boolean>;
  profile: Profile;
  recommended: {
    score: number;
    book: Book;
    positive: string[];
    negative: string[];
    verdict: string;
    reason: string;
    caution: string;
  }[];
  dismissRecommendation: (book: Book) => Promise<void>;
  modalTab: string;
  setModalTab: Dispatch<SetStateAction<string>>;
  error: string;
  detailsLoading: boolean;
  detailsError: string;
  details: BookDetails | null;
  setDetailsRetry: Dispatch<SetStateAction<number>>;
  candidates: Book[];
  setChat: Dispatch<SetStateAction<boolean>>;
  ask: (text?: string) => Promise<void>;
  prices: PriceResult | null;
  offerFormat: Format;
  setOfferFormat: Dispatch<SetStateAction<Format>>;
  priceLoading: boolean;
  priceError: string;
  save: (next: Profile, message?: string) => Promise<boolean>;
};

export default function BookDetailsDialog({
  setSelected,
  selected,
  busy,
  update,
  profile,
  recommended,
  dismissRecommendation,
  modalTab,
  setModalTab,
  error,
  detailsLoading,
  detailsError,
  details,
  setDetailsRetry,
  candidates,
  setChat,
  ask,
  prices,
  offerFormat,
  setOfferFormat,
  priceLoading,
  priceError,
  save,
}: BookDetailsDialogProps) {
  return (
    <div className="overlay" onClick={() => setSelected(null)}>
      <section
        data-dialog
        className="book-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={selected.title}
        onClick={(inputEvent) => inputEvent.stopPropagation()}
      >
        <button
          className="dialog-close icon-button"
          onClick={() => setSelected(null)}
          aria-label="Close book details"
        >
          <CloseIcon />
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
                    profile.entries.find(
                      (entry) => entry.bookId === selected.id,
                    )?.status || "saved",
                })
              }
            >
              {profile.entries.some((entry) => entry.bookId === selected.id) ? (
                <Check size={16} />
              ) : (
                <Plus size={16} />
              )}{" "}
              {profile.entries.some((entry) => entry.bookId === selected.id)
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
                <CloseIcon size={16} /> Dismiss recommendation
              </button>
            )}
          </div>
        </div>
        <div className="dialog-tabs">
          {["About the book", "Compare formats", "My reading"].map((tab) => (
            <button
              key={tab}
              className={modalTab === tab ? "active" : ""}
              onClick={() => setModalTab(tab)}
            >
              {tab}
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
            <BookSynopsis
              detailsLoading={detailsLoading}
              selected={selected}
              detailsError={detailsError}
              details={details}
              setDetailsRetry={setDetailsRetry}
              profile={profile}
              candidates={candidates}
              setSelected={setSelected}
              setChat={setChat}
              ask={ask}
            />
          )}
          {modalTab === "Compare formats" && (
            <BookFormatOffers
              profile={profile}
              prices={prices}
              offerFormat={offerFormat}
              setOfferFormat={setOfferFormat}
              priceLoading={priceLoading}
              priceError={priceError}
              setModalTab={setModalTab}
              selected={selected}
            />
          )}
          {modalTab === "My reading" && (
            <BookReadingProgress
              busy={busy}
              profile={profile}
              selected={selected}
              update={update}
              save={save}
            />
          )}
        </div>
      </section>
    </div>
  );
}
