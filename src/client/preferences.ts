// Browsers may block storage in embedded previews or private tabs.
type Key = "quality" | "lang";
const memory: Partial<Record<Key, string>> = {};
export function preference(key: Key) {
  try {
    return memory[key] ?? window.localStorage.getItem(key);
  } catch {
    return memory[key] ?? null;
  }
}
export function remember(key: Key, value: string) {
  memory[key] = value;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Keep this tab usable. */
  }
}
