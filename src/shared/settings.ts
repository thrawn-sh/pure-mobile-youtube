interface CommonSettingDefinition<Key extends string> {
  readonly section: string;
  readonly key: Key;
  readonly label: string;
  readonly description?: string;
}

export interface SwitchSettingDefinition<Key extends string = string> extends CommonSettingDefinition<Key> {
  readonly kind: "switch";
  readonly defaultValue: boolean;
}

export interface Choice {
  readonly value: number | string;
  readonly label: string;
}

export interface ChoiceSettingDefinition<Key extends string = string> extends CommonSettingDefinition<Key> {
  readonly kind: "choice";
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

export const sections = [
  { key: "distractions", title: "Distractions" },
  { key: "player", title: "Player" },
  { key: "quality", title: "Quality" },
] as const;

export type SectionKey = (typeof sections)[number]["key"];

// The order here is the order on the options page, within each section.
export const settingDefinitions = [
  {
    kind: "switch",
    section: "distractions",
    key: "disable-autoplay",
    label: "No autoplay",
    description: "The next video does not start by itself.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "hide-recommendations",
    label: "Hide recommendations",
    description: "No feed on the home page, no related videos below a video.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "hide-comments",
    label: "Hide comments",
    description: "Neither the preview below the video nor the comments panel.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "hide-like-subscribe",
    label: "Hide like and subscribe",
    description: "No like, dislike or subscribe buttons below the video.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "hide-shorts",
    label: "Hide Shorts",
    description: "No Shorts shelves, no Shorts tab, no Shorts in search results.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "shorts-as-videos",
    label: "Shorts as normal videos",
    description: "A Short opens in the normal player, without swiping on to the next one.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "hide-app-promos",
    label: "Hide app promotions",
    description: "No “Open app” button and no banners for the YouTube app.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "distractions",
    key: "stop-infinite-scroll",
    label: "Stop endless scrolling",
    description: "Lists such as search results end after the first page instead of loading more.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "disable-captions",
    label: "No subtitles",
    description: "Also no automatically translated subtitles.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "original-audio",
    label: "Original audio",
    description: "The original audio track instead of an automatic dubbing.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "stable-volume",
    label: "Stable volume",
    description: "Evens out quiet and loud passages, where the video offers it. Switched off here, it stays as last set in the player's settings.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "landscape-video-only",
    label: "Video only when sideways",
    description: "Turned sideways on a touch screen, the video fills the screen and everything else is hidden.",
    defaultValue: true,
  },
  {
    kind: "choice",
    section: "player",
    key: "playback-speed",
    label: "Playback speed",
    description: "Set when a video starts; change it in the player as usual.",
    choices: [
      { value: 1, label: "1×" },
      { value: 1.5, label: "1.5×" },
      { value: 2, label: "2×" },
    ],
    defaultValue: 1,
  },
  {
    kind: "choice",
    section: "quality",
    key: "quality-wifi",
    label: "On Wi-Fi",
    description: "Or the next lower quality the video offers.",
    choices: qualityChoices,
    defaultValue: "hd720",
  },
  {
    kind: "choice",
    section: "quality",
    key: "quality-cellular",
    label: "On mobile data",
    description: "Also used when the network is unknown.",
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

function settingsFrom<D extends SettingDefinition>(definitions: readonly D[], stored: Record<string, unknown>): ValuesOf<D> {
  const settings: Record<string, unknown> = {};
  for (const definition of definitions) {
    const value = stored[definition.key];
    settings[definition.key] = isValid(definition, value) ? value : definition.defaultValue;
  }
  return settings as ValuesOf<D>;
}

export async function readSettings<D extends SettingDefinition>(definitions: readonly D[]): Promise<ValuesOf<D>> {
  let stored: Record<string, unknown> = {};
  try {
    stored = await browser.storage.local.get(null);
  } catch {
    // the storage cannot be read (a damaged profile, the extension being
    // updated): the defaults apply
  }
  return settingsFrom(definitions, stored);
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

export function defaultSettings(): Settings {
  return settingsFrom(settingDefinitions, {});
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
