import { expect, it } from "bun:test"
import { Schema } from "effect"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryReply,
	QueryRequest,
	QueryUnavailable,
} from "./queryRpc.js"

it("carries scheduler failures as tagged query errors", () => {
	expect(new QueryOverloaded({ message: "full" }).message).toBe("full")
	expect(new QueryDeadlineExceeded({ message: "slow" })._tag).toBe(
		"QueryDeadlineExceeded",
	)
	expect(new QueryUnavailable({ message: "gone" })._tag).toBe(
		"QueryUnavailable",
	)
})

it("decodes query requests and replies", () => {
	expect(
		Schema.decodeUnknownSync(QueryRequest)({
			id: 1,
			method: "listServices",
			args: [],
		}),
	).toEqual({ id: 1, method: "listServices", args: [] })
	expect(Schema.decodeUnknownSync(QueryReply)({ _tag: "ready" })).toEqual({
		_tag: "ready",
	})
	expect(
		Schema.decodeUnknownSync(QueryReply)({ _tag: "result", id: 1, value: [1] }),
	).toEqual({ _tag: "result", id: 1, value: [1] })
	expect(
		Schema.decodeUnknownSync(QueryReply)({
			_tag: "error",
			id: 1,
			message: "bad",
		}),
	).toEqual({ _tag: "error", id: 1, message: "bad" })
})
