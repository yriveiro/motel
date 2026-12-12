import { expect, it } from "bun:test"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./supervisorErrors.js"

it("carries scheduler failures as tagged query errors", () => {
	expect(new QueryOverloaded({ message: "full" }).message).toBe("full")
	expect(new QueryDeadlineExceeded({ message: "slow" })._tag).toBe(
		"QueryDeadlineExceeded",
	)
	expect(new QueryUnavailable({ message: "gone" })._tag).toBe(
		"QueryUnavailable",
	)
})
