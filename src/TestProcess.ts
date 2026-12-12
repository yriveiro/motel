export type ProcessResult = {
	readonly code: number
	readonly stdout: string
	readonly stderr: string
}

export const runProcess = async (
	cmd: ReadonlyArray<string>,
	options: { readonly cwd?: string; readonly env?: NodeJS.ProcessEnv } = {},
): Promise<ProcessResult> => {
	const proc = Bun.spawn({
		cmd: [...cmd],
		cwd: options.cwd,
		env: options.env,
		stdout: "pipe",
		stderr: "pipe",
	})
	const [stdout, stderr] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	])
	return { code: await proc.exited, stdout, stderr }
}
