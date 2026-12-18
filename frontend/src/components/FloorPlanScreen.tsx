import { useId, useMemo, useState } from 'react'
import { resolveCompromiseTarget } from '../lib/explain'
import {
  BANG_ICON_PATH,
  SEARCH_ICON_PATH,
  sortTables,
  tableLabel,
} from '../lib/marigold'
import { partInfo, tableOccupancy } from '../lib/parts'
import type { SolveErrorInfo } from '../lib/solve'
import type { Family, FloorPlan, Plan } from '../types'
import FloorPlanGrid from './FloorPlanGrid'
import TablePanel from './TablePanel'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  pinsDirty: boolean
  solving: boolean
  solveError: SolveErrorInfo | null
  onTogglePin: (familyOrigName: string, tableId: string) => void
  onResolveWithPins: () => void
}

export default function FloorPlanScreen({
  plan,
  families,
  floor,
  pinsDirty,
  solving,
  solveError,
  onTogglePin,
  onResolveWithPins,
}: Props) {
  const searchId = useId()
  const hintId = useId()

  const derived = useMemo(() => {
    const parts = partInfo(families, floor)
    const occ = tableOccupancy(plan, parts, floor)
    const sorted = sortTables(floor.tables)

    // Pick a sensible initial table (first occupied table, preferring one with families).
    const firstOccupied = sorted.find((t) => (occ.get(t.id)?.families.length ?? 0) > 0) ?? sorted[0]
    const defaultTableId = firstOccupied?.id ?? null
    const defaultPartName = defaultTableId ? occ.get(defaultTableId)?.families[0]?.name ?? null : null
    const defaultCompare =
      sorted.find((t) => t.id !== defaultTableId)?.id ?? defaultTableId ?? ''

    const seatedEntries = Object.entries(plan.seats)
      .map(([partName, tableId]) => ({
        partName,
        orig: parts.get(partName)?.orig ?? partName,
        tableId,
      }))
      .sort((a, b) => a.partName.localeCompare(b.partName))

    const unseatedSet = new Set(plan.unseated)
    const reasonForUnseated = new Map(
      plan.compromises.filter((c) => unseatedSet.has(c.name)).map((c) => [c.name, c.reason]),
    )
    const seatedCompromises = plan.compromises.filter((c) => !unseatedSet.has(c.name))

    return {
      parts,
      occ,
      sorted,
      defaultTableId,
      defaultPartName,
      defaultCompare,
      seatedEntries,
      reasonForUnseated,
      seatedCompromises,
    }
  }, [plan, families, floor])

  const [selectedTableId, setSelectedTableId] = useState<string | null>(derived.defaultTableId)
  const [selectedPartName, setSelectedPartName] = useState<string | null>(derived.defaultPartName)
  const [compareTableId, setCompareTableId] = useState<string>(derived.defaultCompare)
  const [query, setQuery] = useState('')

  // Keep selections valid whenever a new plan loads.
  const activeTableId =
    selectedTableId && floor.tables.some((t) => t.id === selectedTableId)
      ? selectedTableId
      : derived.defaultTableId

  const activeTableParts = activeTableId ? derived.occ.get(activeTableId)?.families ?? [] : []
  const activePartName =
    selectedPartName && activeTableParts.some((p) => p.name === selectedPartName)
      ? selectedPartName
      : activeTableParts[0]?.name ?? null

  const activeCompareId =
    compareTableId && floor.tables.some((t) => t.id === compareTableId)
      ? compareTableId
      : derived.defaultCompare

  const pickTableAndFamily = (tableId: string, partName?: string) => {
    setSelectedTableId(tableId)
    const partsAt = derived.occ.get(tableId)?.families ?? []
    setSelectedPartName(partName ?? partsAt[0]?.name ?? null)
    if (activeCompareId === tableId) {
      const alt = derived.sorted.find((t) => t.id !== tableId)
      if (alt) setCompareTableId(alt.id)
    }
  }

  const trimmed = query.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!trimmed) return []
    const starts = derived.seatedEntries.filter(
      (e) => e.partName.toLowerCase().startsWith(trimmed) || e.orig.toLowerCase().startsWith(trimmed),
    )
    if (starts.length > 0) return starts
    return derived.seatedEntries.filter(
      (e) => e.partName.toLowerCase().includes(trimmed) || e.orig.toLowerCase().includes(trimmed),
    )
  }, [derived.seatedEntries, trimmed])

  const shownMatches = matches.length > 4 ? matches.slice(0, 3) : matches
  const searchHint = !trimmed
    ? 'Type a surname to see their table.'
    : matches.length === 0
      ? `No seated family matches “${query.trim()}”. Check the spelling.`
      : matches.length > 4
        ? `and ${matches.length - 3} more. Keep typing.`
        : ''

  return (
    <main className="plan-main">
      <section aria-label="Hall" className="hall-column">
        <div role="search" className="find-bar">
          <label htmlFor={searchId} className="find-label">
            Find a family
          </label>
          <div className="search-box">
            <span className="search-box__icon">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={SEARCH_ICON_PATH} />
              </svg>
            </span>
            <input
              id={searchId}
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches.length > 0) {
                  pickTableAndFamily(matches[0].tableId, matches[0].partName)
                }
                if (e.key === 'Escape') setQuery('')
              }}
              placeholder="Type a surname"
              autoComplete="off"
              aria-describedby={hintId}
            />
          </div>

          <div role="group" aria-label="Matching families" className="search-hits">
            {shownMatches.map((m) => {
              const isOn = m.partName === activePartName
              return (
                <button
                  key={m.partName}
                  type="button"
                  aria-pressed={isOn}
                  className={`hit-pill ${isOn ? 'hit-pill--active' : ''}`}
                  onClick={() => pickTableAndFamily(m.tableId, m.partName)}
                >
                  <strong>{m.partName}</strong>
                  <span>{tableLabel(m.tableId)}</span>
                </button>
              )
            })}
            {searchHint && (
              <span id={hintId} aria-live="polite" className="search-hint">
                {searchHint}
              </span>
            )}
          </div>
        </div>

        {pinsDirty && (
          <div className="pins-bar" role="status">
            <span>
              <strong>Pins updated.</strong> Pinned families stay locked at their tables on your next solve or late
              change.
            </span>
            <button
              type="button"
              className="btn btn--maroon btn--sm"
              disabled={solving}
              onClick={onResolveWithPins}
            >
              {solving ? 'Re-solving (~10s)…' : 'Re-solve with pins'}
            </button>
          </div>
        )}

        {solveError && (
          <div className="banner banner--error banner-row" role="alert">
            <span>
              <strong>Could not re-solve:</strong> {solveError.message}
            </span>
            <button type="button" className="btn btn--outline-maroon btn--sm" onClick={onResolveWithPins}>
              Retry
            </button>
          </div>
        )}

        <FloorPlanGrid
          plan={plan}
          families={families}
          floor={floor}
          selectedTableId={activeTableId}
          selectedPartName={activePartName}
          compareTableId={activeCompareId}
          onSelectTable={(tid) => pickTableAndFamily(tid)}
        />
      </section>

      <aside aria-label="Table details" className="details-column">
        <TablePanel
          plan={plan}
          families={families}
          floor={floor}
          tableId={activeTableId}
          selectedPartName={activePartName}
          compareTableId={activeCompareId}
          onSelectPart={(name) => setSelectedPartName(name)}
          onChangeCompare={(tid) => setCompareTableId(tid)}
          onTogglePin={onTogglePin}
        />

        <div className="issues-card">
          <section aria-labelledby="unseated-heading">
            <h2 id="unseated-heading" className="issues-heading">
              Unseated
              <span className={`count-pill ${plan.unseated.length === 0 ? 'count-pill--ok' : ''}`}>
                {plan.unseated.length}
              </span>
              {plan.unseated.length === 0 && (
                <span className="issues-ok-note">Everyone has a seat.</span>
              )}
            </h2>
            {plan.unseated.length > 0 && (
              <ul className="issues-list">
                {plan.unseated.map((name) => {
                  const info = derived.parts.get(name)
                  const reason = derived.reasonForUnseated.get(name) ?? 'no table could fit this family'
                  return (
                    <li key={name} className="issue-row">
                      <span aria-hidden="true" className="issue-bang">
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d={BANG_ICON_PATH} />
                        </svg>
                      </span>
                      <span>
                        <strong>{name}</strong>
                        {info ? ` (${info.size})` : ''}: {reason}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="compromises-heading" className="issues-divider">
            <h2 id="compromises-heading" className="issues-heading">
              Compromises
              <span
                className={`count-pill ${derived.seatedCompromises.length === 0 ? 'count-pill--ok' : ''}`}
              >
                {derived.seatedCompromises.length}
              </span>
              {derived.seatedCompromises.length === 0 && (
                <span className="issues-ok-note">Every elder is warm and all wishes met.</span>
              )}
            </h2>

            {derived.seatedCompromises.length > 0 && (
              <ul className="issues-list">
                {derived.seatedCompromises.map((c, idx) => {
                  const target = resolveCompromiseTarget(c.name, plan)
                  const content = (
                    <>
                      <span aria-hidden="true" className="issue-bang">
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d={BANG_ICON_PATH} />
                        </svg>
                      </span>
                      <span>
                        <strong>{c.name}</strong>: {c.reason}
                        {target && (
                          <span className="muted"> ({target.tables.map(tableLabel).join(', ')})</span>
                        )}
                      </span>
                    </>
                  )
                  return (
                    <li key={`${c.name}-${idx}`}>
                      {target ? (
                        <button
                          type="button"
                          className="issue-row"
                          onClick={() => pickTableAndFamily(target.tableId, target.partName)}
                        >
                          {content}
                        </button>
                      ) : (
                        <div className="issue-row">{content}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </main>
  )
}
