import "server-only";

import { formatPrice } from "@/lib/format";
import type { ContractData } from "@/lib/legal-fill";
import { formatDate } from "@/lib/order-status";
import { displayName } from "@/lib/product";
import { getConfiguredSiteOrigin } from "@/lib/site-url";

type Money = string | number | { toString(): string };

type ContractOrder = {
  orderNumber: string;
  createdAt: Date;
  customerFirstName: string;
  customerLastName: string;
  address: string;
  district: string;
  city: string;
  postalCode?: string | null;
  phone: string;
  email?: string | null;
  subtotal: Money;
  total: Money;
};

type ContractItem = {
  name: string;
  quantity: number;
  unitPrice: Money;
  material?: string | null;
  dimensions?: string | null;
  productionTime?: string | null;
};

export const PAYMENT_LABELS = { CARD: "Kredi kartı (3D Secure)", TRANSFER: "Havale / EFT" } as const;

export function orderAddress(order: ContractOrder): string {
  return [order.address, order.postalCode, `${order.district} / ${order.city}`]
    .filter(Boolean)
    .join(", ");
}

export function toContractData(
  order: ContractOrder,
  items: ContractItem[],
  paymentMethod: string,
): ContractData {
  return {
    orderNumber: order.orderNumber,
    date: formatDate(order.createdAt),
    buyerName: `${order.customerFirstName} ${order.customerLastName}`,
    address: orderAddress(order),
    phone: order.phone,
    email: order.email ?? "",
    items: items.map((item) => ({
      name: displayName(item.name),
      quantity: item.quantity,
      unitPrice: formatPrice(item.unitPrice),
      details: [item.material, item.dimensions].filter(Boolean).join(", "),
      productionTime: item.productionTime ?? "",
    })),
    subtotal: formatPrice(order.subtotal),
    total: formatPrice(order.total),
    paymentMethod,
    kvkkUrl: `${getConfiguredSiteOrigin() ?? "https://www.pinkhometr.com.tr"}/kvkk`,
  };
}
