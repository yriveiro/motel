import { RegistryProvider } from "@effect/atom-react"
import { createCliRenderer } from "@opentui/core"
import { createRoot } from "@opentui/react"
import { queryRuntime } from "./runtime.js"
import { StartupGate } from "./StartupGate.js"
import { startupBenchMark } from "./startupBench.js"

startupBenchMark("index_module_loaded")

const renderer = await createCliRenderer({
	exitOnCtrlC: false,
	screenMode: "alternate-screen",
	onDestroy: () => {
		void queryRuntime
			.dispose()
			.catch(async (error) => {
				const message =
					error instanceof Error
						? (error.stack ?? error.message)
						: String(error)
				await Bun.write(
					Bun.stderr,
					`motel: failed to dispose the query runtime: ${message}\n`,
				)
			})
			.finally(() => process.exit(0))
	},
})

startupBenchMark("renderer_ready")

createRoot(renderer).render(
	<RegistryProvider>
		<StartupGate />
	</RegistryProvider>,
)

startupBenchMark("root_render_called")
