"use client";

import { useMemo, useRef, useState } from "react";
import { RotateCw } from "lucide-react";

import type { Piece } from "@/lib/dimensions";

type Placed = Piece & { x: number; y: number };

const GAP = 30;
// Köşe takımında oturma derinliği (cm); yalnızca L çizimi için.
const SEAT = 90;

const clamp = (value: number, max: number) => Math.max(0, Math.min(value, max));

/** Parçaları soldan sağa, sığmayınca alt sıraya dizer. */
function arrange(pieces: Piece[], roomWidth: number, roomDepth: number): Placed[] {
  let x = GAP;
  let y = GAP;
  let rowDepth = 0;
  return pieces.map((piece) => {
    if (x > GAP && x + piece.width > roomWidth - GAP) {
      x = GAP;
      y += rowDepth + GAP;
      rowDepth = 0;
    }
    const placed = {
      ...piece,
      x: clamp(x, roomWidth - piece.width),
      y: clamp(y, roomDepth - piece.depth),
    };
    x += piece.width + GAP;
    rowDepth = Math.max(rowDepth, piece.depth);
    return placed;
  });
}

function toCm(metres: string): number {
  const value = Number(metres.replace(",", "."));
  return Number.isFinite(value) ? Math.round(Math.min(15, Math.max(1, value)) * 100) : 400;
}

/** Ürünün gerçek ölçülerini müşterinin odasına ölçekli yerleştirir. */
export function RoomPlan({ pieces }: { pieces: Piece[] }) {
  const [width, setWidth] = useState("5");
  const [depth, setDepth] = useState("4");
  const roomWidth = toCm(width);
  const roomDepth = toCm(depth);
  const [placed, setPlaced] = useState(() => arrange(pieces, 500, 400));
  const [selected, setSelected] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  // Döndürülse bile odaya girmeyen ilk parça; taşması kesik çizgiyle gösterilir.
  const oversized = pieces.find(
    (piece) =>
      piece.width > Math.max(roomWidth, roomDepth) || piece.depth > Math.min(roomWidth, roomDepth),
  );
  const share = useMemo(() => {
    const area = pieces.reduce((sum, piece) => {
      if (piece.round) return sum + Math.PI * (piece.width / 2) ** 2;
      if (piece.corner) return sum + SEAT * (piece.width + piece.depth - SEAT);
      return sum + piece.width * piece.depth;
    }, 0);
    return Math.round((area / (roomWidth * roomDepth)) * 100);
  }, [pieces, roomWidth, roomDepth]);

  const verdict = oversized
    ? `Sığmıyor: ürün ${oversized.width} × ${oversized.depth} cm, odanız ${roomWidth} × ${roomDepth} cm. Ölçünüze özel üretim için bize yazın.`
    : share > 55
      ? `Sığabilir ama dar kalır: zeminin %${share} kadarını kaplıyor.`
      : `Rahat sığıyor: zeminin %${share} kadarını kaplıyor.`;

  function resize(nextWidth: string, nextDepth: string) {
    setWidth(nextWidth);
    setDepth(nextDepth);
    setPlaced(arrange(pieces, toCm(nextWidth), toCm(nextDepth)));
  }

  function move(index: number, x: number, y: number) {
    setPlaced((items) =>
      items.map((item, i) =>
        i === index
          ? {
              ...item,
              x: clamp(Math.round(x), roomWidth - item.width),
              y: clamp(Math.round(y), roomDepth - item.depth),
            }
          : item,
      ),
    );
  }

  function rotate(index: number) {
    setPlaced((items) =>
      items.map((item, i) =>
        i === index
          ? {
              ...item,
              width: item.depth,
              depth: item.width,
              x: clamp(item.x, roomWidth - item.depth),
              y: clamp(item.y, roomDepth - item.width),
            }
          : item,
      ),
    );
  }

  function toRoom(event: React.PointerEvent): { x: number; y: number } {
    const matrix = svgRef.current!.getScreenCTM()!.inverse();
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: point.x, y: point.y };
  }

  const fieldClass =
    "h-12 w-24 border border-foreground bg-card px-3 text-lg font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring";
  const viewWidth = Math.max(roomWidth, oversized?.width ?? 0);
  const viewDepth = Math.max(roomDepth, oversized?.depth ?? 0);
  const fontSize = Math.max(viewWidth, viewDepth) / 30;

  return (
    <section className="bg-blush">
      <div className="wrap grid gap-x-16 gap-y-10 py-16 lg:grid-cols-[4fr_7fr] lg:py-24">
        <div>
          <h2 className="font-heading text-5xl leading-none font-medium sm:text-6xl">
            Yerine sığar mı?
          </h2>
          <p className="mt-5 max-w-md leading-relaxed">
            Odanızın ölçüsünü yazın, parçaları sürükleyip yerleştirin. Her şey gerçek ölçekte.
          </p>
          <div className="mt-6 flex flex-wrap items-end gap-3">
            <label className="block text-sm font-medium">
              <span className="mb-1.5 block">Genişlik (m)</span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max="15"
                step="0.1"
                value={width}
                onChange={(event) => resize(event.target.value, depth)}
                className={fieldClass}
              />
            </label>
            <label className="block text-sm font-medium">
              <span className="mb-1.5 block">Derinlik (m)</span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max="15"
                step="0.1"
                value={depth}
                onChange={(event) => resize(width, event.target.value)}
                className={fieldClass}
              />
            </label>
            <button
              type="button"
              onClick={() => rotate(selected)}
              className="inline-flex rounded-xl h-12 items-center gap-2 border border-foreground px-4 font-medium transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <RotateCw aria-hidden="true" className="size-4" />
              Seçileni çevir
            </button>
          </div>
          <p role="status" className="mt-6 max-w-md font-heading text-2xl leading-snug font-semibold">
            {verdict}
          </p>
          <p className="mt-4 max-w-md text-sm text-foreground/75">
            Çizim ürün ölçülerinden otomatik hazırlanır. Kapı ve geçiş payını ayrıca düşünün.
          </p>
        </div>

        <svg
          ref={svgRef}
          viewBox={`-${fontSize * 2.4} -${fontSize * 2.4} ${viewWidth + fontSize * 3} ${viewDepth + fontSize * 3}`}
          className="max-h-[34rem] w-full touch-pan-y select-none"
          role="group"
          aria-label={`${roomWidth} × ${roomDepth} cm oda planı`}
        >
          <defs>
            <pattern id="metre" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M100 0H0V100" fill="none" stroke="var(--border)" strokeWidth={fontSize / 12} />
            </pattern>
          </defs>
          <rect width={roomWidth} height={roomDepth} fill="var(--card)" />
          <rect
            width={roomWidth}
            height={roomDepth}
            fill="url(#metre)"
            stroke="var(--foreground)"
            strokeWidth={fontSize / 3}
            strokeLinejoin="round"
          />
          <g fill="var(--foreground)" fontSize={fontSize} fontWeight="600" textAnchor="middle">
            <text x={roomWidth / 2} y={-fontSize}>
              {roomWidth} cm
            </text>
            <text transform={`translate(${-fontSize} ${roomDepth / 2}) rotate(-90)`}>
              {roomDepth} cm
            </text>
          </g>

          {oversized && (
            <g>
              <rect
                width={oversized.width}
                height={oversized.depth}
                rx={oversized.round ? oversized.width / 2 : 0}
                fill="var(--accent)"
                fillOpacity="0.2"
                stroke="var(--accent)"
                strokeWidth={fontSize / 4}
                strokeDasharray={fontSize / 2}
              />
              <text
                x={oversized.width / 2}
                y={oversized.depth / 2}
                fill="var(--foreground)"
                fontSize={fontSize}
                fontWeight="600"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {oversized.width} × {oversized.depth}
              </text>
            </g>
          )}
          {!oversized &&
            placed.map((piece, index) => {
              const active = index === selected;
              const fill = active ? "var(--accent)" : "var(--primary)";
              return (
                <g
                  key={index}
                  role="button"
                  tabIndex={0}
                  aria-label={`${piece.label || "Parça"} ${piece.width} × ${piece.depth} cm. Ok tuşlarıyla taşıyın, R ile çevirin.`}
                  aria-pressed={active}
                  transform={`translate(${piece.x} ${piece.y})`}
                  className="cursor-grab touch-none outline-none focus-visible:[&>:first-child]:stroke-(--foreground) active:cursor-grabbing"
                  onPointerDown={(event) => {
                    const point = toRoom(event);
                    drag.current = { dx: point.x - piece.x, dy: point.y - piece.y };
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setSelected(index);
                  }}
                  onPointerMove={(event) => {
                    if (!drag.current) return;
                    const point = toRoom(event);
                    move(index, point.x - drag.current.dx, point.y - drag.current.dy);
                  }}
                  onPointerUp={() => {
                    drag.current = null;
                  }}
                  onPointerCancel={() => {
                    drag.current = null;
                  }}
                  onFocus={() => setSelected(index)}
                  onKeyDown={(event) => {
                    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[
                      event.key
                    ];
                    if (step) {
                      event.preventDefault();
                      move(index, piece.x + step[0], piece.y + step[1]);
                    }
                    if (event.key.toLowerCase() === "r") rotate(index);
                  }}
                >
                  {piece.round ? (
                    <circle
                      cx={piece.width / 2}
                      cy={piece.width / 2}
                      r={piece.width / 2}
                      fill={fill}
                      strokeWidth={fontSize / 3}
                    />
                  ) : (
                    <path
                      d={
                        piece.corner
                          ? `M0 0H${piece.width}V${SEAT}H${SEAT}V${piece.depth}H0Z`
                          : `M0 0H${piece.width}V${piece.depth}H0Z`
                      }
                      fill={fill}
                      strokeWidth={fontSize / 3}
                    />
                  )}
                  <text
                    x={piece.width / 2}
                    y={(piece.corner ? SEAT : piece.depth) / 2}
                    fill="var(--primary-foreground)"
                    fontSize={Math.min(fontSize, piece.width / 6)}
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {piece.round ? `Ø ${piece.width}` : `${piece.width} × ${piece.depth}`}
                  </text>
                  {piece.label && piece.depth >= 60 && (
                    <text
                      x={piece.width / 2}
                      y={(piece.corner ? SEAT : piece.depth) / 2 + fontSize * 1.1}
                      fill="var(--primary-foreground)"
                      fontSize={Math.min(fontSize * 0.8, (piece.width * 1.6) / piece.label.length)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      pointerEvents="none"
                    >
                      {piece.label}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>
      </div>
    </section>
  );
}
