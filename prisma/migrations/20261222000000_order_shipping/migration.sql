-- Kargo/nakliye bilgisi: müşteriye mailde ve sipariş sayfasında gösterilir.
ALTER TABLE "orders" ADD COLUMN "shippingCarrier" TEXT;
ALTER TABLE "orders" ADD COLUMN "trackingNumber" TEXT;
