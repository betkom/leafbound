type PageHeadingProps = {
  view: string;
  name: string;
};

export default function PageHeading({ view, name }: PageHeadingProps) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">
          {view === "Discover"
            ? "LESS SEARCHING. MORE READING."
            : view === "My shelf"
              ? "THE STORIES YOU KEEP"
              : "A TASTE THAT’S ALL YOURS"}
        </div>
        <h1>
          {view === "Discover"
            ? "Your next good book."
            : view === "My shelf"
              ? "A shelf full of stories."
              : "Your kind of story."}
        </h1>
        <p>
          {view === "Discover"
            ? `A few thoughtful picks for you, ${name}. Find a story worth getting lost in.`
            : view === "My shelf"
              ? "Your reading, listening, and someday pile, all in one place."
              : "Tell Leaf what you love. Your recommendations will grow with you."}
        </p>
      </div>
    </div>
  );
}
