export interface SwitchSettingDefinition<Key extends string = string> {
  readonly kind: "switch";
  readonly key: Key;
  readonly label: string;
  readonly defaultValue: boolean;
}

export interface Choice {
  readonly value: number | string;
  readonly label: string;
}

export interface ChoiceSettingDefinition<Key extends string = string> {
  readonly kind: "choice";
  readonly key: Key;
  readonly label: string;
  readonly choices: readonly Choice[];
  readonly defaultValue: number | string;
}

export type SettingDefinition<Key extends string = string> = SwitchSettingDefinition<Key> | ChoiceSettingDefinition<Key>;

// The values are the quality names of the YouTube player, lowest first;
// "auto" leaves the choice to the player.
export const qualityChoices = [
  { value: "auto", label: "Auto" },
  { value: "tiny", label: "144p" },
  { value: "small", label: "240p" },
  { value: "medium", label: "360p" },
  { value: "large", label: "480p" },
  { value: "hd720", label: "720p" },
  { value: "hd1080", label: "1080p" },
] as const satisfies readonly Choice[];

export type Quality = (typeof qualityChoices)[number]["value"];

// The order here is the order on the options page.
export const settingDefinitions = [
  { kind: "switch", key: "disable-autoplay", label: "No autoplay of the next video", defaultValue: true },
  { kind: "switch", key: "hide-recommendations", label: "Hide recommendations", defaultValue: true },
  { kind: "switch", key: "hide-comments", label: "Hide comments", defaultValue: true },
  { kind: "switch", key: "disable-captions", label: "No subtitles", defaultValue: true },
  { kind: "switch", key: "original-audio", label: "Original audio instead of automatic dubbing", defaultValue: true },
  {
    kind: "choice",
    key: "playback-speed",
    label: "Playback speed",
    choices: [
      { value: 1, label: "1×" },
      { value: 1.5, label: "1.5×" },
      { value: 2, label: "2×" },
    ],
    defaultValue: 1,
  },
  {
    kind: "choice",
    key: "quality-wifi",
    label: "Quality on Wi-Fi",
    choices: qualityChoices,
    defaultValue: "hd720",
  },
  {
    kind: "choice",
    key: "quality-cellular",
    label: "Quality on mobile data",
    choices: qualityChoices,
    defaultValue: "tiny",
  },
] as const satisfies readonly SettingDefinition[];

type Definition = (typeof settingDefinitions)[number];
type SettingValue<D extends SettingDefinition> = D extends ChoiceSettingDefinition ? D["choices"][number]["value"] : boolean;
type ValuesOf<D extends SettingDefinition> = { -readonly [Each in D as Each["key"]]: SettingValue<Each> };

export type SettingKey = Definition["key"];
export type SwitchSettingKey = Extract<Definition, { kind: "switch" }>["key"];
export type Settings = ValuesOf<Definition>;

function isValid(definition: SettingDefinition, value: unknown): boolean {
  if (definition.kind === "switch") {
    return typeof value === "boolean";
  }
  return definition.choices.some((choice) => choice.value === value);
}

export async function readSettings<D extends SettingDefinition>(definitions: readonly D[]): Promise<ValuesOf<D>> {
  const stored = await browser.storage.local.get(null);
  const settings: Record<string, unknown> = {};
  for (const definition of definitions) {
    const value = stored[definition.key];
    settings[definition.key] = isValid(definition, value) ? value : definition.defaultValue;
  }
  return settings as ValuesOf<D>;
}

export function watchSettings<D extends SettingDefinition>(
  definitions: readonly D[],
  listener: (settings: ValuesOf<D>) => void,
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

export async function saveSetting(key: string, value: boolean | number | string): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}
