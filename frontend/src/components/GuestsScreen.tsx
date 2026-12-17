import { useRef, useState } from 'react'
import { summarize, type ParsedCsv } from '../lib/csv'
import type { Family } from '../types'
import FamilyTable from './FamilyTable'

interface Props {
  families: Family[]
  parseResult: ParsedCsv | null
  loading: boolean
  onCsvText: (text: string, sourceName: string) => void
  onSample: () => void
}

export default function GuestsScreen({ families, parseResult, loading, onCsvText, onSample }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    onCsvText(await file.text(), file.name)
  }

  const stats = summarize(families)
  const errors = parseResult?.errors ?? []
  const fileError = parseResult?.fileError ?? null

  return (
    <section className="screen">
      <h1>Who is coming?</h1>

      <div className="actions">
        <button className="btn btn--primary" onClick={onSample} disabled={loading}>
          {loading ? 'Loading…' : 'Use a sample wedding'}
        </button>
        <button className="btn" onClick={() => fileInput.current?.click()} disabled={loading}>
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
        or drop a CSV here — columns: family, size, elders, wheelchairs, sit_with, keep_apart
      </div>

      {fileError && <p className="banner banner--error">{fileError}</p>}

      {families.length > 0 && (
        <>
          <p className="summary">
            <strong>{stats.guests}</strong> guests · <strong>{stats.families}</strong> families ·{' '}
            <strong>{stats.elders}</strong> elders · <strong>{stats.wheelchairs}</strong> wheelchairs
            {errors.length > 0 && <> · {errors.length} row{errors.length === 1 ? '' : 's'} skipped</>}
          </p>

          {errors.length > 0 && (
            <ul className="row-errors">
              {errors.map((e) => (
                <li key={e.row}>
                  ! Row {e.row}: {e.message}
                </li>
              ))}
            </ul>
          )}

          <FamilyTable families={families} />
        </>
      )}

      {families.length === 0 && !fileError && !loading && (
        <p className="hint">Load a CSV or the sample wedding to see the guest list.</p>
      )}
    </section>
  )
}
