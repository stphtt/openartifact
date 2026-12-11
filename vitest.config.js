import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Tests run inside the Workers runtime against local D1/R2/assets built from wrangler.jsonc.
export default defineConfig(async () => ({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: "./wrangler.jsonc" },
			miniflare: {
				// Vitest's own runner imports node:* modules; the deployed Worker does not need this flag.
				compatibilityFlags: ["nodejs_compat"],
				bindings: {
					SECRET: "test-secret",
					TEST_MIGRATIONS: await readD1Migrations("migrations"),
				},
			},
		}),
	],
	test: { include: ["test/**/*.test.js"], setupFiles: ["./test/setup.js"] },
}));
