import { useMemo, useState } from 'react'
import FloorPlanScreen from './components/FloorPlanScreen'
import GuestsScreen from './components/GuestsScreen'
import Header, { type ScreenStep } from './components/Header'
import LateChangeScreen, { type LateChangeRecord } from './components/LateChangeScreen'
import PlaceholderScreen from './components/PlaceholderScreen'
import { publishRun } from './lib/api'
import { parseFamiliesCsv, type ParsedCsv } from './lib/csv'
import { partInfo, seatedGuests, totalGuests } from './lib/parts'
import { describeSolveError, seatEveryone, type SolveErrorInfo } from './lib/solve'
import type { Family, FloorPlan, Plan } from './types'

async function loadSampleFloor(): Promise<FloorPlan> {
  const res = await fetch('/sample-floor.json')
  if (!res.ok) throw new Error('Could not load the floor plan. Please try again.')
  return res.json()
}

export default function App() {
  const [step, setStep] = useState<ScreenStep>(1)
  const [families, setFamilies] = useState<Family[]>([])
  const [parseResult, setParseResult] = useState<ParsedCsv | null>(null)
  const [sourceLabel, setSourceLabel] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)

  const [eventId, setEventId] = useState<string | undefined>()
  const [runId, setRunId] = useState<string | undefined>()
  const [floor, setFloor] = useState<FloorPlan | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)

  const [publishedRun, setPublishedRun] = useState<string | null>(null)
  const [publishedPlan, setPublishedPlan] = useState<Plan | null>(null)
  const [publishedFamilies, setPublishedFamilies] = useState<Family[] | null>(null)

  const [pinsDirty, setPinsDirty] = useState(false)
  const [seating, setSeating] = useState(false)
  const [solveError, setSolveError] = useState<SolveErrorInfo | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const [hasReplanDiff, setHasReplanDiff] = useState(false)
  const [appliedChanges, setAppliedChanges] = useState<LateChangeRecord[]>([])

  const applyCsv = (text: string, sourceName: string) => {
    const result = parseFamiliesCsv(text)
    setParseResult(result)
    setSourceLabel(sourceName)
    setFamilies(result.families)
    setEventId(undefined)
    setRunId(undefined)
    setPlan(null)
    setPublishedRun(null)
    setPublishedPlan(null)
    setPublishedFamilies(null)
    setPinsDirty(false)
    setHasReplanDiff(false)
    setAppliedChanges([])
    setSolveError(null)
    setPublishError(null)
    if (result.families.length > 0) setStep(1)
  }

  const loadSample = async () => {
    setLoadingSample(true)
    try {
      const res = await fetch('/sample-wedding.csv')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      applyCsv(await res.text(), 'sample-wedding.csv')
    } catch {
      setParseResult({
        families: [],
        errors: [],
        fileError: 'Could not load the sample wedding. Try uploading a CSV instead.',
      })
      setFamilies([])
    } finally {
      setLoadingSample(false)
    }
  }

  const runSolve = async (
    targetFamilies: Family[],
    opts?: { moveWeight?: number; targetStep?: ScreenStep; lateChanges?: LateChangeRecord[] },
  ) => {
    setSeating(true)
    setSolveError(null)
    setPublishError(null)
    try {
      const hall = floor ?? (await loadSampleFloor())
      const result = await seatEveryone(targetFamilies, hall, eventId, opts?.moveWeight)
      setEventId(result.eventId)
      setRunId(result.run)
      setFloor(hall)
      setFamilies(targetFamilies)
      setPlan(result.plan)
      setPinsDirty(false)
      if (opts?.lateChanges) {
        setHasReplanDiff(true)
        setAppliedChanges(opts.lateChanges)
      }
      if (opts?.targetStep) {
        setStep(opts.targetStep)
        window.scrollTo(0, 0)
      }
    } catch (e) {
      setSolveError(describeSolveError(e))
    } finally {
      setSeating(false)
    }
  }

  const handlePublish = async () => {
    if (!eventId || !runId || !plan) return
    setPublishing(true)
    setPublishError(null)
    try {
      const res = await publishRun(eventId, runId)
      setPublishedRun(res.published_run)
      const nextPlan: Plan = { ...plan, published: true }
      setPlan(nextPlan)
      setPublishedPlan(nextPlan)
      setPublishedFamilies(families)
    } catch (e) {
      setPublishError(describeSolveError(e).message)
    } finally {
      setPublishing(false)
    }
  }

  const handleTogglePin = (familyOrigName: string, tableId: string) => {
    setFamilies((prev) =>
      prev.map((f) => {
        if (f.name !== familyOrigName) return f
        const nextPin = f.pinned_table === tableId ? undefined : tableId
        return { ...f, pinned_table: nextPin }
      }),
    )
    setPinsDirty(true)
  }

  const handleKeepOldPlan = () => {
    if (!publishedPlan || !publishedFamilies || !publishedRun) return
    setPlan(publishedPlan)
    setFamilies(publishedFamilies)
    setRunId(publishedRun)
    setHasReplanDiff(false)
    setAppliedChanges([])
    setPinsDirty(false)
    setSolveError(null)
    setPublishError(null)
  }

  const headerCounts = useMemo(() => {
    if (!plan || !floor) return { seated: 0, total: totalGuests(families) }
    const parts = partInfo(families, floor)
    return {
      seated: seatedGuests(plan, parts),
      total: totalGuests(families),
    }
  }, [plan, floor, families])

  const isCurrentPublished = Boolean(runId && publishedRun && runId === publishedRun)

  return (
    <div className="app-shell">
      <Header
        step={step}
        onSelectStep={(next) => {
          setStep(next)
          setSolveError(null)
          setPublishError(null)
        }}
        plan={plan}
        seatedCount={headerCounts.seated}
        totalCount={headerCounts.total}
        isPublished={isCurrentPublished}
        publishing={publishing}
        hasMoved={hasReplanDiff && (plan?.moved.length ?? 0) > 0}
        onPublish={() => void handlePublish()}
      />

      {publishError && (
        <div className="header-alert-wrap">
          <div className="banner banner--error banner-row" role="alert">
            <span>
              <strong>Could not publish plan:</strong> {publishError}
            </span>
            <button type="button" className="btn btn--outline-maroon btn--sm" onClick={() => void handlePublish()}>
              Retry
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <>
          <GuestsScreen
            families={families}
            parseResult={parseResult}
            sourceLabel={sourceLabel}
            loading={loadingSample || seating}
            onCsvText={applyCsv}
            onSample={() => void loadSample()}
          />

          {families.length > 0 && (
            <div className="footer-cta">
              {solveError && (
                <div className="solve-error" role="alert">
                  <div className="solve-error__head">
                    <p>{solveError.message}</p>
                    <button
                      type="button"
                      className="btn btn--outline-maroon btn--sm"
                      onClick={() => void runSolve(families, { targetStep: 2 })}
                    >
                      Retry
                    </button>
                  </div>
                  {solveError.details.length > 0 && (
                    <ul>
                      {solveError.details.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <button
                type="button"
                className="btn btn--maroon btn--big"
                onClick={() => void runSolve(families, { targetStep: 2 })}
                disabled={seating}
              >
                {seating ? 'Seating everyone…' : 'Seat everyone →'}
              </button>
              {seating && (
                <p className="footer-cta__hint">About 10 seconds, a little longer the first time.</p>
              )}
            </div>
          )}
        </>
      )}

      {step === 2 &&
        (plan && floor ? (
          <FloorPlanScreen
            plan={plan}
            families={families}
            floor={floor}
            pinsDirty={pinsDirty}
            solving={seating}
            solveError={solveError}
            onTogglePin={handleTogglePin}
            onResolveWithPins={() => void runSolve(families)}
          />
        ) : (
          <PlaceholderScreen
            title="Seating plan"
            actionLabel="Go to Guests"
            onAction={() => setStep(1)}
          >
            Load your guest list and press “Seat everyone” on the Guests screen to generate the hall map.
          </PlaceholderScreen>
        ))}

      {step === 3 &&
        (plan && floor ? (
          <LateChangeScreen
            plan={plan}
            floor={floor}
            families={families}
            publishedPlan={publishedPlan}
            publishedFamilies={publishedFamilies}
            isPublished={isCurrentPublished}
            publishing={publishing}
            solving={seating}
            solveError={solveError}
            hasReplanDiff={hasReplanDiff}
            appliedChanges={appliedChanges}
            onPublish={() => void handlePublish()}
            onReplan={(nextFamilies, moveWeight, changes) =>
              void runSolve(nextFamilies, { moveWeight, lateChanges: changes })
            }
            onKeepOldPlan={handleKeepOldPlan}
            onTogglePin={handleTogglePin}
          />
        ) : (
          <PlaceholderScreen
            title="Late change"
            actionLabel="Go to Guests"
            onAction={() => setStep(1)}
          >
            Generate and publish a seating plan first, then return here to handle last-minute arrivals, cancellations,
            or size changes with minimal moves.
          </PlaceholderScreen>
        ))}
    </div>
  )
}
