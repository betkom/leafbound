import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, LoaderCircle } from "lucide-react";
import BookApp from "../features/books/book-app";
import StoryWorld from "../features/books/story-world";
import "./styles.css";
function App() {
  const [user, setUser] = useState<{ name: string } | null>(null),
    [ready, setReady] = useState(false),
    [mode, setMode] = useState<"login" | "signup">("signup"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/auth")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => setUser(d.user))
      .catch(() =>
        setError("Could not connect to your library. Please reload."),
      )
      .finally(() => setReady(true));
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const fields = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email: fields.get("email"),
          password: fields.get("password"),
          ...(mode === "signup" ? { name: fields.get("name") } : {}),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      location.reload();
    } catch (e) {
      setError((e as Error).message);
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
        <button
          className="auth-shortcut"
          onClick={() => {
            setMode(mode === "signup" ? "login" : "signup");
            setError("");
          }}
        >
          {mode === "signup"
            ? "Already a reader? Sign in"
            : "New here? Create an account"}
        </button>
      </header>
      <div className="auth-layout">
        <StoryWorld className="auth-world" />
        <section className="auth-card" id="join">
          <h1>
            {mode === "signup"
              ? "Your next chapter starts here."
              : "Back for another story?"}
          </h1>
          <p>Find a story you’ll love. Make a shelf that’s yours.</p>
          <div className="auth-tabs">
            <button
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              aria-pressed={mode === "signup"}
              className={mode === "signup" ? "active" : ""}
            >
              Create account
            </button>
            <button
              onClick={() => {
                setMode("login");
                setError("");
              }}
              aria-pressed={mode === "login"}
              className={mode === "login" ? "active" : ""}
            >
              Sign in
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "signup" && (
              <label className="field-label">
                Your name
                <input
                  name="name"
                  autoComplete="given-name"
                  maxLength={60}
                  required
                />
              </label>
            )}
            <label className="field-label">
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label className="field-label">
              Password
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                minLength={12}
                maxLength={128}
                required
              />
              <small>At least 12 characters.</small>
            </label>
            {error && (
              <div className="alert" role="alert">
                {error}
              </div>
            )}
            <button disabled={busy} className="button primary">
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <BookOpen size={17} />
              )}{" "}
              {mode === "signup"
                ? "Create my reading space"
                : "Sign in to my shelf"}
            </button>
          </form>
          <p className="auth-footnote">
            Your own account. Your own book collection.
          </p>
        </section>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
