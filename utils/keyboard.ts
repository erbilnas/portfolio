const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  };

  if (el.isContentEditable) return true;
  if (el.tagName && TYPING_TAGS.has(el.tagName)) return true;
  if (typeof el.closest === "function") {
    return Boolean(
      el.closest("input, textarea, select, [contenteditable='true']"),
    );
  }
  return false;
}

export function isPaletteHotkey(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}): boolean {
  return (
    event.key.toLowerCase() === "k" &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey
  );
}

export function isTerminalHotkey(event: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  return event.key === "`" || event.key === "~";
}
