import { SmartImage } from "@/components/storefront/smart-image";
import { getStorefrontTexts, type StorefrontTextKey } from "@/lib/storefront-text";

// "Nasıl üretiyoruz" süreç adımları. Metinler admin panelinden yönetilir.
const STEPS: { title: StorefrontTextKey; description: StorefrontTextKey }[] = [
  { title: "homepage.process1Title", description: "homepage.process1Desc" },
  { title: "homepage.process2Title", description: "homepage.process2Desc" },
  { title: "homepage.process3Title", description: "homepage.process3Desc" },
  { title: "homepage.process4Title", description: "homepage.process4Desc" },
];

/** Atölye: marka hikâyesi ile üretim adımları tek bölümde anlatılır. */
export async function ProcessSection({
  story,
}: {
  story: { title: string | null; description: string | null; image: string | null };
}) {
  const texts = await getStorefrontTexts();

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="wrap grid gap-x-16 gap-y-12 py-16 lg:grid-cols-2 lg:py-28">
        <div>
          <h2 className="font-heading text-4xl leading-none font-medium sm:text-6xl">
            {story.title || texts["homepage.processHeading"]}
          </h2>
          {story.description && (
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-primary-foreground/80">
              {story.description}
            </p>
          )}
          {story.image && (
            <div className="relative mt-10 aspect-[4/3] overflow-hidden rounded-3xl">
              <SmartImage
                src={story.image}
                alt={story.title || ""}
                sizes="(min-width: 1024px) 50vw, 100vw"
              />
            </div>
          )}
        </div>

        <div>
          {story.title && (
            <h3 className="mb-6 text-lg text-primary-foreground/80">
              {texts["homepage.processHeading"]}
            </h3>
          )}
          <ol className="border-t border-primary-foreground/30">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-4 border-b border-primary-foreground/30 py-6"
              >
                <span aria-hidden="true" className="font-heading text-3xl font-medium text-petal">
                  {index + 1}
                </span>
                <div>
                  <h4 className="font-heading text-2xl font-semibold">{texts[step.title]}</h4>
                  <p className="mt-1 leading-relaxed text-primary-foreground/80">
                    {texts[step.description]}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
