import {
  Check,
  ChevronRight,
  X as CloseIcon,
  Leaf,
  Sparkles,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { type Book } from "../catalog";
import Cover from "../components/book-cover";
import { assess, type Entry, type Profile } from "../recommendations";
import StoryWorld from "../story-world";

type DiscoveryHighlightsProps = {
  ready: boolean;
  featured: Book | undefined;
  featuredFit: ReturnType<typeof assess> | null;
  rated: Entry[];
  profile: Profile;
  busy: boolean;
  update: (
    book: Book,
    patch: Partial<Entry>,
    message?: string,
  ) => Promise<boolean>;
  dismissRecommendation: (book: Book) => Promise<void>;
  openBook: (book: Book, tab?: string) => void;
  setView: Dispatch<SetStateAction<string>>;
};

export default function DiscoveryHighlights({
  ready,
  featured,
  featuredFit,
  rated,
  profile,
  busy,
  update,
  dismissRecommendation,
  openBook,
  setView,
}: DiscoveryHighlightsProps) {
  return (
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
                onClick={() =>
                  update(
                    featured,
                    { status: "saved" },
                    `${featured.title} accepted and added to your shelf.`,
                  )
                }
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
                <CloseIcon size={17} />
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
              <Cover key={featured.id} book={featured} className="hero-cover" />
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
  );
}
