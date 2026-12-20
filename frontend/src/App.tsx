import { useEffect, useMemo, useState } from 'react'
import FloorPlanScreen from './components/FloorPlanScreen'
import GuestsScreen from './components/GuestsScreen'
import Header, { type ScreenStep } from './components/Header'
import LateChangeScreen, { type LateChangeRecord } from './components/LateChangeScreen'
import PlaceholderScreen from './components/PlaceholderScreen'
import { ApiError, getEvent, getRun, publishRun } from './lib/api'
import { parseFamiliesCsv, type ParsedCsv } from './lib/csv'
import { SAMPLE_DATASETS, type SampleDataset } from './lib/datasets'
import { floorsEqual } from './lib/floorEditor'
import { partInfo, seatedGuests, totalGuests } from './lib/parts'
import { clearSession, loadSession, saveSession } from './lib/session'
import { awaitRun, describeSolveError, seatEveryone, type SolveErrorInfo } from './lib/solve'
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
  const [defaultFloor, setDefaultFloor] = useState<FloorPlan | null>(null)
  const [floor, setFloor] = useState<FloorPlan | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [lastRunCached, setLastRunCached] = useState(false)

  const [publishedRun, setPublishedRun] = useState<string | null>(null)
  const [publishedPlan, setPublishedPlan] = useState<Plan | null>(null)
  const [publishedFamilies, setPublishedFamilies] = useState<Family[] | null>(null)

  const [pinsDirty, setPinsDirty] = useState(false)
  const [floorDirty, setFloorDirty] = useState(false)
  const [seating, setSeating] = useState(false)
  const [restoring, setRestoring] = useState(true)
  const [solveError, setSolveError] = useState<SolveErrorInfo | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const [hasReplanDiff, setHasReplanDiff] = useState(false)
  const [appliedChanges, setAppliedChanges] = useState<LateChangeRecord[]>([])

  // Preload the sample hall so planners can customise it via drag-and-drop even before solving.
  useEffect(() => {
    let active = true
    loadSampleFloor()
      .then((hall) => {
        if (!active) return
        setDefaultFloor(hall)
        setFloor((prev) => prev ?? hall)
      })
      .catch(() => {
        // Fallback: runSolve will retry loading /sample-floor.json if needed.
      })
    return () => {
      active = false
    }
  }, [])

  // After a refresh, restore the saved event: the server keeps the families,
  // floor plan, published baseline and every run's plan (README, API and data contract).
  useEffect(() => {
    let active = true
    const restore = async () => {
      if (!import.meta.env.VITE_API_URL) return
      const session = loadSession()
      if (!session) return
      try {
        const event = await getEvent(session.eventId)
        if (!active) return
        setFamilies(event.families)
        setFloor(event.floor)
        setEventId(event.event_id)
        setPublishedRun(event.published_run)
        setSourceLabel('Saved event')
        let restoredPlan = false
        if (session.runId) {
          try {
            const result = await awaitRun(event.event_id, session.runId)
            if (!active) return
            setRunId(session.runId)
            setPlan(result.plan)
            setLastRunCached(result.cached)
            setStep(2)
            restoredPlan = true
          } catch {
            // The stored run failed or is gone; keep the event itself.
            saveSession(event.event_id)
          }
        }
        if (event.published_run) {
          try {
            const pub = await getRun(event.event_id, event.published_run)
            if (active && pub.status === 'done' && pub.plan) {
              const publishedPlan: Plan = { ...pub.plan, published: true }
              setPublishedPlan(publishedPlan)
              setPublishedFamilies(event.families)
              // No local run (e.g. solved on another device): show the published plan.
              if (!restoredPlan) {
                setRunId(event.published_run)
                setPlan(publishedPlan)
                setStep(2)
              }
            }
          } catch {
            // Without the published plan, step 3 still works from the current plan.
          }
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          clearSession() // the event is gone (e.g. the stack was redeployed): start fresh
        }
        // Other errors (offline, wrong URL): keep the session and start fresh.
      }
    }
    void restore().finally(() => {
      if (active) setRestoring(false)
    })
    return () => {
      active = false
    }
  }, [])

  const applyCsv = (text: string, sourceName: string) => {
    const result = parseFamiliesCsv(text)
    setParseResult(result)
    setSourceLabel(sourceName)
    setFamilies(result.families)
    setEventId(undefined)
    setRunId(undefined)
    setPlan(null)
    setLastRunCached(false)
    setPublishedRun(null)
    setPublishedPlan(null)
    setPublishedFamilies(null)
    setPinsDirty(false)
    setFloorDirty(false)
    setHasReplanDiff(false)
    setAppliedChanges([])
    setSolveError(null)
    setPublishError(null)
    clearSession() // a new guest list means a new event on the next solve
    if (result.families.length > 0) setStep(1)
  }

  const loadDataset = async (dataset: SampleDataset) => {
    setLoadingSample(true)
    try {
      const res = await fetch(dataset.url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      applyCsv(await res.text(), dataset.filename)
    } catch {
      setParseResult({
        families: [],
        errors: [],
        fileError: `Could not load ${dataset.label}. Try uploading a CSV instead.`,
      })
      setFamilies([])
    } finally {
      setLoadingSample(false)
    }
  }

  const loadSample = () => loadDataset(SAMPLE_DATASETS[0])

  const handleFloorChange = (nextFloor: FloorPlan) => {
    setFloor(nextFloor)
    // Clear any family pins referencing tables that were removed in the editor.
    const validIds = new Set(nextFloor.tables.map((t) => t.id))
    setFamilies((prev) =>
      prev.some((f) => f.pinned_table && !validIds.has(f.pinned_table))
        ? prev.map((f) => (f.pinned_table && !validIds.has(f.pinned_table) ? { ...f, pinned_table: undefined } : f))
        : prev,
    )
    if (plan) setFloorDirty(true)
  }

  const handleResetFloor = () => {
    if (!defaultFloor) return
    handleFloorChange(defaultFloor)
  }

  const runSolve = async (
    targetFamilies: Family[],
    opts?: { moveWeight?: number; targetStep?: ScreenStep; lateChanges?: LateChangeRecord[]; useCache?: boolean },
  ) => {
    setSeating(true)
    setSolveError(null)
    setPublishError(null)
    try {
      const hall = floor ?? (await loadSampleFloor())
      const result = await seatEveryone(targetFamilies, hall, eventId, opts?.moveWeight, opts?.useCache)
      setEventId(result.eventId)
      setRunId(result.run)
      saveSession(result.eventId, result.run)
      setFloor(hall)
      setFamilies(targetFamilies)
      setPlan(result.plan)
      setLastRunCached(result.cached)
      setPinsDirty(false)
      setFloorDirty(false)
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

  const resetEvent = () => {
    setStep(1)
    setFamilies([])
    setParseResult(null)
    setSourceLabel(null)
    setEventId(undefined)
    setRunId(undefined)
    setPlan(null)
    setLastRunCached(false)
    setPublishedRun(null)
    setPublishedPlan(null)
    setPublishedFamilies(null)
    setPinsDirty(false)
    setFloorDirty(false)
    setHasReplanDiff(false)
    setAppliedChanges([])
    setSolveError(null)
    setPublishError(null)
    setFloor(defaultFloor)
    clearSession()
    window.scrollTo(0, 0)
  }

  const handleKeepOldPlan = () => {
    if (!publishedPlan || !publishedFamilies || !publishedRun) return
    setPlan(publishedPlan)
    setFamilies(publishedFamilies)
    setRunId(publishedRun)
    setLastRunCached(false)
    setHasReplanDiff(false)
    setAppliedChanges([])
    setPinsDirty(false)
    setFloorDirty(false)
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
  const isCustomFloor = Boolean(floor && defaultFloor && !floorsEqual(floor, defaultFloor))

  if (restoring) {
    return (
      <div className="app-shell">
        <p style={{ padding: '2rem' }}>Loading your saved plan…</p>
      </div>
    )
  }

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
        isCached={lastRunCached}
        publishing={publishing}
        hasMoved={hasReplanDiff && (plan?.moved.length ?? 0) > 0}
        onPublish={() => void handlePublish()}
        onNewEvent={resetEvent}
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
            floor={floor}
            defaultFloor={defaultFloor}
            isCustomFloor={isCustomFloor}
            onCsvText={applyCsv}
            onSample={() => void loadSample()}
            onLoadDataset={(ds) => void loadDataset(ds)}
            onFloorChange={handleFloorChange}
            onResetFloor={handleResetFloor}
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
                <p className="footer-cta__hint">Instant if cached in DynamoDB, otherwise about 10 seconds.</p>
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
            defaultFloor={defaultFloor}
            pinsDirty={pinsDirty}
            floorDirty={floorDirty}
            isCached={lastRunCached}
            solving={seating}
            solveError={solveError}
            onTogglePin={handleTogglePin}
            onResolveWithPins={() => void runSolve(families)}
            onFloorChange={handleFloorChange}
            onResetFloor={handleResetFloor}
            onResolveFloor={() => void runSolve(families)}
            onSolveFresh={() => void runSolve(families, { useCache: false })}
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
