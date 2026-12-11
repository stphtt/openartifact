import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default [
	{
		ignores: ["public/**", "dist/**", ".recovered/**", ".wrangler/**", "node_modules/**", "worker-configuration.d.ts", "web/routeTree.gen.ts"],
	},
	js.configs.recommended,
	{
		languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.serviceworker } },
		rules: {
			"no-unused-vars": ["error", { args: "none", ignoreRestSiblings: true, caughtErrors: "none" }],
			eqeqeq: ["error", "always", { null: "ignore" }],
			"no-var": "off",
		},
	},
	{ files: ["*.config.js", "scripts/**/*.mjs"], languageOptions: { globals: { ...globals.node } } },
	...tseslint.configs.recommended.map((c) => ({ ...c, files: ["web/**/*.{ts,tsx}", "*.config.ts"] })),
	{
		files: ["web/**/*.{ts,tsx}", "*.config.ts"],
		plugins: { "react-hooks": reactHooks },
		languageOptions: { globals: { ...globals.browser } },
		rules: { ...reactHooks.configs.recommended.rules },
	},
];
