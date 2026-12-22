import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { SalesChart, type WeekPoint } from "@/components/admin/sales-chart";
import { requireAdmin } from "@/lib/auth";
import { dayStart, monthStart, turkeyHour, weekStart } from "@/lib/business-days";
import { formatPrice } from "@/lib/format";
import { PRODUCTION_STAGE_LABELS, PRODUCTION_STAGES } from "@/lib/order-production";
import { ORDER_STATUS_BADGE_CLASSES, ORDER_STATUS_LABELS } from "@/lib/order-status";
import { CONFIRMED_STATUSES, getSalesSummary, getWorkQueue } from "@/lib/orders/stats";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/product";

export const metadata: Metadata = { title: "Ana ekran" };

const WEEKS = 12;
const DAY_MS = 86_400_000;

const shortDate = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Istanbul",
});
const longDate = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Istanbul",
});

function greeting(hour: number): string {
  if (hour < 6) return "İyi geceler";
  if (hour < 12) return "Günaydın";
  return hour < 18 ? "İyi günler" : "İyi akşamlar";
}

function age(date: Date, now: Date): string {
  const days = Math.round((dayStart(now).getTime() - dayStart(date).getTime()) / DAY_MS);
  return days === 0 ? "bugün" : days === 1 ? "dün" : `${days} gündür`;
}

async function getWeeks(now: Date): Promise<WeekPoint[]> {
  const thisWeek = weekStart(now);
  const first = dayStart(thisWeek, -7 * (WEEKS - 1));
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: first }, status: { in: CONFIRMED_STATUSES } },
    select: { createdAt: true, total: true },
  });
  return Array.from({ length: WEEKS }, (_, index) => {
    const from = dayStart(first, index * 7);
    const to = dayStart(from, 7);
    const inWeek = orders.filter((order) => order.createdAt >= from && order.createdAt < to);
    return {
      label: shortDate.format(from),
      range: `${shortDate.format(from)} – ${shortDate.format(dayStart(to, -1))}`,
      total: inWeek.reduce((sum, order) => sum + Number(order.total), 0),
      count: inWeek.length,
    };
  });
}

/** Son 90 günde kesinleşen siparişlerde en çok kazandıran ürünler. */
async function getTopProducts(now: Date) {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: {
      productId: { not: null },
      order: { status: { in: CONFIRMED_STATUSES }, createdAt: { gte: dayStart(now, -90) } },
    },
    _sum: { totalPrice: true, quantity: true },
    orderBy: { _sum: { totalPrice: "desc" } },
    take: 5,
  });
  const products = await prisma.product.findMany({
    where: { id: { in: rows.map((row) => row.productId!) } },
    select: {
      id: true,
      name: true,
      images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } },
    },
  });
  return rows.flatMap((row) => {
    const product = products.find((item) => item.id === row.productId);
    return product
      ? [{ ...product, quantity: row._sum.quantity ?? 0, total: Number(row._sum.totalPrice ?? 0) }]
      : [];
  });
}

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const now = new Date();
  const thisMonth = monthStart(now);
  const lastMonth = monthStart(now, -1);
  // Yarım ay, geçen ayın aynı gününe kadarki kısmıyla karşılaştırılır.
  const lastMonthSameDay = new Date(
    Math.min(lastMonth.getTime() + (now.getTime() - thisMonth.getTime()), thisMonth.getTime()),
  );

  const [queue, month, previous, weeks, stageRows, recent, topProducts, incomplete, incompleteCount, unstaged] =
    await Promise.all([
      getWorkQueue(now),
      getSalesSummary(thisMonth, now),
      getSalesSummary(lastMonth, lastMonthSameDay),
      getWeeks(now),
      prisma.order.groupBy({
        by: ["productionStage"],
        _count: true,
        where: { productionStage: { not: null }, status: { notIn: ["CANCELLED", "COMPLETED"] } },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 9,
        select: {
          id: true,
          orderNumber: true,
          customerFirstName: true,
          customerLastName: true,
          total: true,
          status: true,
          createdAt: true,
        },
      }),
      getTopProducts(now),
      prisma.product.findMany({
        where: incompleteProduct,
        orderBy: { updatedAt: "desc" },
        take: 4,
        select: { id: true, name: true, dimensions: true, description: true, _count: { select: { images: true } } },
      }),
      prisma.product.count({ where: incompleteProduct }),
      prisma.order.count({ where: { status: "IN_PRODUCTION", productionStage: null } }),
    ]);

  const tasks = [
    {
      title: "Üretimi geciken",
      hint: "Tahmini hazır olma tarihi geçti",
      orders: queue.late,
      href: "/admin/orders/production",
      urgent: true,
      since: (order: { due?: Date; createdAt: Date }) => order.due ?? order.createdAt,
      suffix: "gecikiyor",
    },
    { title: "Onay bekleyen", hint: "Müşteri dönüşünüzü bekliyor", orders: queue.toApprove, href: "/admin/orders?status=PENDING" },
    { title: "Havalesi beklenen", hint: "Hesap bilgisi gönderildi", orders: queue.awaitingTransfer, href: "/admin/orders?status=PAYMENT_PENDING" },
    { title: "Üretime alınacak", hint: "Ödemesi alındı", orders: queue.toStart, href: "/admin/orders?status=PAID" },
    { title: "Gönderilecek", hint: "Üretimi bitti", orders: queue.ready, href: "/admin/orders?status=READY" },
  ].filter((task) => task.orders.length > 0);

  const difference =
    previous.confirmed.total > 0
      ? Math.round(((month.confirmed.total - previous.confirmed.total) / previous.confirmed.total) * 100)
      : null;
  const stageCount = new Map(stageRows.map((row) => [row.productionStage, row._count]));
  const inLine = stageRows
    .filter((row) => row.productionStage !== "SHIPPED")
    .reduce((sum, row) => sum + row._count, 0);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{longDate.format(now)}</p>
          <h1 className="mt-1 font-heading text-4xl leading-none font-medium sm:text-5xl">
            {greeting(turkeyHour(now))}, {admin.name}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-foreground"
          >
            Siteyi aç
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-primary"
          >
            Ürün ekle
          </Link>
        </div>
      </header>

      <div className="mt-8 grid gap-5 xl:grid-cols-[5fr_7fr]">
        {/* İş listesi: panelin asıl sorusu "şimdi ne yapmalıyım?" */}
        <section className="min-w-0 rounded-3xl bg-blush p-6 sm:p-7">
          <h2 className="font-heading text-2xl font-semibold">Sizi bekleyenler</h2>
          {tasks.length === 0 ? (
            <p className="mt-4 leading-relaxed">
              Bekleyen iş yok. Yeni sipariş gelince burada görünür.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-foreground/15">
              {tasks.map((task) => {
                const since = task.since ?? ((order: { createdAt: Date }) => order.createdAt);
                return (
                  <li key={task.title}>
                    <Link href={task.href} className="group flex items-center gap-4 py-3.5">
                      <span
                        className={`w-12 shrink-0 font-heading text-4xl leading-none font-semibold tabular-nums ${
                          task.urgent ? "text-accent" : ""
                        }`}
                      >
                        {task.orders.length}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold underline-offset-4 group-hover:underline">
                          {task.title}
                        </span>
                        <span className="block text-sm text-foreground/75">
                          {task.hint} · en eskisi {age(since(task.orders[0]), now)}
                          {task.suffix ? ` ${task.suffix}` : ""}
                        </span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="min-w-0 rounded-3xl border border-border bg-card p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
            <div>
              <h2 className="text-sm text-muted-foreground">Bu ay kesinleşen satış</h2>
              <p className="mt-1 font-heading text-4xl leading-none font-semibold sm:text-5xl">
                {formatPrice(month.confirmed.total)}
              </p>
            </div>
            <dl className="flex gap-8 text-sm">
              <div>
                <dt className="text-muted-foreground">Sipariş</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{month.confirmed.count}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Ödemesi alınan</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{formatPrice(month.paid.total)}</dd>
              </div>
            </dl>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {difference === null
              ? "Geçen ayın aynı döneminde kesinleşen satış yok."
              : `Geçen ayın aynı dönemine göre %${Math.abs(difference)} ${difference >= 0 ? "fazla" : "az"} (${formatPrice(previous.confirmed.total)}).`}
          </p>
          <h3 className="mt-7 mb-5 text-sm font-medium">Haftalık satış, son {WEEKS} hafta</h3>
          <SalesChart weeks={weeks} />
        </section>
      </div>

      {/* Atölye: aşamalar soldan sağa gerçek üretim sırası */}
      <section className="mt-5 min-w-0 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-heading text-2xl font-semibold">Atölye</h2>
          <Link href="/admin/orders/production" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline">
            {inLine > 0 ? `Üretim hattında ${inLine} sipariş` : "Üretim takibini aç"}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <ol className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
          {PRODUCTION_STAGES.map((stage) => {
            const count = stageCount.get(stage) ?? 0;
            return (
              <li key={stage} className="min-w-32 flex-1">
                <Link
                  href={`/admin/orders/production?stage=${stage}`}
                  className={`block h-full rounded-2xl px-4 py-3.5 transition-colors ${
                    count > 0
                      ? "bg-petal text-primary hover:bg-primary-foreground"
                      : "bg-primary-foreground/10 text-primary-foreground/80 hover:bg-primary-foreground/20"
                  }`}
                >
                  <span className="block font-heading text-3xl leading-none font-semibold tabular-nums">{count}</span>
                  <span className="mt-2 block text-sm">{PRODUCTION_STAGE_LABELS[stage]}</span>
                </Link>
              </li>
            );
          })}
        </ol>
        {unstaged > 0 && (
          <p className="mt-4 text-sm text-primary-foreground/80">
            {unstaged} sipariş üretimde ama aşaması seçilmemiş.{" "}
            <Link href="/admin/orders?status=IN_PRODUCTION" className="font-medium text-petal underline underline-offset-4">
              Göster
            </Link>
          </p>
        )}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[7fr_5fr]">
        <section className="min-w-0 rounded-3xl border border-border bg-card p-6 sm:p-7">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-2xl font-semibold">Son siparişler</h2>
            <Link href="/admin/orders" className="inline-flex min-h-10 items-center text-sm font-medium underline-offset-4 hover:underline">
              Tümü
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-muted-foreground">Henüz sipariş yok.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {recent.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_10rem_7rem]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                        {order.customerFirstName} {order.customerLastName}
                      </span>
                      <span className="block text-sm text-muted-foreground tabular-nums">
                        {order.orderNumber} · {shortDate.format(order.createdAt)}
                      </span>
                    </span>
                    <span className="justify-self-end sm:order-none sm:justify-self-start">
                      <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </span>
                    <span className="font-semibold text-right tabular-nums max-sm:col-start-2">
                      {formatPrice(order.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid min-w-0 content-start gap-5">
          <section className="min-w-0 rounded-3xl border border-border bg-card p-6 sm:p-7">
            <h2 className="font-heading text-2xl font-semibold">Çok kazandıranlar</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Son 90 gün</p>
            {topProducts.length === 0 ? (
              <p className="mt-4 text-muted-foreground">Bu dönemde kesinleşen satış yok.</p>
            ) : (
              <ol className="mt-3 space-y-1">
                {topProducts.map((product) => (
                  <li key={product.id}>
                    <Link href={`/admin/products/${product.id}`} className="group flex items-center gap-3 py-1.5">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                        {product.images[0] && (
                          <Image src={product.images[0].url} alt="" fill sizes="3rem" className="object-cover" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                          {displayName(product.name)}
                        </span>
                        <span className="block text-sm text-muted-foreground">{product.quantity} adet</span>
                      </span>
                      <span className="font-semibold tabular-nums">{formatPrice(product.total)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {incompleteCount > 0 && (
            <section className="min-w-0 rounded-3xl border border-border bg-card p-6 sm:p-7">
              <h2 className="font-heading text-2xl font-semibold">Eksik bilgili ürünler</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Yayındaki {incompleteCount} üründe eksik var. Ölçüsü olmayanda oda planı görünmez.
              </p>
              <ul className="mt-3 divide-y divide-border">
                {incomplete.map((product) => (
                  <li key={product.id}>
                    <Link href={`/admin/products/${product.id}`} className="group flex items-baseline justify-between gap-4 py-2.5">
                      <span className="truncate font-medium underline-offset-4 group-hover:underline">
                        {displayName(product.name)}
                      </span>
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {[
                          product._count.images === 0 && "fotoğraf",
                          !product.dimensions && "ölçü",
                          !product.description && "açıklama",
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

const incompleteProduct = {
  status: "ACTIVE" as const,
  OR: [
    { images: { none: {} } },
    { dimensions: null },
    { dimensions: "" },
    { description: null },
    { description: "" },
  ],
};
