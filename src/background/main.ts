import { debugReportMessage } from "../content/debug-report";

// The extension's entry in Firefox's menu (under Extensions on Android):
// asks the content script of the open tab to save a debug report. On a tab
// other than m.youtube.com no content script answers, and nothing happens.
browser.action.onClicked.addListener((tab) => {
  if (tab.id !== undefined) {
    browser.tabs.sendMessage(tab.id, debugReportMessage).catch(() => {
      // not m.youtube.com, or the page is still loading
    });
  }
});
