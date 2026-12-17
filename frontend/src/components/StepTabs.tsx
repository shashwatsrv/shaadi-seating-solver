interface Props {
  step: number
  hasGuests: boolean
}

const STEPS = ['Guests', 'Floor plan', 'Late change']

export default function StepTabs({ step, hasGuests }: Props) {
  return (
    <nav className="steps" aria-label="Steps">
      {STEPS.map((label, i) => {
        const n = i + 1
        const state = n === step ? 'active' : n < step || (n === 2 && hasGuests) ? 'done' : 'todo'
        return (
          <span key={label} className={`step step--${state}`}>
            <span className="step__num">{n}</span> {label}
          </span>
        )
      })}
    </nav>
  )
}
