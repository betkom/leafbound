import { MessageCircle, Sparkles } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { type Book, type BookDetails } from "../catalog";
import { assess, type Profile } from "../recommendations";

type BookSynopsisProps = {
  detailsLoading: boolean;
  selected: Book;
  detailsError: string;
  details: BookDetails | null;
  setDetailsRetry: Dispatch<SetStateAction<number>>;
  profile: Profile;
  candidates: Book[];
  setSelected: Dispatch<SetStateAction<Book | null>>;
  setChat: Dispatch<SetStateAction<boolean>>;
  ask: (text?: string) => Promise<void>;
};

export default function BookSynopsis({
  detailsLoading,
  selected,
  detailsError,
  details,
  setDetailsRetry,
  profile,
  candidates,
  setSelected,
  setChat,
  ask,
}: BookSynopsisProps) {
  return (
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
              <a href={source.url} target="_blank" rel="noopener noreferrer">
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
        {[...new Set([...(selected.subjects || []), ...selected.tags])].map(
          (tab) => (
            <span key={tab}>{tab}</span>
          ),
        )}
      </div>
      {!detailsLoading &&
        !(selected.subjects?.length || selected.tags.length) && (
          <p>No subjects or themes are listed by the catalog sources yet.</p>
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
  );
}
