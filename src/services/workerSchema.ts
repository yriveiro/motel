import { Schema } from "effect"

// Worker RPC uses structured clone, but encodes through the JSON codec, which
// rejects non-JSON values like Date and walks every payload tree. Opt out so
// values pass through untouched.
export const structuredCloneable = <A>() =>
	Schema.declare((_: unknown): _ is A => true, {
		toCodecJson: () => undefined,
	})

export const StructuredCloneable = structuredCloneable<unknown>()
