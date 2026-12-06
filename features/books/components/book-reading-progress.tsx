import { Star, Trash2 } from "lucide-react";
import { type Book, type Format } from "../catalog";
import { formats } from "../reading-options";
import { type Entry, type Profile } from "../recommendations";

type BookReadingProgressProps = {
  busy: boolean;
  profile: Profile;
  selected: Book;
  update: (
    book: Book,
    patch: Partial<Entry>,
    message?: string,
  ) => Promise<boolean>;
  save: (next: Profile, message?: string) => Promise<boolean>;
};

export default function BookReadingProgress({
  busy,
  profile,
  selected,
  update,
  save,
}: BookReadingProgressProps) {
  return (
    <>
      <h3>Your experience matters.</h3>
      <p className="muted">
        A rating of 4 or 5 tells Leaf you liked it. A 1 or 2 helps it learn what
        to avoid.
      </p>
      <div className="rating-stars" aria-label="Rate this book">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button
            disabled={busy}
            key={rating}
            aria-label={`Rate ${rating} ${rating === 1 ? "star" : "stars"}`}
            aria-pressed={
              (profile.entries.find((entry) => entry.bookId === selected.id)
                ?.rating || 0) === rating
            }
            onClick={() =>
              update(selected, { rating: rating, status: "finished" })
            }
          >
            <Star
              size={32}
              fill={
                (profile.entries.find((entry) => entry.bookId === selected.id)
                  ?.rating || 0) >= rating
                  ? "currentColor"
                  : "none"
              }
            />
          </button>
        ))}
        {profile.entries.find((entry) => entry.bookId === selected.id)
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
            profile.entries.find((entry) => entry.bookId === selected.id)
              ?.status || "saved"
          }
          onChange={(inputEvent) =>
            update(selected, {
              status: inputEvent.target.value as Entry["status"],
            })
          }
        >
          <option value="saved">Want to read</option>
          <option value="reading">Currently reading / listening</option>
          <option value="finished">Finished</option>
        </select>
      </label>
      <label className="field-label">
        How you experienced it
        <select
          disabled={busy}
          value={
            profile.entries.find((entry) => entry.bookId === selected.id)
              ?.format || profile.preferences.formats[0]
          }
          onChange={(inputEvent) =>
            update(selected, { format: inputEvent.target.value as Format })
          }
        >
          {formats.map((format) => (
            <option key={format}>{format}</option>
          ))}
        </select>
      </label>
      <label className="field-label">
        What worked for you? What didn’t?
        <textarea
          disabled={busy}
          key={`${selected.id}-${profile.entries.find((entry) => entry.bookId === selected.id)?.note || ""}`}
          placeholder="Your own notes about the story, writing, or narration…"
          maxLength={1000}
          defaultValue={
            profile.entries.find((entry) => entry.bookId === selected.id)
              ?.note || ""
          }
          onBlur={(inputEvent) => {
            if (
              inputEvent.target.value !==
              (profile.entries.find(
                (candidateEntry) => candidateEntry.bookId === selected.id,
              )?.note || "")
            )
              update(selected, { note: inputEvent.target.value });
          }}
        />
      </label>
      <small className="muted">
        Notes save when you leave the field. Ratings and themes shape automatic
        picks; AI can consider notes when enabled.
      </small>
      {profile.entries.some((entry) => entry.bookId === selected.id) && (
        <button
          className="remove-book"
          disabled={busy}
          onClick={() =>
            save({
              ...profile,
              entries: profile.entries.filter(
                (entry) => entry.bookId !== selected.id,
              ),
            })
          }
        >
          <Trash2 size={15} />
          Remove book and its rating from my shelf
        </button>
      )}
    </>
  );
}
