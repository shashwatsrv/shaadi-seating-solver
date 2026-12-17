export default function PlaceholderScreen({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="screen screen--placeholder">
      <h1>{title}</h1>
      <p className="hint">{children}</p>
    </section>
  )
}
