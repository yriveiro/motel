import { describe, expect, it } from "bun:test"
import { severityTextFromNumber } from "./Otlp.ts"

describe("severityTextFromNumber", () => {
	it("maps each OTLP severity range to its text bucket", () => {
		expect(severityTextFromNumber(0)).toBeUndefined()
		expect(severityTextFromNumber(1)).toBe("TRACE")
		expect(severityTextFromNumber(4)).toBe("TRACE")
		expect(severityTextFromNumber(5)).toBe("DEBUG")
		expect(severityTextFromNumber(8)).toBe("DEBUG")
		expect(severityTextFromNumber(9)).toBe("INFO")
		expect(severityTextFromNumber(12)).toBe("INFO")
		expect(severityTextFromNumber(13)).toBe("WARN")
		expect(severityTextFromNumber(16)).toBe("WARN")
		expect(severityTextFromNumber(17)).toBe("ERROR")
		expect(severityTextFromNumber(20)).toBe("ERROR")
		expect(severityTextFromNumber(21)).toBe("FATAL")
		expect(severityTextFromNumber(24)).toBe("FATAL")
		expect(severityTextFromNumber(25)).toBeUndefined()
	})

	it("returns undefined for absent numbers (caller falls back to INFO)", () => {
		expect(severityTextFromNumber(undefined)).toBeUndefined()
	})
})
