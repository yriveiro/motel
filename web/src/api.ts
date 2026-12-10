import { MotelHttpApi } from "@motel/httpApi"
import { Duration, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { AtomHttpApi } from "effect/reactivity"

export const MotelClient = AtomHttpApi.Service()("MotelClient", {
	api: MotelHttpApi,
	httpClient: FetchHttpClient.layer,
	baseUrl: window.location.origin,
})

export const queryRetention = {
	timeToLive: "5 minutes",
	staleTime: "10 seconds",
} as const

export const defaultLookback = Duration.minutes(60)
