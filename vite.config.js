import { viteSingleFile } from "vite-plugin-singlefile";
const setup = (server) => {
  server.middlewares.use(async (req, res, next) => {
    try {
      const { classroom } = await import("./classroom.js");
      await classroom(req, res, next);
    } catch (error) {
      next(error);
    }
  });
};
export default {
  base: "./",
  plugins: [
    viteSingleFile(),
    {
      name: "classroom",
      configureServer: setup,
      configurePreviewServer: setup,
    },
  ],
  server: {
    fs: { deny: ["**/.env*", "**/.git/**", "**/*.sqlite*", "**/*.{crt,pem}"] },
  },
};
