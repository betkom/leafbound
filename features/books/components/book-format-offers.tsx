import { BookOpen, ExternalLink, LoaderCircle } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { PriceResult } from "../book-app.types";
import { type Book, type Format } from "../catalog";
import FormatIcon from "../components/format-icon";
import { formats } from "../reading-options";
import { type Profile } from "../recommendations";

type BookFormatOffersProps = {
  profile: Profile;
  prices: PriceResult | null;
  offerFormat: Format;
  setOfferFormat: Dispatch<SetStateAction<Format>>;
  priceLoading: boolean;
  priceError: string;
  setModalTab: Dispatch<SetStateAction<string>>;
  selected: Book;
};

export default function BookFormatOffers({
  profile,
  prices,
  offerFormat,
  setOfferFormat,
  priceLoading,
  priceError,
  setModalTab,
  selected,
}: BookFormatOffersProps) {
  return (
    <>
      <div className="price-top">
        <h3>Find your way to the story</h3>
        <span>
          {profile.preferences.country} ·{" "}
          {prices?.currency ||
            { CA: "CAD", US: "USD", GB: "GBP" }[profile.preferences.country]}
        </span>
      </div>
      <div className="format-tabs">
        {formats.map((format) => (
          <button
            key={format}
            className={offerFormat === format ? "selected" : ""}
            onClick={() => setOfferFormat(format)}
          >
            <FormatIcon format={format} />
            {format}
          </button>
        ))}
      </div>
      {priceLoading ? (
        <div className="loading-state">
          <LoaderCircle className="spin" size={20} />
          Checking available prices…
        </div>
      ) : priceError ? (
        <div className="alert">
          {priceError}
          <button
            onClick={() => {
              setModalTab("About the book");
              setTimeout(() => setModalTab("Compare formats"), 0);
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {prices?.offers
            .filter((offer) => offer.format === offerFormat)
            .sort(
              (leftOffer, rightOffer) =>
                leftOffer.amount +
                (leftOffer.shipping || 0) -
                (rightOffer.amount + (rightOffer.shipping || 0)),
            )
            .map((offer, index) => (
              <div className="offer" key={`${offer.retailer}-${index}`}>
                <div>
                  <strong>{offer.retailer}</strong>
                  <small>
                    {index === 0 ? "Lowest connected offer" : ""}{" "}
                    {offer.shipping === undefined
                      ? "· Shipping not confirmed"
                      : offer.shipping === 0
                        ? "· No shipping fee"
                        : `· ${new Intl.NumberFormat("en", { style: "currency", currency: offer.currency }).format(offer.shipping)} shipping`}
                  </small>
                </div>
                <strong>
                  {new Intl.NumberFormat("en", {
                    style: "currency",
                    currency: offer.currency,
                  }).format(offer.amount)}
                </strong>
                <a
                  className="button primary"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={offer.url}
                >
                  View offer
                  <ExternalLink size={14} />
                </a>
              </div>
            ))}
          {!prices?.offers.some((offer) => offer.format === offerFormat) && (
            <div className="price-empty">
              <BookOpen size={24} />
              <h4>No verified {offerFormat.toLowerCase()} prices right now.</h4>
              <p>You can still check these stores directly.</p>
            </div>
          )}
          <p className="price-disclaimer">
            {prices?.retailerFeedConnected
              ? "Prices cover connected stores only."
              : "Google Books is connected. Full retailer comparison requires additional price feeds."}{" "}
            Taxes, memberships, and delivery may change the total.{" "}
            {prices &&
              `Checked ${new Date(prices.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`}
          </p>
          {prices?.errors.map((inputEvent) => (
            <p className="provider-error" key={inputEvent}>
              {inputEvent}
            </p>
          ))}
        </>
      )}
      <h4 className="store-heading">Check more places</h4>
      <div className="store-links">
        {(offerFormat === "Audiobook"
          ? [
              {
                name: "Audible",
                url: `https://${profile.preferences.country === "CA" ? "www.audible.ca" : profile.preferences.country === "GB" ? "www.audible.co.uk" : "www.audible.com"}/search?keywords=${encodeURIComponent(selected.title + " " + selected.author)}`,
              },
              {
                name: "Libro.fm",
                url: `https://libro.fm/search?q=${encodeURIComponent(selected.title)}`,
              },
            ]
          : offerFormat === "Ebook"
            ? [
                {
                  name: "Kobo",
                  url: `https://www.kobo.com/${profile.preferences.country.toLowerCase()}/en/search?query=${encodeURIComponent(selected.title)}`,
                },
                {
                  name: "Google Play Books",
                  url: `https://play.google.com/store/search?q=${encodeURIComponent(selected.title)}&c=books`,
                },
              ]
            : [
                {
                  name: "Amazon",
                  url: `https://${profile.preferences.country === "CA" ? "www.amazon.ca" : profile.preferences.country === "GB" ? "www.amazon.co.uk" : "www.amazon.com"}/s?k=${encodeURIComponent(selected.isbn || selected.title + " " + selected.author)}`,
                },
                {
                  name: "WorldCat libraries",
                  url: `https://search.worldcat.org/search?q=${encodeURIComponent(selected.isbn ? "bn:" + selected.isbn : selected.title + " " + selected.author)}`,
                },
              ]
        ).map((source) => (
          <a
            key={source.name}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>
              {source.name}
              <small>Price and availability at store</small>
            </span>
            <ExternalLink size={17} />
          </a>
        ))}
        <a
          href={`https://search.overdrive.com/search?query=${encodeURIComponent(selected.title)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>
            Your library, via OverDrive
            <small>Borrow if your library offers it; holds may apply</small>
          </span>
          <ExternalLink size={17} />
        </a>
      </div>
    </>
  );
}
