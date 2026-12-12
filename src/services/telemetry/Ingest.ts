import { Effect } from "effect"
import {
	parseSpanId,
	parseTraceId,
	type SpanId,
	type TraceId,
} from "../../Domain.js"
import type {
	OtlpLogExportRequest,
	OtlpTraceExportRequest,
} from "../../Otlp.ts"
import {
	attributeMap,
	nanosToMilliseconds,
	normalizeOtlpBinaryId,
	parseAnyValue,
	severityTextFromNumber,
	spanKindLabel,
	spanStatusLabel,
	stringifyValue,
} from "../../Otlp.ts"
import { StoreOverBound } from "./Errors.ts"

export const insertSpanSql = `
	INSERT INTO spans (
		trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind,
		start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json
	) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	ON CONFLICT(trace_id, span_id) DO UPDATE SET
		parent_span_id = excluded.parent_span_id,
		service_name = excluded.service_name,
		scope_name = excluded.scope_name,
		operation_name = excluded.operation_name,
		kind = excluded.kind,
		start_time_ms = excluded.start_time_ms,
		end_time_ms = excluded.end_time_ms,
		duration_ms = excluded.duration_ms,
		status = excluded.status,
		attributes_json = excluded.attributes_json,
		resource_json = excluded.resource_json,
		events_json = excluded.events_json
`

export const insertLogSql = `
	INSERT INTO logs (
		trace_id, span_id, service_name, scope_name, severity_text, timestamp_ms, body, attributes_json, resource_json
	) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`

import { StoreInternals } from "./Internals.ts"
import {
	holdSizeBoundAfterExport,
	makeRoomUnsafe,
	upsertTraceSummarySql,
} from "./Retention.ts"
import { sameStoredSpan, storedSpanColumns } from "./StoredRows.ts"

export const deleteSpanAttributesFor = (traceId: TraceId, spanId: SpanId) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
		return yield* execute(
			`DELETE FROM span_attributes WHERE trace_id = ? AND span_id = ?`,
			[traceId, spanId],
		)

		/**
		 * One statement stores a whole export's attribute rows. The list travels
		 * as a single JSON parameter, so the statement never grows with the
		 * number of rows or attributes.
		 */
	})
export const insertSpanAttributeRows = (
	rows: ReadonlyArray<readonly [string, string, string, string]>,
) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
		return yield* execute(
			`INSERT INTO span_attributes (trace_id, span_id, key, value)
		SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]')
		FROM json_each(?)`,
			[JSON.stringify(rows)],
		)
	})
export const insertLogAttributesMany = (
	logId: number,
	attributes: Readonly<Record<string, string>>,
) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
		const entries = Object.entries(attributes)
		if (entries.length === 0) return
		yield* execute(
			`INSERT INTO log_attributes (log_id, key, value)
			SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]')
			FROM json_each(?)`,
			[logId, JSON.stringify(entries)],
		)
	})

/** The rows an export accumulates while its spans are written in one transaction. */
export interface SpanWriteBuffer {
	attributeRows: Array<readonly [string, string, string, string]>
	touchedTraceIds: Set<string>
}

/**
 * Store one span and stage its attribute and search rows. An exporter can
 * resend an export it stored but did not acknowledge, so an identical row
 * is counted and left alone instead of rewritten.
 */
export const storeExportSpan = (input: {
	readonly traceId: TraceId
	readonly spanId: SpanId
	readonly parentSpanId: SpanId | null
	readonly serviceName: string
	readonly scopeName: string | null
	readonly operationName: string
	readonly kind: string | null
	readonly status: string
	readonly startTimeMs: number
	readonly endTimeMs: number
	readonly attributes: Readonly<Record<string, string>>
	readonly resourceAttributes: Readonly<Record<string, string>>
	readonly events: ReadonlyArray<{
		readonly name: string
		readonly timestamp: number
		readonly attributes: Readonly<Record<string, string>>
	}>
	readonly buffer: SpanWriteBuffer
}) =>
	Effect.gen(function* () {
		const { queryRows, execute } = yield* StoreInternals
		const {
			traceId,
			spanId,
			parentSpanId,
			serviceName,
			scopeName,
			operationName,
			kind,
			status,
			startTimeMs,
			endTimeMs,
			attributes,
			resourceAttributes,
			events,
			buffer,
		} = input
		const mergedAttributes = { ...resourceAttributes, ...attributes }
		const row = [
			parentSpanId,
			serviceName,
			scopeName,
			operationName,
			kind,
			startTimeMs,
			endTimeMs,
			status,
			JSON.stringify(attributes),
			JSON.stringify(resourceAttributes),
			JSON.stringify(events),
		] as const
		const stored = (yield* queryRows<Record<string, unknown>>(
			`SELECT ${storedSpanColumns.join(", ")} FROM spans WHERE trace_id = ? AND span_id = ?`,
			[traceId, spanId],
		))[0]
		if (stored !== undefined && sameStoredSpan(stored, row)) {
			buffer.touchedTraceIds.add(traceId)
			return
		}
		const replaced = stored !== undefined
		yield* execute(insertSpanSql, [
			traceId,
			spanId,
			parentSpanId,
			serviceName,
			scopeName,
			operationName,
			kind,
			startTimeMs,
			endTimeMs,
			Math.max(0, endTimeMs - startTimeMs),
			status,
			row[8],
			row[9],
			row[10],
		])
		if (replaced) {
			yield* deleteSpanAttributesFor(traceId, spanId)
			// The same export may list this span again; keep its last
			// listing in the attribute set.
			buffer.attributeRows = buffer.attributeRows.filter(
				(attributeRow) =>
					attributeRow[0] !== traceId || attributeRow[1] !== spanId,
			)
		}
		for (const [key, value] of Object.entries(mergedAttributes)) {
			buffer.attributeRows.push([traceId, spanId, key, value])
		}
		buffer.touchedTraceIds.add(traceId)
	})

export const ingestTraces = Effect.fn("motel/TelemetryStore.ingestTraces")(
	function* (payload: OtlpTraceExportRequest) {
		const { sqlClient, execute, dbGate } = yield* StoreInternals
		const room = yield* dbGate.withPermits(1)(makeRoomUnsafe())
		if (!room.hasRoom) {
			return yield* Effect.fail(
				new StoreOverBound({
					usedBytes: room.usedBytes,
					maxBytes: room.maxBytes,
					message: `store is over its size bound (${room.usedBytes} of ${room.maxBytes} bytes); export refused`,
				}),
			)
		}
		let insertedSpans = 0
		yield* dbGate.withPermits(1)(
			sqlClient.withTransaction(
				Effect.gen(function* () {
					const buffer: SpanWriteBuffer = {
						attributeRows: [],
						touchedTraceIds: new Set(),
					}
					for (const resourceSpans of payload.resourceSpans ?? []) {
						const resourceAttributes = attributeMap(
							resourceSpans.resource?.attributes,
						)
						const serviceName =
							resourceAttributes["service.name"] ||
							resourceAttributes["service_name"] ||
							"unknown"

						for (const scopeSpans of resourceSpans.scopeSpans ?? []) {
							const scopeName = scopeSpans.scope?.name ?? null

							for (const span of scopeSpans.spans ?? []) {
								const rawTraceId = normalizeOtlpBinaryId(span.traceId, 16)
								const rawSpanId = normalizeOtlpBinaryId(span.spanId, 8)
								if (!rawTraceId || !rawSpanId) continue
								const traceId = parseTraceId(rawTraceId)
								const spanId = parseSpanId(rawSpanId)
								yield* storeExportSpan({
									traceId,
									spanId,
									parentSpanId: span.parentSpanId
										? parseSpanId(
												normalizeOtlpBinaryId(span.parentSpanId, 8) ??
													span.parentSpanId,
											)
										: null,
									serviceName,
									scopeName,
									operationName: span.name ?? "unknown",
									kind: spanKindLabel(span.kind),
									status: spanStatusLabel(span.status?.code),
									startTimeMs: nanosToMilliseconds(span.startTimeUnixNano),
									endTimeMs: nanosToMilliseconds(span.endTimeUnixNano),
									attributes: attributeMap(span.attributes),
									resourceAttributes,
									events: (span.events ?? []).map((event) => ({
										name: event.name ?? "event",
										timestamp: nanosToMilliseconds(event.timeUnixNano),
										attributes: attributeMap(event.attributes),
									})),
									buffer,
								})
								insertedSpans += 1
							}
						}
					}
					for (
						let offset = 0;
						offset < buffer.attributeRows.length;
						offset += 2000
					) {
						yield* insertSpanAttributeRows(
							buffer.attributeRows.slice(offset, offset + 2000),
						)
					}
					for (const traceId of buffer.touchedTraceIds) {
						yield* execute(upsertTraceSummarySql, [traceId])
					}
				}),
			),
		)
		yield* holdSizeBoundAfterExport
		return { insertedSpans }
	},
)

export const ingestLogs = Effect.fn("motel/TelemetryStore.ingestLogs")(
	function* (payload: OtlpLogExportRequest) {
		const { sqlClient, execute, lastInsertRowid, dbGate } =
			yield* StoreInternals
		const room = yield* dbGate.withPermits(1)(makeRoomUnsafe())
		if (!room.hasRoom) {
			return yield* Effect.fail(
				new StoreOverBound({
					usedBytes: room.usedBytes,
					maxBytes: room.maxBytes,
					message: `store is over its size bound (${room.usedBytes} of ${room.maxBytes} bytes); export refused`,
				}),
			)
		}
		let insertedLogs = 0
		yield* dbGate.withPermits(1)(
			sqlClient.withTransaction(
				Effect.gen(function* () {
					for (const resourceLogs of payload.resourceLogs ?? []) {
						const resourceAttributes = attributeMap(
							resourceLogs.resource?.attributes,
						)
						const serviceName =
							resourceAttributes["service.name"] ||
							resourceAttributes["service_name"] ||
							"unknown"

						for (const scopeLogs of resourceLogs.scopeLogs ?? []) {
							const scopeName = scopeLogs.scope?.name ?? null

							for (const record of scopeLogs.logRecords ?? []) {
								const attributes = attributeMap(record.attributes)
								const mergedAttributes = {
									...resourceAttributes,
									...attributes,
								}
								const timestampMs = nanosToMilliseconds(
									record.timeUnixNano ?? record.observedTimeUnixNano,
								)
								const body = stringifyValue(parseAnyValue(record.body))
								const rawTraceId =
									attributes.traceId ||
									attributes.trace_id ||
									record.traceId ||
									null
								const rawSpanId =
									attributes.spanId ||
									attributes.span_id ||
									record.spanId ||
									null
								yield* execute(insertLogSql, [
									normalizeOtlpBinaryId(rawTraceId, 16),
									normalizeOtlpBinaryId(rawSpanId, 8),
									serviceName,
									scopeName,
									record.severityText ??
										severityTextFromNumber(record.severityNumber) ??
										"INFO",
									timestampMs,
									body,
									JSON.stringify(attributes),
									JSON.stringify(resourceAttributes),
								])
								const logId = yield* lastInsertRowid()
								yield* insertLogAttributesMany(logId, mergedAttributes)
								insertedLogs += 1
							}
						}
					}
				}),
			),
		)
		yield* holdSizeBoundAfterExport
		return { insertedLogs }
	},
)
