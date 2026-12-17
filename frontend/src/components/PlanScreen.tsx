import type { Family, FloorPlan, Plan } from '../types'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  onBack: () => void
}

// Step 2 for now: the plan as a list grouped by table. The floor-plan grid
// (task 9) replaces or sits beside this.
export default function PlanScreen({ plan, families, floor, onBack }: Props) {
  const sizeOf = new Map(families.map((f) => [f.name, f.size]))
  const seatsAt = new Map(floor.tables.map((t) => [t.id, t.seats]))
  const reasonFor = new Map(plan.compromises.map((c) => [c.name, c.reason]))

  const byTable = new Map<string, string[]>()
  for (const [name, tableId] of Object.entries(plan.seats)) {
    byTable.set(tableId, [...(byTable.get(tableId) ?? []), name])
  }
  // T2 before T10
  const tableIds = [...byTable.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  return (
    <section className="screen">
      <div className="plan-head">
        <h1>{plan.status === 'optimal' ? 'Optimal plan' : 'Best plan found'}</h1>
        <button className="btn" onClick={onBack}>
          ← Change guests
        </button>
      </div>
      <p className="summary">
        <strong>{Object.keys(plan.seats).length}</strong> families at <strong>{tableIds.length}</strong> tables
        {plan.unseated.length > 0 && (
          <>
            {' '}
            · <strong>{plan.unseated.length}</strong> not seated
          </>
        )}
      </p>

      {plan.unseated.length > 0 && (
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

      <div className="plan-grid">
        {tableIds.map((tableId) => {
          const names = byTable.get(tableId) ?? []
          const sizes = names.map((n) => sizeOf.get(n))
          // Parts of a split family ("Sharma (1/2)") have no size on the client.
          const allKnown = sizes.every((s) => s !== undefined)
          const guests = sizes.reduce<number>((sum, s) => sum + (s ?? 0), 0)
          const seats = seatsAt.get(tableId)
          return (
            <div key={tableId} className="table-card">
              <div className="table-card__head">
                <span className="table-card__id">{tableId}</span>
                {seats !== undefined && (
                  <span className="table-card__count">{allKnown ? `${guests}/${seats}` : `${seats} seats`}</span>
                )}
              </div>
              <ul className="plain-list">
                {names.map((name) => (
                  <li key={name}>
                    <span>{name}</span>
                    {sizeOf.has(name) && <span className="muted">{sizeOf.get(name)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
