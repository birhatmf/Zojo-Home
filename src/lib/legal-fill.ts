/** Sözleşme metnindeki [köşeli parantezli] alanları dolduran sipariş bilgisi. */
export type ContractData = {
  orderNumber: string;
  date: string;
  buyerName: string;
  address: string;
  phone: string;
  email: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: string;
    details: string;
    productionTime: string;
  }[];
  subtotal: string;
  total: string;
  paymentMethod: string;
  kvkkUrl: string;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);

/**
 * CMS'teki sözleşme şablonunu siparişe göre doldurur. `[Tutar]` ve `[Tarih]`
 * birden çok yerde geçtiği için satırın etiketine bakılır. Tanınmayan alanlar
 * olduğu gibi kalır.
 */
export function fillContract(html: string, data: ContractData): string {
  const perItem = (value: (item: ContractData["items"][number]) => string) =>
    data.items.length === 1
      ? value(data.items[0])
      : data.items.map((item) => `${item.name}: ${value(item)}`).join("; ");

  return html.replace(/([^<>[\]]*)\[([^\][<>]+)\]/g, (match, label: string, token: string) => {
    const resolve = (): string | undefined => {
      switch (token.trim()) {
        case "Alıcı adı soyadı":
          return data.buyerName;
        case "Alıcı adresi":
          return data.address;
        case "Alıcı telefon numarası":
          return data.phone;
        case "Alıcı e-posta adresi":
          return data.email;
        case "Ürün adı/modeli":
          return data.items.map((item) => item.name).join("; ");
        case "Adet":
          return perItem((item) => String(item.quantity));
        case "Ürün detayları":
          return perItem((item) => item.details || "Ürün sayfasında belirtildiği gibi");
        case "Tutar":
          if (/birim/i.test(label)) return perItem((item) => item.unitPrice);
          if (/ara toplam/i.test(label)) return data.subtotal;
          if (/kargo|teslimat/i.test(label)) return "Toplama dahil değildir, alıcıya aittir";
          if (/toplam/i.test(label)) return data.total;
          return undefined;
        case "Tarih":
          return data.date;
        case "Tarih/süre":
          return new Set(data.items.map((item) => item.productionTime)).size > 1
            ? perItem((item) => item.productionTime || "sipariş onayında bildirilir")
            : data.items[0]?.productionTime || "Sipariş onayında bildirilir";
        case "Sipariş numarası":
          return data.orderNumber;
        case "KVKK Aydınlatma Metni bağlantısı":
          return data.kvkkUrl;
      }
      if (/^kredi kartı \//i.test(token.trim())) return data.paymentMethod;
      if (/^stokta \//i.test(token.trim())) return "Sipariş üzerine üretilen";
      return undefined;
    };
    const value = resolve();
    return value === undefined || value === "" ? match : label + escapeHtml(value);
  });
}
