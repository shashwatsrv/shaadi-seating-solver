import { useId } from 'react'
import { CHECK_ICON_PATH, SINGLE_PETAL_PATH } from '../lib/marigold'
import type { Plan } from '../types'

export type ScreenStep = 1 | 2 | 3

interface Props {
  step: ScreenStep
  onSelectStep: (step: ScreenStep) => void
  plan: Plan | null
  seatedCount: number
  totalCount: number
  isPublished: boolean
  isCached?: boolean
  publishing: boolean
  hasMoved: boolean
  onPublish: () => void
  onNewEvent?: () => void
}

const PETAL_ANGLES = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324]
const TORAN_BLOOMS = [0, 15, 30, 45, 60, 75, 90, 105, 120]

export default function Header({
  step,
  onSelectStep,
  plan,
  seatedCount,
  totalCount,
  isPublished,
  isCached,
  publishing,
  hasMoved,
  onPublish,
  onNewEvent,
}: Props) {
  const toranId = `toran-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  const tabs: { id: ScreenStep; label: string; dot?: boolean }[] = [
    { id: 1, label: 'Guests' },
    { id: 2, label: 'Seating plan' },
    { id: 3, label: 'Late change', dot: hasMoved },
  ]

  return (
    <header className="site-header">
      <svg aria-hidden="true" className="toran-svg" width="100%" height="56">
        <defs>
          <pattern id={toranId} width="120" height="56" patternUnits="userSpaceOnUse">
            <g transform="translate(43 8) rotate(14)">
              <path d="M0 0C7.5 7.5 6.8 21.0 0 30C-6.8 21.0 -7.5 7.5 0 0Z" fill="#4F6B2A" />
              <path d="M0 2V24" stroke="#93A86B" strokeWidth="1" />
            </g>
            <g transform="translate(77 8) rotate(-14)">
              <path d="M0 0C7.5 7.5 6.8 21.0 0 30C-6.8 21.0 -7.5 7.5 0 0Z" fill="#4F6B2A" />
              <path d="M0 2V24" stroke="#93A86B" strokeWidth="1" />
            </g>
            <g transform="translate(60 8) rotate(0)">
              <path d="M0 0C8.5 9.2 7.7 25.9 0 37C-7.7 25.9 -8.5 9.2 0 0Z" fill="#4F6B2A" />
              <path d="M0 2V31" stroke="#93A86B" strokeWidth="1" />
            </g>
            {[0, 120].map((x) => (
              <g key={x}>
                <path d={`M${x} 6V46`} stroke="#B8862B" strokeWidth="1.5" />
                <g transform={`translate(${x} 39)`}>
                  <path d="M0 0C4.2 3.5 3.8 9.8 0 14C-3.8 9.8 -4.2 3.5 0 0Z" fill="#4F6B2A" />
                  <path d="M0 2V8" stroke="#93A86B" strokeWidth="1" />
                </g>
                <g transform={`translate(${x} 21)`}>
                  <path
                    d="M5.2 0.0Q7.0 2.3 4.2 3.1Q4.3 6.0 1.6 4.9Q0.0 7.4 -1.6 4.9Q-4.3 6.0 -4.2 3.1Q-7.0 2.3 -5.2 0.0Q-7.0 -2.3 -4.2 -3.1Q-4.3 -6.0 -1.6 -4.9Q-0.0 -7.4 1.6 -4.9Q4.3 -6.0 4.2 -3.1Q7.0 -2.3 5.2 -0.0Z"
                    fill="#F59B0B"
                  />
                  <path
                    d="M2.7 0.0Q3.9 1.6 1.9 1.9Q1.6 3.9 0.0 2.7Q-1.6 3.9 -1.9 1.9Q-3.9 1.6 -2.7 0.0Q-3.9 -1.6 -1.9 -1.9Q-1.6 -3.9 -0.0 -2.7Q1.6 -3.9 1.9 -1.9Q3.9 -1.6 2.7 -0.0Z"
                    fill="#FFC34D"
                  />
                </g>
                <g transform={`translate(${x} 32)`}>
                  <path
                    d="M5.2 0.0Q7.0 2.3 4.2 3.1Q4.3 6.0 1.6 4.9Q0.0 7.4 -1.6 4.9Q-4.3 6.0 -4.2 3.1Q-7.0 2.3 -5.2 0.0Q-7.0 -2.3 -4.2 -3.1Q-4.3 -6.0 -1.6 -4.9Q-0.0 -7.4 1.6 -4.9Q4.3 -6.0 4.2 -3.1Q7.0 -2.3 5.2 -0.0Z"
                    fill="#E57F06"
                  />
                  <path
                    d="M2.7 0.0Q3.9 1.6 1.9 1.9Q1.6 3.9 0.0 2.7Q-1.6 3.9 -1.9 1.9Q-3.9 1.6 -2.7 0.0Q-3.9 -1.6 -1.9 -1.9Q-1.6 -3.9 -0.0 -2.7Q1.6 -3.9 1.9 -1.9Q3.9 -1.6 2.7 -0.0Z"
                    fill="#F59B0B"
                  />
                </g>
              </g>
            ))}
            {TORAN_BLOOMS.map((x, idx) => (
              <g key={x} transform={`translate(${x} 8)`}>
                <path
                  d="M6.6 0.0Q8.9 2.9 5.3 3.9Q5.5 7.6 2.0 6.3Q0.0 9.4 -2.0 6.3Q-5.5 7.6 -5.3 3.9Q-8.9 2.9 -6.6 0.0Q-8.9 -2.9 -5.3 -3.9Q-5.5 -7.6 -2.0 -6.3Q-0.0 -9.4 2.0 -6.3Q5.5 -7.6 5.3 -3.9Q8.9 -2.9 6.6 -0.0Z"
                  fill={idx % 2 === 0 ? '#F59B0B' : '#E57F06'}
                />
                <path
                  d="M3.4 0.0Q5.0 2.1 2.4 2.4Q2.1 5.0 0.0 3.4Q-2.1 5.0 -2.4 2.4Q-5.0 2.1 -3.4 0.0Q-5.0 -2.1 -2.4 -2.4Q-2.1 -5.0 -0.0 -3.4Q2.1 -5.0 2.4 -2.4Q5.0 -2.1 3.4 -0.0Z"
                  fill={idx % 2 === 0 ? '#FFC34D' : '#F59B0B'}
                />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="56" fill={`url(#${toranId})`} />
        <rect width="100%" height="3" fill="#8E1B2E" />
      </svg>

      <div className="header-bar">
        <div className="brand-lockup">
          <svg aria-hidden="true" className="brand-mark" width="38" height="38" viewBox="-54 -54 108 108">
            <g fill="#F59B0B" stroke="#A85B00" strokeWidth="3">
              {PETAL_ANGLES.map((deg) => (
                <path key={deg} d={SINGLE_PETAL_PATH} transform={`rotate(${deg})`} />
              ))}
            </g>
            <path
              d="M22.0 0.0Q28.0 7.5 19.1 11.0Q20.5 20.5 11.0 19.1Q7.5 28.0 0.0 22.0Q-7.5 28.0 -11.0 19.1Q-20.5 20.5 -19.1 11.0Q-28.0 7.5 -22.0 0.0Q-28.0 -7.5 -19.1 -11.0Q-20.5 -20.5 -11.0 -19.1Q-7.5 -28.0 -0.0 -22.0Q7.5 -28.0 11.0 -19.1Q20.5 -20.5 19.1 -11.0Q28.0 -7.5 22.0 -0.0Z"
              fill="#8E1B2E"
            />
            <path
              d="M10.0 0.0Q13.9 5.7 7.1 7.1Q5.7 13.9 0.0 10.0Q-5.7 13.9 -7.1 7.1Q-13.9 5.7 -10.0 0.0Q-13.9 -5.7 -7.1 -7.1Q-5.7 -13.9 -0.0 -10.0Q5.7 -13.9 7.1 -7.1Q13.9 -5.7 10.0 -0.0Z"
              fill="#FFC34D"
            />
          </svg>
          <span className="brand-title">Shaadi Seating Solver</span>
          <span lang="hi" className="brand-hindi" title="Every guest, the right place">
            हर मेहमान, सही स्थान
          </span>
        </div>

        <nav aria-label="Screens" className="screen-nav">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab ${step === tab.id ? 'nav-tab--active' : ''}`}
              aria-current={step === tab.id ? 'page' : undefined}
              onClick={() => onSelectStep(tab.id)}
            >
              {tab.label}
              {tab.dot && <span className="nav-tab__dot" aria-label="has moves" />}
            </button>
          ))}
        </nav>

        {onNewEvent && (
          <button
            type="button"
            className="btn btn--outline-maroon btn--sm"
            onClick={() => {
              if (window.confirm('Start a new event? This page will forget the current plan.')) onNewEvent()
            }}
          >
            New event
          </button>
        )}

        {plan && (
          <div className="header-status">
            <h1 className="header-seated">
              {seatedCount} of {totalCount} seated
            </h1>
            <span className="status-pill">
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={CHECK_ICON_PATH} />
              </svg>
              {plan.status === 'optimal' ? 'Optimal plan' : 'Best plan found'}
            </span>
            {isCached && (
              <span className="status-pill status-pill--cached" title="Served instantly from DynamoDB solve cache">
                Cached
              </span>
            )}
            {isPublished ? (
              <span className="status-pill status-pill--published">
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={CHECK_ICON_PATH} />
                </svg>
                Published
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--maroon"
                disabled={publishing}
                onClick={onPublish}
              >
                {publishing ? 'Publishing…' : 'Publish plan'}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
