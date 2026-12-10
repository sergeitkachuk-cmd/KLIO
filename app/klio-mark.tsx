/* The KLIO mark: a minimal «К» drawn with the same thin rounded strokes the
   old eight-ray star used — a stem, two detached arms and a green node where
   they meet. Colour comes from currentColor; the node is always green.
   The glyph sits 5 units right of the box centre: the long stem carries most
   of the visual weight, so this is what reads as centred. */
export function KlioMark({ className }: { className?: string }) {
  return (
    <svg className={`klio-k${className ? ` ${className}` : ""}`} viewBox="0 0 100 100" width="100%" height="100%" fill="none" strokeWidth={7} aria-hidden="true">
      <path className="klio-k-stem" d="M36 15V85" stroke="currentColor" strokeLinecap="round"/>
      <path className="klio-k-arm" d="M53 44L76 17" stroke="currentColor" strokeLinecap="round"/>
      <path className="klio-k-arm" d="M53 56L76 83" stroke="currentColor" strokeLinecap="round"/>
      <circle className="klio-k-node" cx="47" cy="50" r="5.5" fill="#4fbf72"/>
    </svg>
  );
}
