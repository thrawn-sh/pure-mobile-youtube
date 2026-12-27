// In-memory stand-in for the parts of the WebExtension API the extension
// uses. Keys are kept in a Map, so iteration follows insertion order.
type ChangeListener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;

export class BrowserFake {
  readonly #localStorage = new Map<string, unknown>();
  readonly #changeListeners: ChangeListener[] = [];

  readonly storage = {
    local: {
      get: async (keys: string | string[] | null): Promise<Record<string, unknown>> => {
        const wanted = keys === null ? [...this.#localStorage.keys()] : typeof keys === "string" ? [keys] : keys;
        const result: Record<string, unknown> = {};
        for (const key of wanted) {
          if (this.#localStorage.has(key)) {
            result[key] = structuredClone(this.#localStorage.get(key));
          }
        }
        return result;
      },
      set: async (items: Record<string, unknown>): Promise<void> => {
        const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
        for (const [key, newValue] of Object.entries(items)) {
          changes[key] = { oldValue: this.#localStorage.get(key), newValue };
          this.#localStorage.set(key, structuredClone(newValue));
        }
        for (const listener of this.#changeListeners) {
          listener(changes, "local");
        }
      },
    },
    onChanged: {
      addListener: (listener: ChangeListener): void => {
        this.#changeListeners.push(listener);
      },
    },
  };
}
