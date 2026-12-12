import { Schema } from "effect"

export class StoreOverBound extends Schema.TaggedError<StoreOverBound>()(
	"StoreOverBound",
	{
		usedBytes: Schema.Number,
		maxBytes: Schema.Number,
		message: Schema.String,
	},
) {}

export class StoreBackend extends Schema.TaggedError<StoreBackend>()(
	"StoreBackend",
	{
		message: Schema.String,
	},
) {}
