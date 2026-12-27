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

function choiceControl(definition: ChoiceSettingDefinition, value: number): HTMLElement {
  const select = document.createElement("select");
  for (const choice of definition.choices) {
    const option = document.createElement("option");
    option.value = String(choice.value);
    option.textContent = choice.label;
    option.selected = choice.value === value;
    select.append(option);
  }
  select.addEventListener("change", () => {
    void saveSetting(definition.key, Number(select.value));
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
