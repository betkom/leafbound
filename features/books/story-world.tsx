/** Flat storybook artwork inspired by the supplied Karl reference. */
export default function StoryWorld({
  className = "",
  caption = true,
}: {
  className?: string;
  caption?: boolean;
}) {
  return (
    <div className={`story-world ${className}`} aria-hidden="true">
      <div className="world-globe" />
      <span className="world-cloud cloud-one" />
      <span className="world-cloud cloud-two" />
      <img
        className="world-village"
        src="/art/leafbound-bookworld.png"
        alt=""
        width="1536"
        height="1024"
        draggable="false"
      />
      {caption && (
        <div className="world-caption">
          <span>A world of</span>
          <span>good books.</span>
        </div>
      )}
    </div>
  );
}
