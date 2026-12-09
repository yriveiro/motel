import { MotelHttpApi } from "@motel/httpApi"
import { Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { AtomHttpApi } from "effect/reactivity"

export const MotelClient = AtomHttpApi.Service()("MotelClient", {
	api: MotelHttpApi,
	httpClient: FetchHttpClient.layer,
	baseUrl: window.location.origin,
})
