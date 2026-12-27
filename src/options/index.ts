import { loadSettings, saveSetting, settingDefinitions } from "../shared/settings";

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
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings[definition.key] ?? definition.defaultValue;
    checkbox.addEventListener("change", () => {
      void saveSetting(definition.key, checkbox.checked);
    });
    label.append(text, checkbox);
    form.append(label);
  }
}

void renderSettings();
