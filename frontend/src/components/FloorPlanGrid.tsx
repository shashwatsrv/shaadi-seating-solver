import { useMemo } from 'react'
import type { Family, FloorPlan, Plan } from '../types'
import { rateTables, type Warmth } from '../lib/warmth'
import { partInfo, tableOccupancy } from '../lib/parts'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  selected: string | null
  onSelect: (tableId: string | null) => void
}

const CELL = 64 // px per grid cell

interface Cell {
  row: number
  col: number
  tableId?: string
  warmth?: Warmth
  guests?: number
  seats?: number
  door: boolean
  heater: boolean
}

// The hall as a grid: tables are chips coloured by warmth, doors and heaters
// get their own markers. Colour is never the only signal — every chip is
// labelled and the legend spells the ratings out.
export default function FloorPlanGrid({ plan, families, floor, selected, onSelect }: Props) {
  const cells = useMemo(() => {
    const warmth = rateTables(floor)
    const parts = partInfo(families, floor)
    const occ = tableOccupancy(plan, parts, floor)

    const tableAt = new Map(floor.tables.map((t) => [`${t.row},${t.col}`, t]))
    const doors = new Set(floor.doors.map((d) => `${d.row},${d.col}`))
    const heaters = new Set(floor.heaters.map((h) => `${h.row},${h.col}`))

    const positions = [
      ...floor.tables.map((t) => ({ row: t.row, col: t.col })),
      ...floor.doors,
      ...floor.heaters,
    ]
    const minRow = Math.min(...positions.map((p) => p.row))
    const maxRow = Math.max(...positions.map((p) => p.row))
    const minCol = Math.min(...positions.map((p) => p.col))
    const maxCol = Math.max(...positions.map((p) => p.col))

    const grid: Cell[] = []
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const key = `${row},${col}`
        const t = tableAt.get(key)
        const o = t ? occ.get(t.id) : undefined
        grid.push({
          row,
          col,
          tableId: t?.id,
          warmth: t ? warmth.get(t.id) : undefined,
          guests: o?.guests ?? 0,
          seats: t?.seats,
          door: doors.has(key),
          heater: heaters.has(key),
        })
      }
    }
    return { grid, minRow, maxRow, minCol, maxCol }
  }, [plan, families, floor])

  const { grid, minRow, minCol, maxCol } = cells
  const cols = maxCol - minCol + 1
  const rows = cells.maxRow - minRow + 1

  return (
    <div className="floor">
      <div className="floor__scroll">
        <div
          className="floor__grid"
          style={{
            gridTemplateColumns: `repeat(${cols}, ${CELL}px)`,
            gridTemplateRows: `repeat(${rows}, ${CELL}px)`,
          }}
        >
          {grid.map((c) => {
            const key = `${c.row},${c.col}`
            if (c.tableId) {
              const cls = [
                'table-chip',
                `table-chip--${c.warmth}`,
                c.tableId === selected ? 'table-chip--selected' : '',
              ]
                .filter(Boolean)
                .join(' ')
              return (
                <button
                  key={key}
                  className={cls}
                  onClick={() => onSelect(c.tableId === selected ? null : (c.tableId ?? null))}
                  title={`${c.tableId} — ${c.warmth}${c.guests !== undefined ? `, ${c.guests}/${c.seats ?? '?'} seats` : ''}`}
                >
                  <span className="table-chip__id">{c.tableId}</span>
                  <span className="table-chip__count">
                    {c.guests}/{c.seats}
                  </span>
                </button>
              )
            }
            return (
              <div key={key} className={`floor-cell ${c.door ? 'floor-cell--door' : ''} ${c.heater ? 'floor-cell--heater' : ''}`}>
                {c.door && <span className="floor-cell__mark">DOOR</span>}
                {c.heater && <span className="floor-cell__mark floor-cell__mark--heat">HEAT</span>}
              </div>
            )
          })}
        </div>
      </div>
      <div className="floor__legend" aria-label="Warmth legend">
        <span className="legend__item"><span className="legend__swatch legend__swatch--warm" /> warm — heater near, door far</span>
        <span className="legend__item"><span className="legend__swatch legend__swatch--ok" /> OK</span>
        <span className="legend__item"><span className="legend__swatch legend__swatch--draughty" /> draughty — door near, no heater</span>
        <span className="legend__item"><span className="legend__swatch legend__swatch--door" /> door</span>
        <span className="legend__item"><span className="legend__swatch legend__swatch--heater" /> heater</span>
      </div>
    </div>
  )
}
