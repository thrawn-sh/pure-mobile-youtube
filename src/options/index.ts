import {
  loadSettings,
  saveSetting,
  sections,
  settingDefinitions,
  type ChoiceSettingDefinition,
  type SettingDefinition,
  type SwitchSettingDefinition,
} from "../shared/settings";

// Up to this many choices are shown as segments side by side; more open the
// platform's own picker, which on Android fills the screen.
export const maximumSegments = 4;

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className?: string, text?: string): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag);
  if (className !== undefined) {
    created.className = className;
  }
  if (text !== undefined) {
    created.textContent = text;
  }
  return created;
}

function settingText(definition: SettingDefinition, labelId: string): HTMLElement {
  const text = element("span", "setting-text");
  const label = element("span", "setting-label", definition.label);
  label.id = labelId;
  text.append(label);
  if (definition.description !== undefined) {
    text.append(element("span", "setting-description", definition.description));
  }
  return text;
}

function switchRow(definition: SwitchSettingDefinition, value: boolean): HTMLElement {
  const row = element("label", "setting");
  const labelId = `label-${definition.key}`;
  const checkbox = element("input", "switch");
  checkbox.type = "checkbox";
  checkbox.setAttribute("role", "switch");
  checkbox.dataset.key = definition.key;
  checkbox.setAttribute("aria-labelledby", labelId);
  checkbox.checked = value;
  checkbox.addEventListener("change", () => {
    void saveSetting(definition.key, checkbox.checked);
  });
  row.append(settingText(definition, labelId), checkbox);
  return row;
}

function choiceRow(definition: ChoiceSettingDefinition, value: number | string): HTMLElement {
  const row = element("div", "setting");
  const labelId = `label-${definition.key}`;
  row.append(settingText(definition, labelId));
  if (definition.choices.length <= maximumSegments) {
    const segments = element("div", "segments");
    segments.setAttribute("role", "radiogroup");
    segments.setAttribute("aria-labelledby", labelId);
    for (const choice of definition.choices) {
      const option = element("label");
      const radio = element("input");
      radio.type = "radio";
      radio.name = definition.key;
      radio.checked = choice.value === value;
      radio.addEventListener("change", () => {
        if (radio.checked) {
          void saveSetting(definition.key, choice.value);
        }
      });
      option.append(radio, element("span", undefined, choice.label));
      segments.append(option);
    }
    row.append(segments);
  } else {
    const select = element("select");
    select.setAttribute("aria-labelledby", labelId);
    // The options carry the index of the choice, so that numbers and texts
    // come back with their type.
    definition.choices.forEach((choice, index) => {
      const option = element("option", undefined, choice.label);
      option.value = String(index);
      select.append(option);
    });
    // after all options are in, so that adding one cannot reset the selection
    select.value = String(definition.choices.findIndex((choice) => choice.value === value));
    select.addEventListener("change", () => {
      const choice = definition.choices[Number(select.value)];
      if (choice !== undefined) {
        void saveSetting(definition.key, choice.value);
      }
    });
    row.append(select);
  }
  return row;
}

// A setting with shownWhen follows the switch it depends on, indented
// below it, and shows only while that switch has the given value.
function showWhen(row: HTMLElement, definition: SettingDefinition, form: HTMLElement): void {
  const condition = definition.shownWhen;
  if (condition === undefined) {
    return;
  }
  const parent = form.querySelector<HTMLInputElement>(`input.switch[data-key="${condition.key}"]`);
  if (parent === null) {
    return;
  }
  row.classList.add("dependent");
  const update = (): void => {
    row.hidden = parent.checked !== condition.value;
  };
  update();
  parent.addEventListener("change", update);
}

export async function renderSettings(form: HTMLElement): Promise<void> {
  const settings = await loadSettings();
  for (const section of sections) {
    const fieldset = element("fieldset");
    fieldset.append(element("legend", undefined, section.title));
    const group = element("div", "group");
    for (const definition of settingDefinitions) {
      if (definition.section !== section.key) {
        continue;
      }
      const row =
        definition.kind === "switch"
          ? switchRow(definition, settings[definition.key])
          : choiceRow(definition, settings[definition.key]);
      group.append(row);
      showWhen(row, definition, group);
    }
    fieldset.append(group);
    form.append(fieldset);
  }
}
