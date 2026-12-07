import { FlatCompat } from "@eslint/eslintrc";
import path from "node:path";
import { fileURLToPath } from "node:url";

const compat = new FlatCompat({
  baseDirectory: path.dirname(fileURLToPath(import.meta.url))
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "next-env.d.ts",
      // Vendored third-party source, ignored by git for the same reason.
      "AdminLTE/**",
      // Local scratch scripts used while verifying a change; never linted and
      // never committed (see .gitignore).
      ".[a-z0-9]*.cjs",
      "scripts/_tmp-*"
    ]
  }
];

export default eslintConfig;
