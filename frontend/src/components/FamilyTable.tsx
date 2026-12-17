import type { Family } from '../types'

export default function FamilyTable({ families }: { families: Family[] }) {
  const names = (list: string[]) => (list.length === 0 ? '—' : list.join('; '))
  return (
    <div className="table-wrap">
      <table className="family-table">
        <thead>
          <tr>
            <th>Family</th>
            <th>Size</th>
            <th>Elders</th>
            <th>Wheelchairs</th>
            <th>Sit with</th>
            <th>Keep apart</th>
          </tr>
        </thead>
        <tbody>
          {families.map((f) => (
            <tr key={f.name}>
              <td>{f.name}</td>
              <td>{f.size}</td>
              <td>{f.elders}</td>
              <td>{f.wheelchairs}</td>
              <td className="names">{names(f.sit_with)}</td>
              <td className="names">{names(f.keep_apart)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
