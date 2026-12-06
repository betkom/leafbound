import {
  ChevronRight,
  X as CloseIcon,
  Leaf,
  LoaderCircle,
  Send,
  Sparkles,
} from "lucide-react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Message } from "../book-app.types";
import { type Book } from "../catalog";
import Cover from "../components/book-cover";
import { type Profile } from "../recommendations";

type LeafChatProps = {
  setChat: Dispatch<SetStateAction<boolean>>;
  aiAvailable: boolean;
  profile: Profile;
  messages: Message[];
  library: Book[];
  openBook: (book: Book, tab?: string) => void;
  thinking: boolean;
  chatEnd: RefObject<HTMLDivElement | null>;
  ready: boolean;
  ask: (text?: string) => Promise<void>;
  message: string;
  setMessage: Dispatch<SetStateAction<string>>;
};

export default function LeafChat({
  setChat,
  aiAvailable,
  profile,
  messages,
  library,
  openBook,
  thinking,
  chatEnd,
  ready,
  ask,
  message,
  setMessage,
}: LeafChatProps) {
  return (
    <div className="overlay chat-overlay" onClick={() => setChat(false)}>
      <aside
        data-dialog
        className="chat-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Ask Leaf"
        onClick={(inputEvent) => inputEvent.stopPropagation()}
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
            <CloseIcon />
          </button>
        </header>
        <div className="agent-mode">
          <Leaf size={15} />
          {aiAvailable && profile.preferences.aiConsent
            ? "AI + your taste profile"
            : "Your taste profile · personalized suggestions"}
        </div>
        <div className="chat-messages">
          {messages.map((chatMessage, index) => (
            <div key={index} className={`message ${chatMessage.role}`}>
              <span className="message-label">
                {chatMessage.role === "assistant" ? "Leaf" : "You"}
              </span>
              <p>{chatMessage.content}</p>
              {chatMessage.books && (
                <div className="chat-books">
                  {chatMessage.books
                    .filter((id) => !profile.dismissedBookIds?.includes(id))
                    .map((id) => {
                      const book = library.find(
                        (candidateBook) => candidateBook.id === id,
                      );
                      return book ? (
                        <button
                          key={id}
                          onClick={() => {
                            setChat(false);
                            openBook(book);
                          }}
                        >
                          <Cover book={book} />
                          <span>
                            <strong>{book.title}</strong>
                            <small>{book.author}</small>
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
          {["Something hopeful", "A cozy mystery", "Should I read Circe?"].map(
            (question) => (
              <button
                key={question}
                disabled={thinking || !ready}
                onClick={() => ask(question)}
              >
                {question}
              </button>
            ),
          )}
        </div>
        <form
          onSubmit={(inputEvent) => {
            inputEvent.preventDefault();
            ask();
          }}
        >
          <label className="chat-input">
            <input
              aria-label="Message Leaf"
              value={message}
              maxLength={2000}
              onChange={(inputEvent) => setMessage(inputEvent.target.value)}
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
  );
}
