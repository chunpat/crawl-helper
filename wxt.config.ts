import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-vue"],

  manifest: {
    name: "CrawlHelper",
    description: "Collect and export HTML/DOM content from web pages",
    version: "0.1.0",
    permissions: [
      "activeTab",
      "storage",
      "downloads",
      "contextMenus",
      "scripting",
      "notifications",
    ],
    host_permissions: ["http://*/*", "https://*/*"],
    action: {
      default_title: "CrawlHelper",
      default_popup: "popup.html",
    },
    options_ui: {
      page: "options.html",
      open_in_tab: true,
    },
  },
});
