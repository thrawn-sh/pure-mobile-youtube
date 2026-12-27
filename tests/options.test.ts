import { beforeEach, describe, expect, it } from "vitest";
import { maximumSegments, renderSettings } from "../src/options/index";
import { sections, settingDefinitions } from "../src/shared/settings";

let form: HTMLFormElement;

async function render(): Promise<void> {
  form = document.createElement("form");
  document.body.append(form);
  await renderSettings(form);
}

async function stored(key: string): Promise<unknown> {
  return (await browser.storage.local.get(key))[key];
}

describe("options page", () => {
  beforeEach(render);

  it("places every setting in a known section", () => {
    const sectionKeys: readonly string[] = sections.map((section) => section.key);
    for (const definition of settingDefinitions) {
      expect(sectionKeys, definition.key).toContain(definition.section);
    }
    expect(form.querySelectorAll(".setting")).toHaveLength(settingDefinitions.length);
  });

  it("shows one group per section, in order", () => {
    const legends = [...form.querySelectorAll("legend")].map((legend) => legend.textContent);
    expect(legends).toEqual(sections.map((section) => section.title));
  });

  it("makes the whole row of a switch its label", () => {
    const row = form.querySelector<HTMLLabelElement>("label.setting");
    const checkbox = row?.querySelector<HTMLInputElement>("input.switch");
    expect(checkbox?.getAttribute("role")).toBe("switch");
    expect(checkbox?.checked).toBe(true);
    row?.querySelector(".setting-description")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(checkbox?.checked).toBe(false);
  });

  it("saves a switch when it is toggled", async () => {
    const checkbox = form.querySelector<HTMLInputElement>("input.switch");
    checkbox?.click();
    expect(await stored("disable-autoplay")).toBe(false);
  });

  it("shows few choices as segments and saves the number", async () => {
    const radios = [...form.querySelectorAll<HTMLInputElement>('input[type="radio"][name="playback-speed"]')];
    expect(radios.length).toBeLessThanOrEqual(maximumSegments);
    expect(radios.map((radio) => radio.checked)).toEqual([true, false, false]);
    radios[1]?.click();
    expect(await stored("playback-speed")).toBe(1.5);
  });

  it("shows many choices as a picker and saves the quality name", async () => {
    const selects = [...form.querySelectorAll("select")];
    expect(selects).toHaveLength(2);
    const [wifi, cellular] = selects;
    expect(wifi?.selectedOptions[0]?.textContent).toBe("720p");
    expect(cellular?.selectedOptions[0]?.textContent).toBe("144p");
    if (cellular !== undefined) {
      cellular.value = String([...cellular.options].findIndex((option) => option.textContent === "360p"));
      cellular.dispatchEvent(new Event("change"));
    }
    expect(await stored("quality-cellular")).toBe("medium");
  });

  it("shows stored values", async () => {
    await browser.storage.local.set({ "hide-comments": false, "playback-speed": 2, "quality-wifi": "hd1080" });
    form.remove();
    await render();
    const comments = form.querySelector<HTMLInputElement>('[aria-labelledby="label-hide-comments"]');
    expect(comments?.checked).toBe(false);
    const speed = [...form.querySelectorAll<HTMLInputElement>('input[name="playback-speed"]')].map((radio) => radio.checked);
    expect(speed).toEqual([false, false, true]);
    expect(form.querySelector("select")?.selectedOptions[0]?.textContent).toBe("1080p");
  });
});
