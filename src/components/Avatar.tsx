export function Avatar({ id, title }: { id: string; title: string }) {
  const hue = [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
  const letter = title.replace(/^[^\p{L}\p{N}]+/u, '').charAt(0).toUpperCase();
  return (
    <span className="avatar" aria-hidden="true" style={{ background: `linear-gradient(135deg, hsl(${hue} 80% 68%), hsl(${hue + 35} 70% 52%))` }}>
      {letter}
    </span>
  );
}
