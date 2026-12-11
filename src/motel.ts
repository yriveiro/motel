#!/usr/bin/env bun

import "./registryEnvBootstrap.js"

import { Effect } from "effect"
import { applyManagedDaemonEnv } from "./daemon.js"
import { MOTEL_VERSION } from "./registry.js"
import {
	parseServiceCommand,
	runServiceCommand,
	serviceUsage,
} from "./serviceCommand.js"
import { createMotelLifecycle } from "./serviceLifecycle.js"

const [command, ...args] = process.argv.slice(2)

const run = async <A>(effect: Effect.Effect<A, Error>): Promise<A> => {
	try {
		return await Effect.runPromise(effect)
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error))
		process.exit(1)
	}
}

switch (command) {
	case undefined:
	case "tui":
	case "ui": {
		await run(applyManagedDaemonEnv)
		await import("./index.js")
		break
	}

	case "daemon":
	case "start": {
		const status = await run(createMotelLifecycle().start)
		console.log(JSON.stringify(status, null, 2))
		break
	}

	case "status": {
		const status = await run(createMotelLifecycle().status)
		console.log(JSON.stringify(status, null, 2))
		break
	}

	case "stop": {
		const status = await run(createMotelLifecycle().stop)
		console.log(JSON.stringify(status, null, 2))
		break
	}

	case "restart": {
		// Restart the daemon or the installed service, then relaunch the TUI
		// against the new process.
		await run(createMotelLifecycle().restart)
		await run(applyManagedDaemonEnv)
		await import("./index.js")
		break
	}

	case "service": {
		const command = parseServiceCommand(args)
		if (command.kind === "help") {
			console.log(serviceUsage)
			break
		}
		if (command.kind === "invalid") {
			console.error(command.message)
			console.error(serviceUsage)
			process.exitCode = 1
			break
		}
		const result = await run(runServiceCommand(command))
		console.log(
			JSON.stringify(
				result.kind === "uninstall" ? result.result : result.status,
				null,
				2,
			),
		)
		break
	}

	case "server": {
		await run(applyManagedDaemonEnv)
		await import("./server.js")
		break
	}

	case "mcp": {
		await import("./mcp.js")
		break
	}

	case "version":
	case "--version":
	case "-v": {
		console.log(MOTEL_VERSION)
		break
	}

	case "help":
	case "--help":
	case "-h": {
		console.log(`Usage:
	motel
	motel tui
	motel daemon
	motel status
	motel stop
	motel restart
	motel server
	motel --version
	motel mcp
	motel service install [--replace]
	motel service status
	motel service uninstall
	motel services
	motel traces [service] [limit]
	motel trace <trace-id>
	motel span <span-id>
	motel trace-spans <trace-id>
	motel search-spans [service] [operation] [parent=<operation>] [attr.key=value ...]
	motel search-traces [service] [operation] [attr.key=value ...]
	motel trace-stats <groupBy> <agg> [service] [attr.key=value ...]
	motel logs [service]
	motel search-logs [service] [body] [attr.key=value ...]
	motel log-stats <groupBy> [service] [attr.key=value ...]
	motel trace-logs <trace-id>
	motel span-logs <span-id>
	motel facets <traces|logs> <field>
	motel instructions
	motel endpoints`)
		break
	}

	default: {
		await run(applyManagedDaemonEnv)
		process.argv = [process.argv[0]!, process.argv[1]!, command, ...args]
		await import("./cli.js")
		break
	}
}
