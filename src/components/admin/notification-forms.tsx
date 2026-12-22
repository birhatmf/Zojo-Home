"use client";

import { useActionState } from "react";

import {
  saveAutoMailsAction,
  telegramAction,
  type NotificationState,
} from "@/app/admin/(panel)/settings/notifications/actions";
import { AUTO_MAILS, type AutoMailKey } from "@/lib/notification-settings";

const primary =
  "h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85 disabled:opacity-50";
const secondary =
  "h-10 rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50";

function Result({ state }: { state: NotificationState }) {
  if (state.error) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        {state.error}
      </p>
    );
  }
  return state.saved ? (
    <p role="status" className="mt-4 text-sm text-primary">
      {state.saved}
    </p>
  ) : null;
}

export function AutoMailForm({ values }: { values: Record<AutoMailKey, boolean> }) {
  const [state, action, pending] = useActionState(saveAutoMailsAction, {});
  return (
    <form action={action}>
      <div className="divide-y divide-border">
        {(Object.keys(AUTO_MAILS) as AutoMailKey[]).map((key) => (
          <label key={key} className="flex cursor-pointer items-start gap-3 py-4">
            <input
              type="checkbox"
              name={key}
              defaultChecked={values[key]}
              className="mt-0.5 size-5 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-sm font-medium">{AUTO_MAILS[key].label}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {AUTO_MAILS[key].description}
              </span>
            </span>
          </label>
        ))}
      </div>
      <button type="submit" disabled={pending} className={`mt-2 ${primary}`}>
        {pending ? "Kaydediliyor..." : "Kaydet"}
      </button>
      <Result state={state} />
    </form>
  );
}

export function TelegramForm({ commandsOn }: { commandsOn: boolean }) {
  const [state, action, pending] = useActionState(telegramAction, {});
  return (
    <form action={action}>
      <div className="flex flex-wrap gap-2">
        <button
          name="intent"
          value={commandsOn ? "disable" : "enable"}
          disabled={pending}
          className={commandsOn ? secondary : primary}
        >
          {commandsOn ? "Bot komutlarını kapat" : "Bot komutlarını aç"}
        </button>
        <button name="intent" value="test" disabled={pending} className={secondary}>
          Test mesajı gönder
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}
