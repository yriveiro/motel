import { Context, Schema } from "effect"

export const IngestState = Schema.Literals(["starting", "ready", "failed"])
export type IngestState = typeof IngestState.Type

const Maintenance = Schema.Struct({
	operation: Schema.String,
	startedAt: Schema.Number,
	durationMs: Schema.NullOr(Schema.Number),
	outcome: Schema.Literals(["running", "completed", "failed"]),
})
export type Maintenance = typeof Maintenance.Type

export const IngestReadiness = Schema.Struct({
	state: Schema.Literals(["starting", "ready", "overloaded", "failed"]),
	outstandingRequests: Schema.Number,
	outstandingBytes: Schema.Number,
	oldestRequestAgeMs: Schema.Number,
	lastCommitAt: Schema.NullOr(Schema.Number),
	committedRecords: Schema.Number,
	lossCounts: Schema.Record(Schema.String, Schema.Number),
	maintenance: Schema.NullOr(Maintenance),
})
export type IngestReadiness = typeof IngestReadiness.Type

export const WriterEvent = Schema.TaggedUnion({
	ready: {},
	commit: { records: Schema.Number, at: Schema.Number },
	maintenance: { value: Maintenance },
})
export type WriterEvent = typeof WriterEvent.Type

export const WriterDiagnostics = Context.Reference<
	(event: WriterEvent) => void
>("motel/WriterDiagnostics", {
	defaultValue: (): ((event: WriterEvent) => void) => () => {},
})

export class IngestProgress {
	private readyFlag = false
	private failedFlag = false
	private readonly requests = new Map<symbol, { at: number; bytes: number }>()
	private lastCommitAt: number | null = null
	private committedRecords = 0
	private readonly maintenanceOps = new Map<
		string,
		{ readonly value: Maintenance; readonly seq: number }
	>()
	private seq = 0

	begin(bytes: number, now = Date.now()) {
		const id = Symbol()
		this.requests.set(id, { at: now, bytes })
		return () => {
			this.requests.delete(id)
		}
	}

	fail() {
		this.failedFlag = true
	}

	recover() {
		this.failedFlag = false
		this.readyFlag = true
	}

	reset() {
		this.readyFlag = false
		this.failedFlag = false
		this.requests.clear()
		this.lastCommitAt = null
		this.committedRecords = 0
		this.maintenanceOps.clear()
	}

	receive(event: WriterEvent) {
		switch (event._tag) {
			case "ready":
				this.readyFlag = true
				break
			case "commit":
				if (event.records > 0) {
					this.lastCommitAt = event.at
					this.committedRecords += event.records
				}
				break
			case "maintenance":
				this.seq += 1
				this.maintenanceOps.set(event.value.operation, {
					value: { ...event.value },
					seq: this.seq,
				})
				break
		}
	}

	private currentMaintenance(): Maintenance | null {
		const entries = [...this.maintenanceOps.values()]
		const running = entries
			.filter((entry) => entry.value.outcome === "running")
			.sort((a, b) => a.value.startedAt - b.value.startedAt)
		if (running.length > 0) return running[0]?.value ?? null
		const latest = entries.sort((a, b) => b.seq - a.seq)[0]
		return latest?.value ?? null
	}

	snapshot(now = Date.now()): IngestReadiness {
		let oldestRequestAgeMs = 0
		let outstandingBytes = 0
		for (const request of this.requests.values()) {
			oldestRequestAgeMs = Math.max(oldestRequestAgeMs, now - request.at)
			outstandingBytes += request.bytes
		}
		return {
			state: this.failedFlag
				? "failed"
				: !this.readyFlag
					? "starting"
					: oldestRequestAgeMs >= 5000 || this.requests.size >= 64
						? "overloaded"
						: "ready",
			outstandingRequests: this.requests.size,
			outstandingBytes,
			oldestRequestAgeMs,
			lastCommitAt: this.lastCommitAt,
			committedRecords: this.committedRecords,
			lossCounts: {},
			maintenance: this.currentMaintenance(),
		}
	}
}

let currentProgress = new IngestProgress()

export const setIngestProgress = (progress: IngestProgress): void => {
	currentProgress = progress
}

export const getIngestReadiness = (): IngestState => {
	switch (currentProgress.snapshot().state) {
		case "failed":
			return "failed"
		case "starting":
			return "starting"
		case "ready":
		case "overloaded":
			return "ready"
	}
}

export const setIngestReadiness = (next: IngestState): void => {
	switch (next) {
		case "starting":
			currentProgress.reset()
			break
		case "ready":
			currentProgress.recover()
			break
		case "failed":
			currentProgress.fail()
			break
	}
}
