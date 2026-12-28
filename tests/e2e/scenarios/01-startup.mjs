import { expect } from "../lib.mjs";

export default {
  name: "01 Startup: Downloads page with top bar and empty state",
  async run({ ui }) {
    await ui.waitElement("textbox", "Link to download");
    for (const name of [
      "Analyze",
      "Pause all",
      "Resume all",
      "Import URL list…",
      "Subscriptions",
      "Settings",
    ]) {
      expect(await ui.exists("button", name), `missing button: ${name}`);
    }
    expect(await ui.exists("switch", "Smart Mode"), "Smart Mode switch missing");
    expect(
      await ui.eval(`!!document.querySelector('[role=group][aria-label="Filters"]')`),
      "filters group missing",
    );
    await ui.waitFor(`document.body.innerText.includes("No downloads")`, "empty state");
    expect(
      (await ui.text()).includes("Copy a link in your browser and press Ctrl+V"),
      "hint missing",
    );
    expect((await ui.rows()).length === 0, "the list should be empty");
    // With the field empty the Analyze button must not be enabled.
    const disabled = await ui.eval(`${ui.find("button", "Analyze")}[0].disabled`);
    expect(disabled === true, "Analyze should be disabled when the field is empty");
  },
};
