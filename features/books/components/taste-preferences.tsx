import { Check, Download, Heart, Leaf } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { genres } from "../catalog";
import FormatIcon from "../components/format-icon";
import { formats, moods } from "../reading-options";
import { normalizeProfile, type Entry, type Profile } from "../recommendations";

type TastePreferencesProps = {
  busy: boolean;
  profile: Profile;
  save: (next: Profile, message?: string) => Promise<boolean>;
  aiAvailable: boolean;
  ready: boolean;
  setError: Dispatch<SetStateAction<string>>;
  traits: [string, number][];
  rated: Entry[];
  finished: Entry[];
  setView: Dispatch<SetStateAction<string>>;
};

export default function TastePreferences({
  busy,
  profile,
  save,
  aiAvailable,
  ready,
  setError,
  traits,
  rated,
  finished,
  setView,
}: TastePreferencesProps) {
  return (
    <div className="taste-layout">
      <div className="preferences">
        <section className="settings-section">
          <h2>Your favourite genres</h2>
          <p>Choose the genres you reach for. You can change these anytime.</p>
          <div className="choice-grid">
            {genres.map((selectedGenre) => (
              <button
                disabled={busy}
                key={selectedGenre}
                className={`choice ${profile.preferences.genres.includes(selectedGenre) ? "chosen" : ""}`}
                aria-pressed={profile.preferences.genres.includes(
                  selectedGenre,
                )}
                onClick={() =>
                  save({
                    ...profile,
                    preferences: {
                      ...profile.preferences,
                      genres: profile.preferences.genres.includes(selectedGenre)
                        ? profile.preferences.genres.filter(
                            (candidateSelectedGenre) =>
                              candidateSelectedGenre !== selectedGenre,
                          )
                        : [...profile.preferences.genres, selectedGenre],
                    },
                  })
                }
              >
                {selectedGenre}
                {profile.preferences.genres.includes(selectedGenre) && (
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
            {moods.map((mood) => (
              <button
                disabled={busy}
                key={mood}
                className={`choice ${profile.preferences.moods.includes(mood) ? "chosen" : ""}`}
                aria-pressed={profile.preferences.moods.includes(mood)}
                onClick={() =>
                  save({
                    ...profile,
                    preferences: {
                      ...profile.preferences,
                      moods: profile.preferences.moods.includes(mood)
                        ? profile.preferences.moods.filter(
                            (selectedMood) => selectedMood !== mood,
                          )
                        : [...profile.preferences.moods, mood],
                    },
                  })
                }
              >
                {mood[0].toUpperCase() + mood.slice(1)}
                {profile.preferences.moods.includes(mood) && (
                  <Check size={16} />
                )}
              </button>
            ))}
          </div>
        </section>
        <section className="settings-section">
          <h2>A few things you’d rather skip</h2>
          <div className="choice-grid">
            {["dark", "emotional", "slow", "mythology", "psychological"].map(
              (mood) => (
                <button
                  disabled={busy}
                  key={mood}
                  className={`choice ${profile.preferences.avoid.includes(mood) ? "chosen" : ""}`}
                  aria-pressed={profile.preferences.avoid.includes(mood)}
                  onClick={() =>
                    save({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        avoid: profile.preferences.avoid.includes(mood)
                          ? profile.preferences.avoid.filter(
                              (selectedMood) => selectedMood !== mood,
                            )
                          : [...profile.preferences.avoid, mood],
                      },
                    })
                  }
                >
                  {mood[0].toUpperCase() + mood.slice(1)}
                </button>
              ),
            )}
          </div>
        </section>
        <section className="settings-section">
          <h2>Make yourself comfortable</h2>
          <fieldset className="format-preferences">
            <legend>Your preferred formats</legend>
            <p>Choose all the ways you enjoy a book.</p>
            <div className="choice-grid">
              {formats.map((format) => (
                <label
                  className={`format-choice ${profile.preferences.formats.includes(format) ? "chosen" : ""}`}
                  key={format}
                >
                  <input
                    type="checkbox"
                    checked={profile.preferences.formats.includes(format)}
                    disabled={
                      busy ||
                      (profile.preferences.formats.length === 1 &&
                        profile.preferences.formats.includes(format))
                    }
                    onChange={() =>
                      save({
                        ...profile,
                        preferences: {
                          ...profile.preferences,
                          formats: profile.preferences.formats.includes(format)
                            ? profile.preferences.formats.filter(
                                (selectedFormat) => selectedFormat !== format,
                              )
                            : [...profile.preferences.formats, format],
                        },
                      })
                    }
                  />
                  <FormatIcon format={format} />
                  {format}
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
              onChange={(inputEvent) =>
                save({
                  ...profile,
                  preferences: {
                    ...profile.preferences,
                    country: inputEvent.target.value as "CA" | "US" | "GB",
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
            Your ratings and preferences are saved to your signed-in account.
            Personalization learns from this history; it does not train a
            language model.
          </p>
          <label className="consent">
            <input
              type="checkbox"
              disabled={busy || !aiAvailable}
              checked={profile.preferences.aiConsent}
              onChange={(inputEvent) =>
                save({
                  ...profile,
                  preferences: {
                    ...profile.preferences,
                    aiConsent: inputEvent.target.checked,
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
              const blob = new Blob([JSON.stringify(profile, null, 2)], {
                type: "application/json",
              });
              const downloadLink = document.createElement("a");
              downloadLink.href = URL.createObjectURL(blob);
              downloadLink.download = "leafbound-reading-profile.json";
              downloadLink.click();
              URL.revokeObjectURL(downloadLink.href);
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
              onChange={async (inputEvent) => {
                const file = inputEvent.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 1500000)
                    throw Error(
                      "Choose a reading profile smaller than 1.5 MB.",
                    );
                  await save(normalizeProfile(JSON.parse(await file.text())));
                } catch {
                  setError(
                    "This reading profile could not be imported. Choose a valid Leafbound profile export.",
                  );
                } finally {
                  inputEvent.target.value = "";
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
          {traits.map(([tag]) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
        <div className="summary-stats">
          <div>
            <strong>{rated.length}</strong>
            <span>{rated.length === 1 ? "book" : "books"} rated</span>
          </div>
          <div>
            <strong>{finished.length}</strong>
            <span>{finished.length === 1 ? "book" : "books"} finished</span>
          </div>
        </div>
        <p className="summary-tip">
          <Heart size={16} />
          Loved it or left it? Both help Leaf get to know you.
        </p>
        <button className="button primary" onClick={() => setView("My shelf")}>
          Rate a book on your shelf
        </button>
      </aside>
    </div>
  );
}
