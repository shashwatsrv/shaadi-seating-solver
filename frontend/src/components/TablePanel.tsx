import { useMemo } from 'react'
import type { Family, FloorPlan, Plan } from '../types'
import type { Warmth } from '../lib/warmth'
import { partInfo, tableOccupancy, type PartInfo } from '../lib/parts'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  tableId: string | null
  warmth: Warmth | undefined
}

const WARMTH_LABEL: Record<Warmth, string> = {
  warm: 'Warm',
  ok: 'OK',
  draughty: 'Draughty',
}

// Side panel for the floor plan: who sits at the selected table, how full it
// is, and whether it is warm, OK or draughty.
export default function TablePanel({ plan, families, floor, tableId, warmth }: Props) {
  const occ = useMemo(() => {
    if (!tableId) return undefined
    const parts = partInfo(families, floor)
    return tableOccupancy(plan, parts, floor).get(tableId)
  }, [plan, families, floor, tableId])

  const table = floor.tables.find((t) => t.id === tableId)

  if (!tableId) {
    return <aside className="table-panel"><p className="hint">Click a table to see who sits there.</p></aside>
  }

  return (
    <aside className="table-panel">
      <div className="table-panel__head">
        <h2>{tableId}</h2>
        {warmth && <span className={`warmth-badge warmth-badge--${warmth}`}>{WARMTH_LABEL[warmth]}</span>}
      </div>
      <p className="summary">
        <strong>{occ?.guests ?? 0}</strong>/{table?.seats ?? '?'} seats
        {occ && occ.wheelchairs > 0 && (
          <>
            {' '}· <strong>{occ.wheelchairs}</strong>/{occ.wheelchairSpots} wheelchair spots used
          </>
        )}
      </p>
      {occ && occ.families.length > 0 ? (
        <ul className="plain-list table-panel__families">
          {occ.families.map((p: PartInfo) => (
            <li key={p.name}>
              <span>
                {p.name}
                {p.isPart && <span className="muted"> (part of {p.orig})</span>}
              </span>
              <span className="muted">
                {p.size}
                {p.elders > 0 && ` · ${p.elders} elder${p.elders === 1 ? '' : 's'}`}
                {p.wheelchairs > 0 && ` · ${p.wheelchairs} wc`}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No families seated here yet.</p>
      )}
    </aside>
  )
}
