export type TimelineView = {
	readonly start: number
	readonly end: number
}

const MAX_ZOOM = 10_000
export const MIN_VIEW_SPAN = 1 / MAX_ZOOM

export const ZOOM_IN_SCALE = 1.5
export const ZOOM_OUT_SCALE = 1 / ZOOM_IN_SCALE
export const WHEEL_ZOOM_IN_SCALE = 1.15
export const WHEEL_ZOOM_OUT_SCALE = 1 / WHEEL_ZOOM_IN_SCALE

export const keyboardZoomScale = (key: string): number | null => {
	if (key === "+" || key === "=") return ZOOM_IN_SCALE
	if (key === "-") return ZOOM_OUT_SCALE
	return null
}

export const wheelZoomScale = (deltaY: number): number =>
	deltaY > 0 ? WHEEL_ZOOM_OUT_SCALE : WHEEL_ZOOM_IN_SCALE

export const zoomView = (
	view: TimelineView,
	anchorInView: number,
	scale: number,
): TimelineView => {
	const span = view.end - view.start
	const anchorAbs = view.start + anchorInView * span
	const newSpan = Math.max(MIN_VIEW_SPAN, Math.min(1, span / scale))
	let newStart = anchorAbs - anchorInView * newSpan
	let newEnd = newStart + newSpan
	if (newStart < 0) {
		newStart = 0
		newEnd = newSpan
	}
	if (newEnd > 1) {
		newEnd = 1
		newStart = 1 - newSpan
	}
	return { start: newStart, end: newEnd }
}
