import { useEffect, useState } from "react";
import type { PriceResult } from "../book-app.types";
import type { Book } from "../catalog";
import { requestJson } from "../client-api";
import { type Profile } from "../recommendations";

export function useBookOffers(
  selected: Book | null,
  modalTab: string,
  profile: Profile,
) {
  const [prices, setPrices] = useState<PriceResult | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceError, setPriceError] = useState("");
  useEffect(() => {
    if (!selected || modalTab !== "Compare formats") return;
    let active = true;
    setPriceLoading(true);
    setPrices(null);
    setPriceError("");
    requestJson<PriceResult>(
      `/api/offers?id=${selected.id}&country=${profile.preferences.country}`,
    )
      .then((data) => {
        if (active) setPrices(data);
      })
      .catch((inputEvent) => {
        if (active) setPriceError(inputEvent.message);
      })
      .finally(() => {
        if (active) setPriceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    selected?.id,
    modalTab,
    profile.preferences.country,
    profile.customBooks?.length,
  ]);
  return { prices, priceLoading, priceError, setPrices, setPriceError };
}
