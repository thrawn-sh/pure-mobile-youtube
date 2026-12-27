export interface SettingDefinition<Key extends string = string> {
  readonly key: Key;
  readonly label: string;
  readonly defaultValue: boolean;
}

// The order here is the order on the options page.
export const settingDefinitions = [
  { key: "disable-autoplay", label: "No autoplay of the next video", defaultValue: true },
  { key: "hide-recommendations", label: "Hide recommendations", defaultValue: true },
  { key: "hide-comments", label: "Hide comments", defaultValue: true },
  { key: "disable-captions", label: "No subtitles", defaultValue: true },
  { key: "original-audio", label: "Original audio instead of automatic dubbing", defaultValue: true },
] as const satisfies readonly SettingDefinition[];

export type SettingKey = (typeof settingDefinitions)[number]["key"];
export type Settings = Record<SettingKey, boolean>;

export async function readSettings<Key extends string>(
  definitions: readonly SettingDefinition<Key>[],
): Promise<Record<Key, boolean>> {
  const stored = await browser.storage.local.get(null);
  const settings = {} as Record<Key, boolean>;
  for (const definition of definitions) {
    const value = stored[definition.key];
    settings[definition.key] = typeof value === "boolean" ? value : definition.defaultValue;
  }
  return settings;
}

export function watchSettings<Key extends string>(
  definitions: readonly SettingDefinition<Key>[],
  listener: (settings: Record<Key, boolean>) => void,
): void {
  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === "local") {
      void readSettings(definitions).then(listener);
    }
  });
}

export function loadSettings(): Promise<Settings> {
  return readSettings(settingDefinitions);
}

export function onSettingsChanged(listener: (settings: Settings) => void): void {
  watchSettings(settingDefinitions, listener);
}

export async function saveSetting(key: string, value: boolean): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}
