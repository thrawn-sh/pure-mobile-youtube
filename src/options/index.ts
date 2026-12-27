import {
  loadSettings,
  saveSetting,
  settingDefinitions,
  type ChoiceSettingDefinition,
  type SwitchSettingDefinition,
} from "../shared/settings";

function switchControl(definition: SwitchSettingDefinition, value: boolean): HTMLElement {
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = value;
  checkbox.addEventListener("change", () => {
    void saveSetting(definition.key, checkbox.checked);
  });
  return checkbox;
}

function choiceControl(definition: ChoiceSettingDefinition, value: number | string): HTMLElement {
  const select = document.createElement("select");
  // The options carry the index of the choice, so that numbers and texts
  // come back with their type.
  definition.choices.forEach((choice, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = choice.label;
    option.selected = choice.value === value;
    select.append(option);
  });
  select.addEventListener("change", () => {
    const choice = definition.choices[Number(select.value)];
    if (choice !== undefined) {
      void saveSetting(definition.key, choice.value);
    }
  });
  return select;
}

async function renderSettings(): Promise<void> {
  const form = document.getElementById("settings");
  if (form === null) {
    return;
  }
  const settings = await loadSettings();
  for (const definition of settingDefinitions) {
    const label = document.createElement("label");
    const text = document.createElement("span");
    text.textContent = definition.label;
    const control =
      definition.kind === "switch"
        ? switchControl(definition, settings[definition.key])
        : choiceControl(definition, settings[definition.key]);
    label.append(text, control);
    form.append(label);
  }
}

void renderSettings();
