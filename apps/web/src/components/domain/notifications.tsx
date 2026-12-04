"use client";

import { ChevronRight, CircleAlert, CircleCheck, Smartphone, Zap, CalendarClock, Bell } from "lucide-react";
import Link from "next/link";
import { notificationPreview, type PreviewVariant, DELIVERY_LABEL, NOTIFICATION_TYPE_LABEL } from "@/domain/notifications";
import { DEVICE_STATUS } from "@/domain/health";
import type { Device, NotificationHistoryItem } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { StatusBadge } from "../primitives/status-badge";
import { RelativeTime } from "./relative-time";

/** Prévia ilustrativa com o payload real (o sistema controla truncamento e aparência). */
export function NotificationPreview({ variant, lockscreenDetails }: { variant: PreviewVariant; lockscreenDetails: boolean }) {
  const p = notificationPreview(variant, lockscreenDetails);
  return (
    <figure aria-label="Prévia da notificação" className="flex gap-3 rounded-xl border border-border bg-surface-raised p-3 shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg" />
      <figcaption className="flex min-w-0 flex-col">
        <span className="text-caption text-text-secondary">Achados · agora</span>
        <span className="text-body-strong break-words">{p.title}</span>
        <span className="text-body break-words">{p.body}</span>
      </figcaption>
    </figure>
  );
}

const TYPE_ICON = { individual: Bell, urgent: Zap, digest: CalendarClock } as const;

/** Linha do histórico (screens §12B): não lida = ponto + semibold + "Não lida" acessível. */
export function NotificationHistoryRow({ item, onOpen }: { item: NotificationHistoryItem; onOpen: () => void }) {
  const Icon = TYPE_ICON[item.type];
  return (
    <li>
      <Link
        href={item.destination as never}
        onClick={onOpen}
        className="press flex min-h-16 items-start gap-3 px-4 py-3 hover:bg-surface-muted"
      >
        <span className="flex w-12 shrink-0 flex-col items-start gap-1 pt-0.5">
          <time dateTime={item.sentAt.toISOString()} className="tabular text-caption text-text-secondary">
            {formatTime(item.sentAt).replace(":", "h")}
          </time>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-caption text-text-secondary">
            <Icon aria-hidden size={14} />
            {NOTIFICATION_TYPE_LABEL[item.type]}
            {item.deliveryStatus === "failed" || item.deliveryStatus === "queued" ? <> · {DELIVERY_LABEL[item.deliveryStatus]}</> : null}
          </span>
          <span className={cn("text-body break-words", !item.read && "font-semibold")}>{item.title}</span>
          <span className="text-caption text-text-secondary break-words">{item.preview}</span>
        </span>
        {!item.read && (
          <span className="mt-2 flex shrink-0 items-center">
            <span aria-hidden className="size-2.5 rounded-full bg-primary" />
            <span className="sr-only">Não lida</span>
          </span>
        )}
        <ChevronRight aria-hidden size={16} className="mt-1 shrink-0 text-text-secondary" />
      </Link>
    </li>
  );
}

/** Aparelho (screens §13): inscrição válida no backend ≠ aparelho online. */
export function DeviceRow({ device, actions }: { device: Device; actions?: React.ReactNode }) {
  const st = DEVICE_STATUS[device.subscriptionStatus];
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-start gap-3">
        <Smartphone aria-hidden size={24} strokeWidth={1.75} className="mt-0.5 shrink-0 text-text-secondary" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-body-strong break-words">
            {device.name}
            {device.isCurrent && <span className="font-normal text-text-secondary"> · Este aparelho</span>}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={st.label} variant={st.tone} icon={st.tone === "success" ? CircleCheck : st.tone === "neutral" ? undefined : CircleAlert} />
            <span className="text-caption text-text-secondary">
              Última atividade: {device.lastSeenAt ? <RelativeTime date={device.lastSeenAt} className="lowercase" /> : "não informada"}
            </span>
          </div>
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2 pl-9">{actions}</div>}
    </li>
  );
}
