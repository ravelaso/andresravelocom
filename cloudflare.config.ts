import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "andresravelocom",
		compatibilityDate: "2026-09-23",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "@astrojs/cloudflare/entrypoints/server",
		observability: {
			enabled: true,
		},
		env: {
			CONTACT_EMAIL: bindings.secret(),
			RESEND_API_KEY: bindings.secret(),
			TURNSTILE_HOSTNAMES: bindings.secret(),
			TURNSTILE_SECRET_KEY: bindings.secret(),
			PHOTOGRAPHY: bindings.r2({
				name: "photography",
				dev: {
					remote: true,
				},
			}),
			ASSETS: bindings.assets(),
		},
	},
});
