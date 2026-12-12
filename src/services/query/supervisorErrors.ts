import { Schema } from "effect"

export class QueryOverloaded extends Schema.TaggedError<QueryOverloaded>()(
	"QueryOverloaded",
	{
		message: Schema.String,
	},
) {}
export class QueryDeadlineExceeded extends Schema.TaggedError<QueryDeadlineExceeded>()(
	"QueryDeadlineExceeded",
	{
		message: Schema.String,
	},
) {}
export class QueryUnavailable extends Schema.TaggedError<QueryUnavailable>()(
	"QueryUnavailable",
	{
		message: Schema.String,
	},
) {}
