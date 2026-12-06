import { BookOpen, Headphones, Tablet } from "lucide-react";
import type { Format } from "../catalog";
export default function FormatIcon({ format }: { format: Format }) {
  return format === "Audiobook" ? (
    <Headphones size={16} />
  ) : format === "Ebook" ? (
    <Tablet size={16} />
  ) : (
    <BookOpen size={16} />
  );
}
