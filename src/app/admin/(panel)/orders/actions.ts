"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";

import type { OrderStatus } from "@/generated/prisma/enums";
import { requireRole, type AdminSession } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import {
  notifyOrderStatusChanged,
  resendOrderEmail,
} from "@/lib/email/order-notifications";
import type { OrderEmailType } from "@/lib/email/order-templates";
import { changeOrderStatus } from "@/lib/orders/change-status";
import { prisma } from "@/lib/prisma";
import { CARRIERS, carrierLabel } from "@/lib/shipping";
import {
  orderStatusUpdateSchema,
  trPhoneSchema,
} from "@/validations/order";

const updateOrderSchema = z.object({
  orderId: z.string().uuid(),
  status: orderStatusUpdateSchema.shape.status,
  adminNote: z.string().trim().max(2000).optional().or(z.literal("")),
});

const contactUpdateSchema = z.object({
  orderId: z.string().uuid(),
  customerFirstName: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır").max(100),
  customerLastName: z.string().trim().min(2, "Soyad en az 2 karakter olmalıdır").max(100),
  phone: trPhoneSchema,
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta giriniz")
    .optional()
    .or(z.literal("")),
  city: z.string().trim().min(2, "İl giriniz").max(100),
  district: z.string().trim().min(2, "İlçe giriniz").max(100),
  address: z.string().trim().min(10, "Adres en az 10 karakter olmalıdır").max(1000),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "Posta kodu 5 haneli olmalıdır")
    .optional()
    .or(z.literal("")),
});

export async function updateOrderContactAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = contactUpdateSchema.safeParse({
    orderId: formData.get("orderId"),
    customerFirstName: formData.get("customerFirstName"),
    customerLastName: formData.get("customerLastName"),
    phone: formData.get("phone"),
    email: formData.get("email") ?? "",
    city: formData.get("city"),
    district: formData.get("district"),
    address: formData.get("address"),
    postalCode: formData.get("postalCode") ?? "",
  });
  if (!parsed.success) return;

  const { orderId, postalCode, email, phone, ...rest } = parsed.data;

  // Hem phone hem phoneNormalized aynı normalize değerle güncellenir —
  // aksi halde iki alan birbirinden kopar (tutarsızlık).
  await prisma.order.update({
    where: { id: orderId },
    data: {
      ...rest,
      phone,
      phoneNormalized: phone,
      email: email || null,
      postalCode: postalCode || null,
      lastEditedById: admin.id,
      lastEditedAt: new Date(),
    },
  });

  revalidatePath(`/admin/orders/${orderId}`);
}

const createNoteSchema = z.object({
  orderId: z.string().uuid(),
  content: z.string().trim().min(1, "Not boş olamaz").max(1000),
});

const noteIdSchema = z.object({
  noteId: z.string().uuid(),
});

export async function updateOrderAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = updateOrderSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    adminNote: formData.get("adminNote") ?? "",
  });
  if (!parsed.success) return;

  const { orderId, status, adminNote } = parsed.data;
  await applyStatus(admin, orderId, status, adminNote);
}

/** Durumu değiştirir, müşteriye haber verir ve ekranları tazeler. */
async function applyStatus(
  admin: AdminSession,
  orderId: string,
  status: OrderStatus,
  cancelReason?: string,
): Promise<void> {
  const result = await changeOrderStatus(orderId, status, { admin }, { cancelReason });
  if (!result.ok || !result.changed) return;
  after(() => notifyOrderStatusChanged(orderId, status));
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

// Liste satırından hızlı durum değişimi — adminNote'a dokunmaz.
export async function quickStatusUpdateAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      status: orderStatusUpdateSchema.shape.status,
    })
    .safeParse({
      orderId: formData.get("orderId"),
      status: formData.get("status"),
    });
  if (!parsed.success) return;

  const { orderId, status } = parsed.data;
  // Listedeki hızlı değişimde iptal neden detay sayfasından istenir.
  if (status === "CANCELLED") return;
  await applyStatus(admin, orderId, status);
}

// İptal: nedeni adminNote'a "İptal nedeni: ..." olarak yazar.
export async function cancelOrderAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      reason: z.string().trim().min(3, "İptal nedeni giriniz").max(1000),
    })
    .safeParse({
      orderId: formData.get("orderId"),
      reason: formData.get("reason"),
    });
  if (!parsed.success) return;

  await applyStatus(admin, parsed.data.orderId, "CANCELLED", parsed.data.reason);
}

/** Kargo firması ve takip numarası; "Gönderildi" mailinde müşteriye gider. */
export async function saveShippingAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      carrier: z.string().refine((value) => value === "" || Object.hasOwn(CARRIERS, value)),
      trackingNumber: z.string().trim().max(60),
    })
    .safeParse({
      orderId: formData.get("orderId"),
      carrier: formData.get("carrier") ?? "",
      trackingNumber: formData.get("trackingNumber") ?? "",
    });
  if (!parsed.success) return;

  const { orderId, carrier, trackingNumber } = parsed.data;
  const order = await prisma.order.update({
    where: { id: orderId },
    data: {
      shippingCarrier: carrier || null,
      trackingNumber: trackingNumber || null,
      lastEditedById: admin.id,
      lastEditedAt: new Date(),
    },
  });
  await recordAudit({
    actor: admin,
    action: "UPDATE",
    entityType: "Order",
    entityId: orderId,
    summary: `${order.orderNumber} kargo bilgisi: ${[carrierLabel(order), order.trackingNumber].filter(Boolean).join(" · ") || "temizlendi"}`,
  });
  revalidatePath(`/admin/orders/${orderId}`);
}

// Yalnızca admin notunu kaydeder (durumdan bağımsız).
export async function updateOrderAdminNoteAction(formData: FormData): Promise<void> {
  const admin = await requireRole("EDITOR");
  if (!admin) return;

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      adminNote: z.string().trim().max(2000),
    })
    .safeParse({
      orderId: formData.get("orderId"),
      adminNote: formData.get("adminNote") ?? "",
    });
  if (!parsed.success) return;

  await prisma.order.update({
    where: { id: parsed.data.orderId },
    data: {
      adminNote: parsed.data.adminNote || null,
      lastEditedById: admin.id,
      lastEditedAt: new Date(),
    },
  });
  await recordAudit({
    actor: admin,
    action: "UPDATE",
    entityType: "Order",
    entityId: parsed.data.orderId,
    summary: "Admin notu güncellendi",
  });
  revalidatePath(`/admin/orders/${parsed.data.orderId}`);
  revalidatePath("/admin/orders");
}

const EMAIL_TYPES = [
  "ORDER_RECEIVED",
  "PAYMENT_PENDING",
  "PAID",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
  "PAYMENT_REMINDER",
  "REVIEW_REQUEST",
] as const satisfies readonly OrderEmailType[];

export type ResendOrderEmailState = {
  error?: string;
  sent?: string;
};

export async function resendOrderEmailAction(
  _prevState: ResendOrderEmailState,
  formData: FormData,
): Promise<ResendOrderEmailState> {
  const admin = await requireRole("EDITOR");
  if (!admin) return { error: "Yetkiniz yok." };

  const parsed = z
    .object({
      orderId: z.string().uuid(),
      type: z.enum(EMAIL_TYPES),
      customNote: z.string().trim().max(1000).optional().or(z.literal("")),
    })
    .safeParse({
      orderId: formData.get("orderId"),
      type: formData.get("type"),
      customNote: formData.get("customNote") ?? "",
    });
  if (!parsed.success) return { error: "Geçersiz istek." };

  const { orderId, type, customNote } = parsed.data;

  const result = await resendOrderEmail(orderId, type, customNote || null);
  if (!result.ok) return { error: result.error };

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { orderNumber: true, email: true },
  });

  await recordAudit({
    actor: admin,
    action: "UPDATE",
    entityType: "Order",
    entityId: orderId,
    summary: `${order?.orderNumber ?? orderId} için ${type} e-postası manuel gönderildi`,
    metadata: { type, to: order?.email ?? null, hasCustomNote: Boolean(customNote) },
  });

  revalidatePath(`/admin/orders/${orderId}`);

  return { sent: `${order?.email ?? "Müşteri"} adresine e-posta gönderildi.` };
}

export async function addOrderNoteAction(formData: FormData): Promise<void> {
  const actor = await requireRole("EDITOR");
  if (!actor) return;

  const parsed = createNoteSchema.safeParse({
    orderId: formData.get("orderId"),
    content: formData.get("content"),
  });
  if (!parsed.success) return;

  const last = await prisma.orderNote.findFirst({
    where: { orderId: parsed.data.orderId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  await prisma.orderNote.create({
    data: {
      orderId: parsed.data.orderId,
      content: parsed.data.content,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });

  revalidatePath(`/admin/orders/${parsed.data.orderId}`);
}

export async function toggleOrderNoteAction(formData: FormData): Promise<void> {
  const actor = await requireRole("EDITOR");
  if (!actor) return;

  const parsed = noteIdSchema.safeParse({ noteId: formData.get("noteId") });
  if (!parsed.success) return;

  const note = await prisma.orderNote.findUnique({
    where: { id: parsed.data.noteId },
    select: { id: true, done: true, orderId: true },
  });
  if (!note) return;

  await prisma.orderNote.update({
    where: { id: note.id },
    data: { done: !note.done },
  });

  revalidatePath(`/admin/orders/${note.orderId}`);
}

export async function updateOrderNoteAction(formData: FormData): Promise<void> {
  const actor = await requireRole("EDITOR");
  if (!actor) return;

  const parsed = z
    .object({
      noteId: z.string().uuid(),
      content: z.string().trim().min(1).max(1000),
    })
    .safeParse({
      noteId: formData.get("noteId"),
      content: formData.get("content"),
    });
  if (!parsed.success) return;

  const note = await prisma.orderNote.findUnique({
    where: { id: parsed.data.noteId },
    select: { orderId: true },
  });
  if (!note) return;

  await prisma.orderNote.update({
    where: { id: parsed.data.noteId },
    data: { content: parsed.data.content },
  });

  revalidatePath(`/admin/orders/${note.orderId}`);
}

export async function deleteOrderNoteAction(formData: FormData): Promise<void> {
  const actor = await requireRole("EDITOR");
  if (!actor) return;

  const parsed = noteIdSchema.safeParse({ noteId: formData.get("noteId") });
  if (!parsed.success) return;

  const note = await prisma.orderNote.findUnique({
    where: { id: parsed.data.noteId },
    select: { orderId: true },
  });
  if (!note) return;

  await prisma.orderNote.delete({ where: { id: parsed.data.noteId } });

  revalidatePath(`/admin/orders/${note.orderId}`);
}

// Sipariş silme: yalnızca ADMIN, geri döndürülemez. Sipariş kalemleri ve
// notları cascade ile silinir; işlem audit log'a yazılır.
export async function deleteOrderAction(formData: FormData): Promise<void> {
  const admin = await requireRole("ADMIN");
  if (!admin) return;

  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) return;

  const order = await prisma.order.findUnique({
    where: { id: parsed.data },
    select: { orderNumber: true },
  });
  if (!order) return;

  await prisma.order.delete({ where: { id: parsed.data } });
  await recordAudit({
    actor: admin,
    action: "DELETE",
    entityType: "Order",
    entityId: parsed.data,
    summary: `${order.orderNumber} numaralı sipariş silindi`,
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/production");
  redirect("/admin/orders");
}
