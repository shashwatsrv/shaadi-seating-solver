import { useId, useMemo } from 'react'
import { explainWhyHere, explainWhyNot } from '../lib/explain'
import {
  ELDER_ICON_PATH,
  getPetals,
  PIN_ICON_PATH,
  plural,
  SCALLOP_CENTER_DETAIL,
  SINGLE_PETAL_PATH,
  sortTables,
  tableLabel,
  tableShortId,
  WARMTH_LOOK,
  WARMTH_TAG,
  WHEELCHAIR_ICON_PATH,
} from '../lib/marigold'
import { partInfo, tableOccupancy, type PartInfo } from '../lib/parts'
import { rateTables } from '../lib/warmth'
import type { Family, FloorPlan, Plan } from '../types'
import MehndiFrame from './MehndiFrame'

interface Props {
  plan: Plan
  families: Family[]
  floor: FloorPlan
  tableId: string | null
  selectedPartName: string | null
  compareTableId: string
  onSelectPart: (partName: string) => void
  onChangeCompare: (tableId: string) => void
  onTogglePin: (familyOrigName: string, tableId: string) => void
}

export default function TablePanel({
  plan,
  families,
  floor,
  tableId,
  selectedPartName,
  compareTableId,
  onSelectPart,
  onChangeCompare,
  onTogglePin,
}: Props) {
  const selectId = useId()

  const data = useMemo(() => {
    const warmthMap = rateTables(floor)
    const parts = partInfo(families, floor)
    const occMap = tableOccupancy(plan, parts, floor)
    const sorted = sortTables(floor.tables)
    return { warmthMap, parts, occMap, sorted }
  }, [plan, families, floor])

  const table = floor.tables.find((t) => t.id === tableId)

  if (!tableId || !table) {
    return (
      <MehndiFrame className="table-details-card">
        <p className="muted" style={{ margin: 0 }}>
          Click any marigold table on the hall map to inspect who sits there, pin a family, or check why they are seated
          there.
        </p>
      </MehndiFrame>
    )
  }

  const warmth = data.warmthMap.get(tableId) ?? 'ok'
  const look = WARMTH_LOOK[warmth]
  const tag = WARMTH_TAG[warmth]
  const occ = data.occMap.get(tableId)
  const seatedParts: PartInfo[] = occ?.families ?? []
  const taken = occ?.guests ?? 0
  const freeSeats = Math.max(0, table.seats - taken)

  const activePart =
    seatedParts.find((p) => p.name === selectedPartName) ?? seatedParts[0] ?? null
  const activeFamily = activePart
    ? families.find((f) => f.name === activePart.orig) ?? null
    : null
  const isPinned = Boolean(activeFamily && activeFamily.pinned_table === tableId)

  const petals = getPetals(table.seats)
  const familySlices: { key: string; path: string; color: string }[] = []
  const seatMarks: { key: string; path: string; x: string; y: string }[] = []

  let p = 0
  seatedParts.forEach((part, idx) => {
    let combined = ''
    for (let j = 0; j < part.size && p < petals.length; j++, p++) {
      combined += petals[p]
      const iconPath =
        j < part.wheelchairs
          ? WHEELCHAIR_ICON_PATH
          : j < part.wheelchairs + part.elders
            ? ELDER_ICON_PATH
            : ''
      if (iconPath) {
        const angle = (p * (360 / table.seats) * Math.PI) / 180
        seatMarks.push({
          key: `${part.name}-${j}`,
          path: iconPath,
          x: `${(63 + Math.sin(angle) * 44 - 8).toFixed(1)}px`,
          y: `${(63 - Math.cos(angle) * 44 - 8).toFixed(1)}px`,
        })
      }
    }
    familySlices.push({
      key: part.name,
      path: combined,
      color: look.tones[idx % look.tones.length],
    })
  })
  const emptyPath = petals.slice(p).join('')

  const whyHereText = activePart
    ? explainWhyHere(activePart, tableId, plan, families, floor, data.parts, data.warmthMap)
    : ''
  const whyNotText = activePart
    ? explainWhyNot(
        activePart,
        tableId,
        compareTableId,
        plan,
        families,
        floor,
        data.parts,
        data.occMap,
        data.warmthMap,
      )
    : ''

  const flowerAlt =
    seatedParts.length > 0
      ? seatedParts
          .map(
            (sp) =>
              `${sp.name}: ${[
                plural(sp.size, 'guest'),
                sp.elders ? plural(sp.elders, 'elder') : '',
                sp.wheelchairs ? plural(sp.wheelchairs, 'wheelchair') : '',
              ]
                .filter(Boolean)
                .join(', ')}`,
          )
          .join('. ')
      : `${tableLabel(tableId)}: empty`

  return (
    <MehndiFrame className="table-details-card">
      <div className="table-hero">
        <div className="table-flower-wrap">
          <svg role="img" aria-label={flowerAlt} width="126" height="126" viewBox="-54 -54 108 108">
            {emptyPath && <path d={emptyPath} fill="#FFFDF6" stroke={look.line} strokeWidth="1.3" />}
            {familySlices.map((slice) => (
              <path
                key={slice.key}
                d={slice.path}
                fill={slice.color}
                stroke={look.line}
                strokeWidth="1.3"
              />
            ))}
            <path d={SCALLOP_CENTER_DETAIL} fill={look.deep} />
            <circle r="19.5" fill="#FFFDF6" />
            <text
              y="7.6"
              textAnchor="middle"
              fontFamily="Mukta, sans-serif"
              fontWeight="700"
              fontSize={tableShortId(tableId).length > 2 ? 17 : 22}
              fill="#3A1712"
            >
              {tableShortId(tableId)}
            </text>
          </svg>
          {seatMarks.map((m) => (
            <svg
              key={m.key}
              aria-hidden="true"
              className="table-seat-mark"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#3A1712"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ left: m.x, top: m.y }}
            >
              <path d={m.path} />
            </svg>
          ))}
        </div>

        <div className="table-hero__meta">
          <h2 className="table-hero__title">{tableLabel(tableId)}</h2>
          <span className={`warmth-tag warmth-tag--${warmth}`}>
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={tag.icon} />
            </svg>
            {tag.word}
          </span>
          <span className="table-hero__seats">
            {freeSeats === 0
              ? `Full, all ${table.seats} seats taken`
              : `${plural(taken, 'seat')} taken, ${freeSeats} free`}
          </span>
          {table.wheelchair_spots > 0 && (
            <span className="table-hero__wc">
              {occ?.wheelchairs ?? 0}/{table.wheelchair_spots} wheelchair spots used
            </span>
          )}
        </div>
      </div>

      {seatedParts.length > 0 ? (
        <div role="group" aria-label="Families at this table" className="panel-families">
          {seatedParts.map((sp, idx) => {
            const isActive = activePart?.name === sp.name
            const tone = look.tones[idx % look.tones.length]
            const famPinned = families.find((f) => f.name === sp.orig)?.pinned_table === tableId
            return (
              <button
                key={sp.name}
                type="button"
                className={`panel-family-btn ${isActive ? 'panel-family-btn--active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onSelectPart(sp.name)}
              >
                <svg aria-hidden="true" width="18" height="22" viewBox="-16 -54 32 36" style={{ flex: 'none' }}>
                  <path d={SINGLE_PETAL_PATH} fill={tone} stroke={look.line} strokeWidth="2.4" />
                </svg>
                <span className="panel-family-name">
                  {sp.name}
                  {sp.isPart && <span className="panel-family-sub"> (part of {sp.orig})</span>}
                  {famPinned && <span className="panel-family-sub"> · pinned</span>}
                </span>
                <span className="panel-family-counts">
                  {sp.wheelchairs > 0 && (
                    <span className="icon-count" title={plural(sp.wheelchairs, 'wheelchair')}>
                      <svg
                        aria-hidden="true"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={WHEELCHAIR_ICON_PATH} />
                      </svg>
                      {sp.wheelchairs}
                    </span>
                  )}
                  {sp.elders > 0 && (
                    <span className="icon-count" title={plural(sp.elders, 'elder')}>
                      <svg
                        aria-hidden="true"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={ELDER_ICON_PATH} />
                      </svg>
                      {sp.elders}
                    </span>
                  )}
                  <span className="guest-count">{plural(sp.size, 'guest')}</span>
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="muted" style={{ margin: 0 }}>
          No families seated at this table yet.
        </p>
      )}

      {activePart && (
        <>
          <button
            type="button"
            aria-pressed={isPinned}
            className={`pin-btn ${isPinned ? 'pin-btn--pinned' : ''}`}
            onClick={() => onTogglePin(activePart.orig, tableId)}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={PIN_ICON_PATH} />
            </svg>
            {isPinned
              ? `Unpin ${activePart.orig} from ${tableLabel(tableId)}`
              : `Pin ${activePart.orig} to ${tableLabel(tableId)}`}
          </button>

          <div className="explain-section">
            <div>
              <h3 className="explain-heading">Why here?</h3>
              <p aria-live="polite" className="explain-text">
                {whyHereText}
              </p>
            </div>

            <div>
              <div className="why-not-head">
                <label htmlFor={selectId}>Why not</label>
                <select
                  id={selectId}
                  className="why-not-select"
                  value={compareTableId}
                  onChange={(e) => onChangeCompare(e.target.value)}
                >
                  {data.sorted.map((t) => (
                    <option key={t.id} value={t.id}>
                      {tableLabel(t.id)}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">?</span>
              </div>
              <p aria-live="polite" className="explain-text">
                {whyNotText}
              </p>
            </div>
          </div>
        </>
      )}
    </MehndiFrame>
  )
}
