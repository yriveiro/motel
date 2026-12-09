import { describe, expect, it } from "bun:test"
import {
	keyboardZoomScale,
	MIN_VIEW_SPAN,
	type TimelineView,
	WHEEL_ZOOM_IN_SCALE,
	WHEEL_ZOOM_OUT_SCALE,
	wheelZoomScale,
	ZOOM_IN_SCALE,
	ZOOM_OUT_SCALE,
	zoomView,
} from "./waterfallZoom.ts"

const spanOf = (view: TimelineView): number => view.end - view.start

const anchorOf = (view: TimelineView, anchorInView: number): number =>
	view.start + anchorInView * spanOf(view)

describe("zoomView", () => {
	it("zooms in when the scale is above 1", () => {
		const view = zoomView({ start: 0, end: 1 }, 0.5, ZOOM_IN_SCALE)

		expect(spanOf(view)).toBeCloseTo(1 / ZOOM_IN_SCALE, 12)
		expect(spanOf(view)).toBeLessThan(1)
		expect(anchorOf(view, 0.5)).toBeCloseTo(0.5, 12)
	})

	it("zooms out when the scale is below 1", () => {
		const view = zoomView({ start: 0.25, end: 0.75 }, 0.5, ZOOM_OUT_SCALE)

		expect(spanOf(view)).toBeCloseTo(0.5 / ZOOM_OUT_SCALE, 12)
		expect(spanOf(view)).toBeGreaterThan(0.5)
		expect(anchorOf(view, 0.5)).toBeCloseTo(0.5, 12)
	})

	it("keeps the anchor fixed at every position", () => {
		for (const anchor of [0, 0.25, 0.5, 0.75, 1]) {
			const view = zoomView({ start: 0.2, end: 0.6 }, anchor, ZOOM_IN_SCALE)
			expect(anchorOf(view, anchor)).toBeCloseTo(0.2 + anchor * 0.4, 12)
		}
	})

	it("clamps zoom-in at the minimum view span", () => {
		const view = zoomView(
			{ start: 0.5, end: 0.5 + MIN_VIEW_SPAN },
			0.5,
			1_000_000,
		)

		expect(spanOf(view)).toBeCloseTo(MIN_VIEW_SPAN, 12)
	})

	it("clamps zoom-out to the whole trace", () => {
		expect(zoomView({ start: 0.4, end: 0.6 }, 0.5, 0.01)).toEqual({
			start: 0,
			end: 1,
		})
	})

	it("clamps a zoomed window to the left edge", () => {
		const view = zoomView({ start: 0, end: 0.4 }, 0.1, ZOOM_OUT_SCALE)

		expect(view.start).toBe(0)
		expect(spanOf(view)).toBeCloseTo(0.4 / ZOOM_OUT_SCALE, 12)
	})

	it("clamps a zoomed window to the right edge", () => {
		const view = zoomView({ start: 0.6, end: 1 }, 0.9, ZOOM_OUT_SCALE)

		expect(view.end).toBe(1)
		expect(spanOf(view)).toBeCloseTo(0.4 / ZOOM_OUT_SCALE, 12)
	})
})

describe("zoom direction mapping", () => {
	it("maps '+' and '=' to keyboard zoom-in", () => {
		expect(keyboardZoomScale("+")).toBe(ZOOM_IN_SCALE)
		expect(keyboardZoomScale("=")).toBe(ZOOM_IN_SCALE)
		expect(ZOOM_IN_SCALE).toBeGreaterThan(1)
	})

	it("maps '-' to keyboard zoom-out", () => {
		expect(keyboardZoomScale("-")).toBe(ZOOM_OUT_SCALE)
		expect(ZOOM_OUT_SCALE).toBeLessThan(1)
	})

	it("leaves other keys alone", () => {
		expect(keyboardZoomScale("0")).toBeNull()
		expect(keyboardZoomScale("j")).toBeNull()
	})

	it("zooms in when the wheel scrolls up", () => {
		expect(wheelZoomScale(-1)).toBe(WHEEL_ZOOM_IN_SCALE)
		expect(WHEEL_ZOOM_IN_SCALE).toBeGreaterThan(1)
	})

	it("zooms out when the wheel scrolls down", () => {
		expect(wheelZoomScale(1)).toBe(WHEEL_ZOOM_OUT_SCALE)
		expect(WHEEL_ZOOM_OUT_SCALE).toBeLessThan(1)
	})

	it("keeps the previous zoom-in direction for a zero wheel delta", () => {
		expect(wheelZoomScale(0)).toBe(WHEEL_ZOOM_IN_SCALE)
	})
})
