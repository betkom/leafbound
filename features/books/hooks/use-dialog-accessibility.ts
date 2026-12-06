import type { Dispatch, SetStateAction } from "react";
import { useEffect, useRef } from "react";
import type { Book } from "../catalog";
export function useDialogAccessibility(
  selected: Book | null,
  chat: boolean,
  setSelected: Dispatch<SetStateAction<Book | null>>,
  setChat: Dispatch<SetStateAction<boolean>>,
) {
  const selectedBefore = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!selected && !chat) return;
    selectedBefore.current = document.activeElement as HTMLElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(
      () =>
        document.querySelector<HTMLElement>("[data-dialog] button")?.focus(),
      0,
    );
    const key = (inputEvent: KeyboardEvent) => {
      if (inputEvent.key === "Escape") {
        setSelected(null);
        setChat(false);
      }
      if (inputEvent.key === "Tab") {
        const nodes = Array.from(
          document.querySelectorAll<HTMLElement>(
            "[data-dialog] button, [data-dialog] a, [data-dialog] input, [data-dialog] select, [data-dialog] textarea",
          ),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (!nodes.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (inputEvent.shiftKey && document.activeElement === first) {
          inputEvent.preventDefault();
          last.focus();
        } else if (!inputEvent.shiftKey && document.activeElement === last) {
          inputEvent.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = before;
      document.removeEventListener("keydown", key);
      selectedBefore.current?.focus();
    };
  }, [!!selected, chat]);
}
