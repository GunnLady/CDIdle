/** Named bar with its numbers, so that colour is never the only clue. */
export default function Gauge({ label, value, max, color, text = `${value}/${max}` }: { label: string; value: number; max: number; color: string; text?: string }) {
  const share = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return <div className="min-w-0 flex-1 text-[13px] leading-tight">
    <span className="flex justify-between gap-2"><span className="text-[#a8937d]">{label}</span><span className="whitespace-nowrap font-mono text-ui-text">{text}</span></span>
    <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-black/60">
      <span className={`block h-full ${color}`} style={{ width: `${share}%` }} />
    </span>
  </div>;
}
