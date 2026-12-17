import { useMemo, useState } from 'react'
import type { Family, FloorPlan, Plan } from '../types'
import { rateTables } from '../lib/warmth'
import { partInfo, seatedGuests, totalGuests } from '../lib/parts'
import FloorPlanGrid from './FloorPlanGrid'
import TablePanel from './TablePanel'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  onBack: () => void
}

// Step 2: the hall as a grid with tables coloured by warmth, plus a side
// panel showing who sits at the selected table, who is not seated, and every
// compromise the solver reported.
export default function FloorPlanScreen({ plan, families, floor, onBack }: Props) {
  const [selected, setSelected] = useState<string | null>(null)

  const stats = useMemo(() => {
    const parts = partInfo(families, floor)
    return {
      seated: seatedGuests(plan, parts),
      total: totalGuests(families),
      warmth: rateTables(floor),
    }
  }, [plan, families, floor])

  const sizeOf = new Map(families.map((f) => [f.name, f.size]))
  const reasonFor = new Map(plan.compromises.map((c) => [c.name, c.reason]))
  const unseatedCount = plan.unseated.length

  return (
    <section className="screen">
      <div className="plan-head">
        <h1>{plan.status === 'optimal' ? 'Optimal plan' : 'Best plan found'}</h1>
        <button className="btn" onClick={onBack}>
          ← Change guests
        </button>
      </div>
      <p className="summary">
        <strong>{stats.seated}</strong> of <strong>{stats.total}</strong> guests seated
        {unseatedCount > 0 && (
          <>
            {' '}
            · <strong>{unseatedCount}</strong> famil{unseatedCount === 1 ? 'y' : 'ies'} not seated
          </>
        )}
      </p>

      {unseatedCount > 0 && (
        <div className="banner banner--error">
          <strong>Not seated</strong>
          <ul className="plain-list">
            {plan.unseated.map((name) => (
              <li key={name}>
                {name}
                {sizeOf.has(name) && <>, {sizeOf.get(name)}</>}: {reasonFor.get(name) ?? 'no reason given'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="floor-layout">
        <FloorPlanGrid
          plan={plan}
          families={families}
          floor={floor}
          selected={selected}
          onSelect={setSelected}
        />
        <TablePanel
          plan={plan}
          families={families}
          floor={floor}
          tableId={selected}
          warmth={selected ? stats.warmth.get(selected) : undefined}
        />
      </div>

      {plan.compromises.length > 0 && (
        <details className="compromises">
          <summary>{plan.compromises.length} compromise{plan.compromises.length === 1 ? '' : 's'}</summary>
          <ul className="plain-list">
            {plan.compromises.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <strong>{c.name}</strong>: {c.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
