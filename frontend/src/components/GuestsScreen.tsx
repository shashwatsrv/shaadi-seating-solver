import { useMemo, useRef, useState } from 'react'
import { summarize, type ParsedCsv } from '../lib/csv'
import { ELDER_ICON_PATH, SEARCH_ICON_PATH, WHEELCHAIR_ICON_PATH } from '../lib/marigold'
import type { Family } from '../types'
import FamilyTable from './FamilyTable'
import MehndiFrame from './MehndiFrame'

interface Props {
  families: Family[]
  parseResult: ParsedCsv | null
  sourceLabel: string | null
  loading: boolean
  onCsvText: (text: string, sourceName: string) => void
  onSample: () => void
}

export default function GuestsScreen({
  families,
  parseResult,
  sourceLabel,
  loading,
  onCsvText,
  onSample,
}: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [filter, setFilter] = useState('')

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    onCsvText(await file.text(), file.name)
  }

  const stats = useMemo(() => summarize(families), [families])
  const filteredFamilies = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return families
    return families.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.sit_with.some((n) => n.toLowerCase().includes(q)) ||
        f.keep_apart.some((n) => n.toLowerCase().includes(q)),
    )
  }, [families, filter])

  const errors = parseResult?.errors ?? []
  const fileError = parseResult?.fileError ?? null

  return (
    <main className="guests-main">
      <div className="guests-hero">
        <div>
          <h1 className="display-h1">Who is coming?</h1>
          <p className="guests-subtitle">
            Upload your guest list CSV or try the 400-guest winter shaadi sample to seat everyone in seconds.
          </p>
        </div>

        <div className="guests-actions">
          <button type="button" className="btn btn--maroon" onClick={onSample} disabled={loading}>
            {loading ? 'Loading…' : 'Use a sample wedding'}
          </button>
          <button type="button" className="btn" onClick={() => fileInput.current?.click()} disabled={loading}>
            Upload a CSV
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              void handleFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      </div>

      <div
        className={`dropzone ${dragOver ? 'dropzone--over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void handleFile(e.dataTransfer.files?.[0])
        }}
      >
        Drop a CSV file here — columns: <code>family, size, elders, wheelchairs, sit_with, keep_apart</code> (separate
        multiple names with <code>;</code>)
      </div>

      {fileError && (
        <div className="banner banner--error" role="alert">
          <strong>Could not read guest list:</strong> {fileError}
        </div>
      )}

      {families.length > 0 ? (
        <>
          <div className="stats-strip" aria-label="Guest summary">
            <span className="stat-chip">
              <strong>{stats.guests}</strong> guests
            </span>
            <span className="stat-chip">
              <strong>{stats.families}</strong> families
            </span>
            <span className="stat-chip">
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={ELDER_ICON_PATH} />
              </svg>
              <strong>{stats.elders}</strong> elders
            </span>
            <span className="stat-chip">
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={WHEELCHAIR_ICON_PATH} />
              </svg>
              <strong>{stats.wheelchairs}</strong> wheelchairs
            </span>
            {sourceLabel && <span className="muted">Source: {sourceLabel}</span>}
            {errors.length > 0 && (
              <span className="muted">
                · {errors.length} row{errors.length === 1 ? '' : 's'} skipped
              </span>
            )}
          </div>

          {errors.length > 0 && (
            <ul className="row-errors" aria-label="Skipped rows">
              {errors.map((e) => (
                <li key={e.row}>
                  <strong>Row {e.row}:</strong> {e.message}
                </li>
              ))}
            </ul>
          )}

          <div className="table-card">
            <div className="table-toolbar">
              <h2 className="section-heading">
                Guest list{' '}
                <span className="muted" style={{ fontWeight: 400 }}>
                  ({filteredFamilies.length === families.length
                    ? `${families.length} families`
                    : `${filteredFamilies.length} of ${families.length} families`})
                </span>
              </h2>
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
                  type="search"
                  className="search-input"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter families"
                  aria-label="Filter families"
                />
              </div>
            </div>
            <FamilyTable families={filteredFamilies} />
          </div>
        </>
      ) : (
        !fileError &&
        !loading && (
          <MehndiFrame className="empty-card">
            <h2 className="display-h2">Start your winter shaadi plan</h2>
            <p>
              Load the 400-guest sample wedding to explore how elders stay near heaters, wheelchairs get accessible
              tables, and feuding relatives stay apart — or drop your own CSV above.
            </p>
            <button type="button" className="btn btn--maroon" onClick={onSample}>
              Load sample wedding
            </button>
          </MehndiFrame>
        )
      )}
    </main>
  )
}
