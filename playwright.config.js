export default {
  testDir: "e2e",
  use: {
    launchOptions: { slowMo: process.env.APP_DEMO ? 150 : 0 },
    video: process.env.APP_DEMO ? "on" : "off",
    baseURL: process.env.TEST_BASE_URL || "http://127.0.0.1:5192",
  },
  webServer: process.env.TEST_BASE_URL
    ? undefined
    : {
        command: "npm start",
        url: "http://127.0.0.1:5192",
        env: {
          CLASS_DB: ":memory:",
          DATABASE_URL: process.env.TEST_DATABASE_URL || "",
          HOST: "127.0.0.1",
          PORT: "5192",
        },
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
