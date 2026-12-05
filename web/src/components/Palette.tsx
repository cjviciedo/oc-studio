export default function Palette({ colors, height = 28 }: { colors: string[] | null | undefined; height?: number }) {
  if (!colors?.length) return null;
  return (
    <div className="palette" style={{ height }} aria-label={`Palette: ${colors.join(', ')}`}>
      {colors.map((c) => <span key={c} style={{ background: c }} title={c} />)}
    </div>
  );
}
