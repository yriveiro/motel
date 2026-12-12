import { loadConfig, parsePositiveInt, resolveUrl } from "./ConfigLoader.js"

export { loadConfig, parsePositiveInt }

const loaded = loadConfig()

export const config = { otel: loaded.otel } as const
export const explicitServiceName = loaded.explicitServiceName
const parsedBaseUrl = new URL(
	config.otel.baseUrl.endsWith("/")
		? config.otel.baseUrl
		: `${config.otel.baseUrl}/`,
)
export const resolveOtelUrl = (path: string) => resolveUrl(parsedBaseUrl, path)
