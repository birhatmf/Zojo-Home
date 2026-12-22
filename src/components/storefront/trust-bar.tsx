import type { StorefrontTextKey } from "@/lib/storefront-text";

// Hero altındaki güven/avantaj şeridi. Metinler admin panelinden
// (StorefrontText) yönetilir.
const ITEMS: { title: StorefrontTextKey; description: StorefrontTextKey }[] = [
  { title: "homepage.trust1Title", description: "homepage.trust1Desc" },
  { title: "homepage.trust2Title", description: "homepage.trust2Desc" },
  { title: "homepage.trust3Title", description: "homepage.trust3Desc" },
  { title: "homepage.trust4Title", description: "homepage.trust4Desc" },
];

export function TrustBar({ texts }: { texts: Record<StorefrontTextKey, string> }) {
  return (
    <section className="border-b border-border" aria-label="Avantajlar">
      <dl className="wrap grid grid-cols-2 gap-x-6 gap-y-6 py-8 lg:grid-cols-4 lg:gap-x-10">
        {ITEMS.map(({ title, description }) => (
          <div key={title}>
            <dt className="font-heading text-xl font-semibold">{texts[title]}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {texts[description]}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
