import { BookOpen } from "lucide-react";
import { useState } from "react";
import type { Book } from "../catalog";
export default function Cover({
  book,
  className = "",
}: {
  book: Book;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const cover = book.coverId
    ? `https://covers.openlibrary.org/b/id/${book.coverId}-L.jpg?default=false`
    : book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg?default=false`
      : undefined;
  return (
    <div className={`cover ${className}`} style={{ background: book.color }}>
      {cover && !failed ? (
        <img
          src={cover}
          alt={`${book.title} cover`}
          onError={() => setFailed(true)}
          loading="lazy"
        />
      ) : (
        <div className="cover-fallback">
          <span>{book.author}</span>
          <strong>{book.title}</strong>
          <BookOpen />
        </div>
      )}
    </div>
  );
}
