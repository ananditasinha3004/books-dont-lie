export default {
  testDir: "e2e",
  use: {
    launchOptions: { slowMo: process.env.APP_DEMO ? 150 : 0 },
    baseURL: "http://127.0.0.1:5192",
  },
  webServer: {
    command: "npm start -- --host 127.0.0.1 --port 5192 --strictPort",
    url: "http://127.0.0.1:5192",
    env: { CLASS_DB: ":memory:" },
  },
  projects: [
    { name: "desktop", use: { channel: "chrome" } },
    {
      name: "mobile",
      use: { channel: "chrome", viewport: { width: 375, height: 812 } },
    },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
};
