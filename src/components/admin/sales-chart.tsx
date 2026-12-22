import { formatPrice } from "@/lib/format";

export type WeekPoint = { label: string; range: string; total: number; count: number };

/** Yuvarlak bir üst sınır: 183.000 → 200.000 */
function niceMax(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return [1, 2, 2.5, 5, 10].map((step) => step * power).find((step) => step >= value)!;
}

const compact = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });

/** Haftalık tutar çubukları. Tek seri olduğu için renk açıklaması yok. */
export function SalesChart({ weeks }: { weeks: WeekPoint[] }) {
  const max = niceMax(Math.max(...weeks.map((week) => week.total)));
  const ticks = [max, max / 2, 0];

  return (
    <figure>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden="true" className="flex h-44 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="-my-2 leading-4">
              {tick === 0 ? "0" : `₺${compact.format(tick)}`}
            </span>
          ))}
        </div>
        <div className="relative h-44">
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
            {ticks.map((tick) => (
              <span key={tick} className="h-px bg-border" />
            ))}
          </div>
          <ol className="absolute inset-0 flex items-end">
            {weeks.map((week, index) => (
              <li
                key={week.range}
                tabIndex={0}
                aria-label={`${week.range}: ${formatPrice(week.total)}, ${week.count} sipariş`}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center rounded-md px-px outline-none hover:bg-secondary/70 focus-visible:bg-secondary"
              >
                <span
                  className={`w-full max-w-6 rounded-t-[4px] ${index === weeks.length - 1 ? "bg-accent" : "bg-primary"} ${week.total > 0 ? "min-h-1" : ""}`}
                  style={{ height: `${(week.total / max) * 100}%` }}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg bg-foreground px-3 py-2 text-xs whitespace-nowrap text-background shadow-lg group-hover:block group-focus-visible:block ${
                    index > weeks.length / 2 ? "right-0" : "left-0"
                  }`}
                >
                  <span className="block font-semibold tabular-nums">{formatPrice(week.total)}</span>
                  {week.range} · {week.count} sipariş
                </span>
              </li>
            ))}
          </ol>
        </div>
        <span />
        <ol aria-hidden="true" className="mt-2 flex text-xs text-muted-foreground">
          {weeks.map((week, index) => (
            <li key={week.range} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
              {/* Etiketler sığsın diye üç haftada bir; son hafta her zaman yazılır */}
              {(weeks.length - 1 - index) % 3 === 0 ? week.label : ""}
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
