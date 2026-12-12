import { mkdirSync, readFileSync } from "node:fs"
import * as esbuild from "esbuild"

const debugDoc = readFileSync("skills/motel-debug/SKILL.md", "utf8")
const effectDoc = readFileSync(
	"skills/motel-debug/references/effect.md",
	"utf8",
)

mkdirSync("dist/workerd/store", { recursive: true })

await esbuild.build({
	entryPoints: ["src/workerd.ts"],
	bundle: true,
	outfile: "dist/workerd/worker.js",
	platform: "neutral",
	format: "esm",
	target: "es2023",
	external: ["cloudflare:workers", "node:*"],
	define: {
		__MOTEL_DEBUG_DOC_TEXT__: JSON.stringify(debugDoc),
		__MOTEL_EFFECT_DOC_TEXT__: JSON.stringify(effectDoc),
	},
	logLevel: "info",
})
