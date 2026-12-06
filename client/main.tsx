import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import BookApp from "../features/books/book-app";
import StoryWorld from "../features/books/story-world";
import "./styles.css";

const authErrors: Record<string, string> = {
  cancelled:
    "Google sign-in was cancelled. You can try again whenever you’re ready.",
  invalid_state:
    "Your sign-in request expired or could not be verified. Please try again.",
  unavailable: "Google sign-in is not configured yet. Please try again later.",
  failed: "We couldn’t sign you in with Google. Please try again.",
};
function App() {
  const [user, setUser] = useState<{ name: string } | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(() => {
      const code = new URLSearchParams(location.search).get("auth_error");
      return code ? authErrors[code] || authErrors.failed : "";
    }),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has("auth_error")) {
      url.searchParams.delete("auth_error");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    fetch("/api/auth")
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then((data) => setUser(data.user))
      .catch(() =>
        setError("Could not connect to your library. Please reload."),
      )
      .finally(() => setReady(true));
  }, []);
  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/google", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || authErrors.failed);
      location.assign(data.url);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : authErrors.failed,
      );
      setBusy(false);
    }
  }
  if (!ready)
    return (
      <div className="auth-shell auth-loading">
        <LoaderCircle className="spin" />
        <p>Opening your reading corner…</p>
      </div>
    );
  if (user) return <BookApp name={user.name.split(" ")[0] || "reader"} />;
  return (
    <div className="auth-shell">
      <header className="auth-header">
        <a className="brand" href="/">
          leafbound.
        </a>
        <a className="auth-shortcut" href="#join">
          Sign in
        </a>
      </header>
      <div className="auth-layout">
        <StoryWorld className="auth-world" />
        <section className="auth-card" id="join">
          <h1>Your next chapter starts here.</h1>
          <p>Find a story you’ll love. Make a shelf that’s yours.</p>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            className="button google-signin"
            onClick={signIn}
          >
            {busy ? (
              <LoaderCircle className="spin" size={20} />
            ) : (
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 48 48"
              >
                <path
                  fill="#4285F4"
                  d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"
                />
                <path
                  fill="#34A853"
                  d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20.4 20.4 0 0 0 24 44z"
                />
                <path
                  fill="#FBBC05"
                  d="M12.6 27.5a12.2 12.2 0 0 1 0-7V15.3H5.8a20.4 20.4 0 0 0 0 17.4z"
                />
                <path
                  fill="#EA4335"
                  d="M24 12.1c3 0 5.6 1 7.7 3l5.8-5.8A19.6 19.6 0 0 0 24 4 20.4 20.4 0 0 0 5.8 15.3l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4z"
                />
              </svg>
            )}
            {busy ? "Connecting to Google…" : "Continue with Google"}
          </button>
          <p className="auth-footnote">
            Sign in with your Google account. New here? Your reading space is
            created automatically.
          </p>
        </section>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
