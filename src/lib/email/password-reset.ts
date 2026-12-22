import "server-only";

import { getSiteSettings } from "@/lib/settings";

import { sendMail } from "./mailer";
import { escapeHtml, renderButton, renderLayout, renderParagraph } from "./render";

export async function sendPasswordResetEmail(input: {
  to: string;
  firstName: string;
  url: string;
}): Promise<void> {
  const settings = await getSiteSettings();
  const siteName = settings.siteName || "Pink Home";
  const ignore =
    "Bu isteği siz yapmadıysanız bir şey yapmanıza gerek yok; şifreniz değişmez.";

  await sendMail({
    to: input.to,
    subject: `Şifre sıfırlama · ${siteName}`,
    html: renderLayout({
      siteName,
      title: "Yeni şifrenizi belirleyin",
      note: "Bu e-posta hesabınız için şifre sıfırlama istendiği için gönderildi.",
      bodyHtml: [
        renderParagraph(`Merhaba ${escapeHtml(input.firstName)},`),
        renderParagraph(
          "Hesabınız için yeni şifre belirlemek üzere aşağıdaki düğmeye basın. Bağlantı 1 saat geçerlidir ve bir kez kullanılabilir.",
        ),
        renderButton(input.url, "Yeni şifre belirle"),
        `<div style="margin-top:20px;">${renderParagraph(ignore)}</div>`,
      ].join("\n"),
      footer: { address: settings.address, phone: settings.phone, email: settings.email },
    }),
    text: `Merhaba ${input.firstName},\n\nYeni şifre belirlemek için bağlantıyı açın (1 saat geçerli, bir kez kullanılabilir):\n${input.url}\n\n${ignore}\n\n${siteName}`,
  });
}
