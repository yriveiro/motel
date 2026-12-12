#!/usr/bin/env bun

import "./RegistryEnvBootstrap.js"

import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Effect, Layer } from "effect"
import { CliError, CliOutput, Command, Flag } from "effect/cli"
import packageJson from "../package.json" with { type: "json" }
import { queryCommands } from "./cli.js"
import { applyManagedDaemonEnv } from "./Daemon.js"
import {
	runServiceCommand,
	type ServiceCommandResult,
} from "./ServiceCommand.js"
import { createMotelLifecycle } from "./ServiceLifecycle.js"

const json = (value: unknown) => Console.log(JSON.stringify(value, null, 2))

const userError = (error: unknown) =>
	new CliError.UserError({
		cause: error instanceof Error ? error : new Error(String(error)),
		userMessage: error instanceof Error ? error.message : String(error),
	})

const tui = Command.make("tui", {}, () =>
	Effect.gen(function* () {
		yield* applyManagedDaemonEnv
		yield* Effect.promise(() => import("./index.js"))
	}),
).pipe(Command.withDescription("Launch the telemetry TUI"))

const lifecycle = createMotelLifecycle()

const daemon = Command.make("daemon", {}, () =>
	lifecycle.start.pipe(Effect.mapError(userError), Effect.andThen(json)),
).pipe(
	Command.withAlias("start"),
	Command.withDescription("Ensure the managed telemetry daemon is running"),
)

const status = Command.make("status", {}, () =>
	lifecycle.status.pipe(Effect.mapError(userError), Effect.andThen(json)),
).pipe(Command.withDescription("Print managed daemon status"))

const stop = Command.make("stop", {}, () =>
	lifecycle.stop.pipe(Effect.mapError(userError), Effect.andThen(json)),
).pipe(Command.withDescription("Stop the managed telemetry daemon"))

const restart = Command.make("restart", {}, () =>
	lifecycle.restart.pipe(Effect.mapError(userError), Effect.andThen(json)),
).pipe(Command.withDescription("Restart only the managed telemetry daemon"))

const printServiceResult = (result: ServiceCommandResult) =>
	json(result.kind === "uninstall" ? result.result : result.status)

const serviceInstall = Command.make(
	"install",
	{ replace: Flag.Boolean("replace").pipe(Flag.withDefault(false)) },
	({ replace }) =>
		runServiceCommand({ kind: "install", replace }).pipe(
			Effect.mapError(userError),
			Effect.andThen(printServiceResult),
		),
).pipe(Command.withDescription("Install the per-user Motel LaunchAgent"))

const serviceStatus = Command.make("status", {}, () =>
	runServiceCommand({ kind: "status" }).pipe(
		Effect.mapError(userError),
		Effect.andThen(printServiceResult),
	),
).pipe(Command.withDescription("Print per-user LaunchAgent and daemon status"))

const serviceUninstall = Command.make("uninstall", {}, () =>
	runServiceCommand({ kind: "uninstall" }).pipe(
		Effect.mapError(userError),
		Effect.andThen(printServiceResult),
	),
).pipe(
	Command.withDescription(
		"Unload and remove the per-user Motel LaunchAgent definition",
	),
)

const service = Command.make("service", {}, () =>
	Console.log(`Usage:
  motel service install [--replace]
  motel service status
  motel service uninstall`),
).pipe(
	Command.withDescription("Manage the per-user Motel LaunchAgent"),
	Command.withSubcommands([serviceInstall, serviceStatus, serviceUninstall]),
)

const server = Command.make("server", {}, () =>
	Effect.gen(function* () {
		yield* applyManagedDaemonEnv
		yield* Effect.promise(() => import("./server.js"))
	}),
).pipe(Command.withDescription("Run the telemetry server in the foreground"))

const mcp = Command.make("mcp", {}, () =>
	Effect.promise(() => import("./Mcp.js")),
).pipe(Command.withDescription("Run the Motel MCP server over stdio"))

const motel = Command.make("motel", {}, () =>
	Effect.gen(function* () {
		yield* applyManagedDaemonEnv
		yield* Effect.promise(() => import("./index.js"))
	}),
).pipe(
	Command.withDescription("Local OpenTelemetry ingest and inspection"),
	Command.withSubcommands([
		tui,
		daemon,
		status,
		stop,
		restart,
		service,
		server,
		mcp,
		...queryCommands,
	]),
)

const defaultFormatter = CliOutput.defaultFormatter()
const output = CliOutput.layer({
	...defaultFormatter,
	formatVersion: (_, version) => version,
})

Command.run(motel, { version: packageJson.version }).pipe(
	Effect.provide(Layer.mergeAll(BunServices.layer, output)),
	BunRuntime.runMain,
)
