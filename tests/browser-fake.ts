// In-memory stand-in for the parts of the WebExtension API the extension
// uses. Keys are kept in a Map, so iteration follows insertion order.
type MessageListener = (message: unknown) => void;
type ActionListener = (tab: { id?: number }) => void;
type ChangeListener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;

export class BrowserFake {
  readonly #localStorage = new Map<string, unknown>();
  readonly #changeListeners: ChangeListener[] = [];
  readonly #messageListeners: MessageListener[] = [];
  readonly #actionListeners: ActionListener[] = [];
  // the tab whose content script receives messages sent to tabs
  contentScriptTab = 1;

  readonly runtime = {
    getManifest: (): { version: string } => ({ version: "0.0.0-test" }),
    onMessage: {
      addListener: (listener: MessageListener): void => {
        this.#messageListeners.push(listener);
      },
    },
  };

  readonly tabs = {
    sendMessage: async (tabId: number, message: unknown): Promise<void> => {
      if (tabId !== this.contentScriptTab || this.#messageListeners.length === 0) {
        throw new Error("Could not establish connection. Receiving end does not exist.");
      }
      for (const listener of this.#messageListeners) {
        listener(message);
      }
    },
  };

  readonly action = {
    onClicked: {
      addListener: (listener: ActionListener): void => {
        this.#actionListeners.push(listener);
      },
    },
  };

  // The user picks the extension in Firefox's menu.
  clickAction(tab: { id?: number }): void {
    for (const listener of this.#actionListeners) {
      listener(tab);
    }
  }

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
