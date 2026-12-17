import { viteSingleFile } from "vite-plugin-singlefile";
import { classroom } from "./classroom.js";
const setup = (server) => {
  server.middlewares.use(classroom);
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
