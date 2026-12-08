export default function Disclaimer({ compact = false }) {
  return (
    <p className={`disclaimer ${compact ? 'disclaimer--compact' : ''}`}>
      Unofficial fan-made prank experience. Not affiliated with Rockstar Games.
    </p>
  )
}
