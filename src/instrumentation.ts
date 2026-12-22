const HOUR_MS = 3_600_000;

/** Sunucu açılınca bir kez çalışır: saatlik mail işini kurar. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;

  const { runScheduledMails } = await import("@/lib/jobs/scheduled-mails");
  const run = () =>
    runScheduledMails()
      .then((sent) => {
        if (sent > 0) console.log(`[scheduled-mails] ${sent} e-posta gönderildi`);
      })
      .catch((error) => console.error("[scheduled-mails] çalışmadı", error));

  // İşler süreç kapanışını bekletmesin.
  setTimeout(run, 60_000).unref();
  setInterval(run, HOUR_MS).unref();
}
