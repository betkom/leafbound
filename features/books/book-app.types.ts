import type { Format } from "./catalog";
export type Offer = {
  retailer: string;
  format: Format;
  amount: number;
  currency: string;
  url: string;
  shipping?: number;
};
export type PriceResult = {
  offers: Offer[];
  currency: string;
  checkedAt: string;
  errors: string[];
  retailerFeedConnected: boolean;
};
export type Message = {
  role: "user" | "assistant";
  content: string;
  books?: string[];
  mode?: string;
};
