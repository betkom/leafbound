import { LogOut } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { type Profile } from "../recommendations";

type AppHeaderProps = {
  view: string;
  setView: Dispatch<SetStateAction<string>>;
  setQuery: Dispatch<SetStateAction<string>>;
  setGenre: Dispatch<SetStateAction<string>>;
  profile: Profile;
  setChat: Dispatch<SetStateAction<boolean>>;
  name: string;
};

export default function AppHeader({
  view,
  setView,
  setQuery,
  setGenre,
  profile,
  setChat,
  name,
}: AppHeaderProps) {
  return (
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
          onClick={async (inputEvent) => {
            inputEvent.preventDefault();
            await fetch("/api/logout", { method: "POST" });
            location.reload();
          }}
        >
          <LogOut size={17} />
        </a>
      </div>
    </header>
  );
}
