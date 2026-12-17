import { useState } from 'react'
import GuestsScreen from './components/GuestsScreen'
import FloorPlanScreen from './components/FloorPlanScreen'
import PlaceholderScreen from './components/PlaceholderScreen'
import StepTabs from './components/StepTabs'
import { parseFamiliesCsv, type ParsedCsv } from './lib/csv'
import { describeSolveError, seatEveryone, type SolveErrorInfo } from './lib/solve'
import type { Family, FloorPlan, Plan } from './types'

// Until the floor plan screen (task 9) lets the planner set up a hall, every
// solve uses the sample hall: 42 tables of 10 with doors and heaters.
async function loadSampleFloor(): Promise<FloorPlan> {
  const res = await fetch('/sample-floor.json')
  if (!res.ok) throw new Error('Could not load the floor plan. Please try again.')
  return res.json()
}

export default function App() {
  const [step, setStep] = useState(1)
  const [families, setFamilies] = useState<Family[]>([])
  const [parseResult, setParseResult] = useState<ParsedCsv | null>(null)
  const [loading, setLoading] = useState(false)

  const [eventId, setEventId] = useState<string | undefined>()
  const [floor, setFloor] = useState<FloorPlan | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [seating, setSeating] = useState(false)
  const [solveError, setSolveError] = useState<SolveErrorInfo | null>(null)

  const applyCsv = (text: string) => {
    const result = parseFamiliesCsv(text)
    setParseResult(result)
    setFamilies(result.families)
    setPlan(null)
    setSolveError(null)
    if (result.families.length > 0) setStep(1)
  }

  const loadSample = async () => {
    setLoading(true)
    try {
      const res = await fetch('/sample-wedding.csv')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      applyCsv(await res.text())
    } catch {
      setParseResult({ families: [], errors: [], fileError: 'Could not load the sample wedding. Try uploading a CSV instead.' })
      setFamilies([])
    } finally {
      setLoading(false)
    }
  }

  const seat = async () => {
    setSeating(true)
    setSolveError(null)
    try {
      const hall = await loadSampleFloor()
      const result = await seatEveryone(families, hall, eventId)
      setEventId(result.eventId)
      setFloor(hall)
      setPlan(result.plan)
      setStep(2)
      window.scrollTo(0, 0)
    } catch (e) {
      setSolveError(describeSolveError(e))
    } finally {
      setSeating(false)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Shaadi Seating</span>
        <StepTabs step={step} hasGuests={families.length > 0} />
      </header>

      {step === 1 && (
        <GuestsScreen
          families={families}
          parseResult={parseResult}
          loading={loading || seating}
          onCsvText={applyCsv}
          onSample={() => void loadSample()}
        />
      )}
      {step === 2 &&
        (plan && floor ? (
          <FloorPlanScreen plan={plan} families={families} floor={floor} onBack={() => setStep(1)} />
        ) : (
          <PlaceholderScreen title="Floor plan">Press "Seat everyone" on the guests step to see a plan.</PlaceholderScreen>
        ))}
      {step === 3 && (
        <PlaceholderScreen title="Late change">
          Re-planning with minimal moves connects here once the API is wired up.
        </PlaceholderScreen>
      )}

      {families.length > 0 && step === 1 && (
        <div className="footer-cta">
          {solveError && (
            <div className="solve-error" role="alert">
              <p>{solveError.message}</p>
              {solveError.details.length > 0 && (
                <ul>
                  {solveError.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <button className="btn btn--primary btn--big" onClick={() => void seat()} disabled={seating}>
            {seating ? 'Seating…' : 'Seat everyone →'}
          </button>
          {seating && <p className="footer-cta__hint">About 10 seconds, a little longer the first time.</p>}
        </div>
      )}
    </div>
  )
}
