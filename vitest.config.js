import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "frontend/src/setupTests.js",
    css: true,
    env: {
      // backend/models/index.js constructs a Sequelize instance at import
      // time, so loading it in tests needs a valid (never-connected-to)
      // config. "postgres" is used because `pg` is already a dependency.
      NODE_ENV: "test",
      TEST_DB_DIALECT: "postgres",
      TEST_DB_USERNAME: "test",
      TEST_DB_PASSWORD: "test",
      TEST_DB_NAME: "test",
      TEST_DB_HOSTNAME: "localhost",
    },
  },
});
