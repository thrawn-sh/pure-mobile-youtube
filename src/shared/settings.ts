export interface SettingDefinition {
  readonly key: string;
  readonly label: string;
  readonly defaultValue: boolean;
}

// The order here is the order on the options page. Once features exist,
// switch to `as const satisfies` and derive SettingKey from the keys, so that
// every key is checked at compile time.
export const settingDefinitions: readonly SettingDefinition[] = [];

export type SettingKey = string;
export type Settings = Record<SettingKey, boolean>;

function defaultSettings(definitions: readonly SettingDefinition[]): Settings {
  const settings: Settings = {};
  for (const definition of definitions) {
    settings[definition.key] = definition.defaultValue;
  }
  return settings;
}

export async function loadSettings(
  definitions: readonly SettingDefinition[] = settingDefinitions,
): Promise<Settings> {
  const stored = await browser.storage.local.get(null);
  const settings = defaultSettings(definitions);
  for (const definition of definitions) {
    const value = stored[definition.key];
    if (typeof value === "boolean") {
      settings[definition.key] = value;
    }
  }
  return settings;
}

export async function saveSetting(key: SettingKey, value: boolean): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}

export function onSettingsChanged(
  listener: (settings: Settings) => void,
  definitions: readonly SettingDefinition[] = settingDefinitions,
): void {
  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === "local") {
      void loadSettings(definitions).then(listener);
    }
  });
}
