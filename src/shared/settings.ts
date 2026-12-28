interface CommonSettingDefinition<Key extends string> {
  readonly section: string;
  readonly key: Key;
  readonly label: string;
  readonly description?: string;
  // Shown only while another switch has this value, for a setting that has
  // no effect otherwise.
  readonly shownWhen?: { readonly key: string; readonly value: boolean };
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
  { key: "lists", title: "Home and lists" },
  { key: "watch", title: "Watch page" },
  { key: "shorts", title: "Shorts" },
  { key: "player", title: "Playback" },
] as const;

export type SectionKey = (typeof sections)[number]["key"];

// The order here is the order on the options page, within each section.
export const settingDefinitions = [
  {
    kind: "switch",
    section: "player",
    key: "disable-autoplay",
    label: "Turn off autoplay",
    description: "When a video ends, the next one does not start by itself, in mixes that YouTube puts together either. Your own playlists go on.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "lists",
    key: "hide-recommendations",
    label: "Hide recommendations",
    description: "No video feed on the home page, no related videos below the video and no next video at its end. Playlists and mixes keep their next button.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "lists",
    key: "dim-recommendations",
    label: "Dim related videos while playing",
    description: "The related videos below the video turn grey while it plays.",
    defaultValue: true,
    shownWhen: { key: "hide-recommendations", value: false },
  },
  {
    kind: "switch",
    section: "lists",
    key: "start-on-subscriptions",
    label: "Start on subscriptions",
    description: "YouTube opens your subscriptions instead of the home page, also from the logo. Without signing in, that page stays empty.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "watch",
    key: "hide-comments",
    label: "Hide comments",
    description: "Removes the comment preview below the video and the comments themselves.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "watch",
    key: "hide-likes",
    label: "Hide likes",
    description: "Removes the like and dislike buttons and the number of likes below the video. Subscribe, share and the other buttons stay.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "shorts",
    key: "hide-shorts",
    label: "Hide Shorts",
    description: "Removes Shorts from search results, channel pages and the menu.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "shorts",
    key: "shorts-as-videos",
    label: "Open Shorts as normal videos",
    description: "A Short you open plays in the normal player, so swiping does not take you to the next one.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "watch",
    key: "hide-app-promos",
    label: "Hide app promotions",
    description: "Removes the “Open app” button and banners that advertise the YouTube app.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "lists",
    key: "stop-infinite-scroll",
    label: "Stop endless scrolling",
    description: "Search results and other lists end after the first page instead of loading more as you scroll.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "disable-captions",
    label: "Turn off subtitles",
    description: "Every video starts without subtitles, including automatically translated ones.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "original-audio",
    label: "Play the original audio",
    description: "Plays the original audio track instead of a dubbed version, where the video has one.",
    defaultValue: true,
  },
  {
    kind: "switch",
    section: "player",
    key: "stable-volume",
    label: "Stable volume",
    description: "Evens out quiet and loud passages where the video supports it. Turning this off here only stops switching it on; to turn it off, use the player's settings.",
    defaultValue: true,
  },
  {
    kind: "choice",
    section: "player",
    key: "playback-speed",
    label: "Playback speed",
    description: "The speed every video starts at.",
    choices: [
      { value: 1, label: "1×" },
      { value: 1.5, label: "1.5×" },
      { value: 2, label: "2×" },
    ],
    defaultValue: 1,
  },
  {
    kind: "choice",
    section: "player",
    key: "quality",
    label: "Video quality",
    // Firefox for Android does not tell pages whether it is on Wi-Fi or
    // mobile data (navigator.connection was removed in Firefox 99), so one
    // quality applies on every network.
    description: "The quality every video starts in, or the next lower one the video offers. Auto lets YouTube choose.",
    choices: qualityChoices,
    defaultValue: "auto",
  },
  {
    kind: "switch",
    section: "player",
    key: "landscape-video-only",
    label: "Video only when sideways",
    description: "When you turn your phone or tablet sideways, the video fills the screen and everything else is hidden.",
    defaultValue: true,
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
