import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "cdk.out/**", "android/**/build/**", "android/.gradle/**", "_node_modules_incomplete/**", "next-env.d.ts"])
]);
