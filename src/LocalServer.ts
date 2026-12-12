import path from "node:path"
import * as BunHttpServer from "@effect/platform-bun/BunHttpServer"
import { Effect, Layer } from "effect"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpStaticServer from "effect/http/HttpStaticServer"
import { config } from "./Config.js"
import {
	type MotelHealthPayload,
	MotelHttpAppLive,
	MotelHttpMaxBodySizeLive,
	MotelHttpMiddleware,
	MotelHttpTracerDisabledLive,
} from "./HttpServer.js"
import {
	MOTEL_SERVICE_ID,
	MOTEL_VERSION,
	processIdentity,
	removeRegistryEntry,
	writeRegistryEntry,
} from "./Registry.js"
import { AsyncIngestLive } from "./services/ingest/AsyncIngest.js"
import { ReadonlyStoreBridgeLive } from "./services/query/ReadonlyStoreBridge.js"
import { getIngestReadiness } from "./services/telemetry/IngestReadiness.js"

let serverStartedAt: string = new Date().toISOString()

const healthPayload = (): MotelHealthPayload => ({
	ok: true,
	service: MOTEL_SERVICE_ID,
	databasePath: config.otel.databasePath,
	pid: process.pid,
	url: config.otel.baseUrl,
	workdir: process.cwd(),
	startedAt: serverStartedAt,
	version: MOTEL_VERSION,
	instanceId: process.env.MOTEL_DAEMON_INSTANCE_ID?.trim(),
	ingest: getIngestReadiness(),
})

const DOC_FILES: Readonly<Record<string, string>> = {
	debug: path.resolve(import.meta.dir, "../skills/motel-debug/SKILL.md"),
	effect: path.resolve(
		import.meta.dir,
		"../skills/motel-debug/references/effect.md",
	),
}

const WEB_DIST_DIR = path.resolve(import.meta.dir, "../web/dist")
const StaticLayer = HttpStaticServer.layer({
	root: WEB_DIST_DIR,
	spa: true,
})

const RegistryLayer = Layer.effectDiscard(
	Effect.acquireRelease(
		Effect.sync(() => {
			serverStartedAt = new Date().toISOString()
			try {
				writeRegistryEntry({
					pid: process.pid,
					url: config.otel.baseUrl,
					workdir: process.cwd(),
					startedAt: serverStartedAt,
					version: MOTEL_VERSION,
					databasePath: config.otel.databasePath,
					instanceId: process.env.MOTEL_DAEMON_INSTANCE_ID?.trim(),
					processIdentity: processIdentity(process.pid) ?? undefined,
				})
			} catch (err) {
				console.warn(
					`motel: failed to write registry entry: ${(err as Error).message}`,
				)
			}
		}),
		() => Effect.sync(() => removeRegistryEntry(process.pid)),
	),
)

export const ServerLive = HttpRouter.serve(
	Layer.mergeAll(
		MotelHttpAppLive({ health: healthPayload, docs: DOC_FILES }),
		StaticLayer,
		RegistryLayer,
	),
	{
		middleware: MotelHttpMiddleware(config.otel.maxBodySizeMb),
	},
).pipe(
	Layer.provide(MotelHttpTracerDisabledLive),
	Layer.provideMerge(AsyncIngestLive),
	Layer.provideMerge(ReadonlyStoreBridgeLive),
	Layer.provideMerge(
		BunHttpServer.layer({
			port: config.otel.port,
			hostname: config.otel.host,
			idleTimeout: Math.ceil(config.otel.queryDeadlineMs / 1000) + 5,
			reusePort: true,
			routes: {
				"/api/health": () => Response.json(healthPayload()),
			},
		}),
	),
	Layer.provide(MotelHttpMaxBodySizeLive(config.otel.maxBodySizeMb)),
)
