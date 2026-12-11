import js from "@eslint/js";
import globals from "globals";

export default [
	{
		ignores: ["public/**", "dist/**", ".recovered/**", ".wrangler/**", "node_modules/**", "worker-configuration.d.ts", "web/**", "*.config.ts"],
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
];
