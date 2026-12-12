ALTER TABLE "orders" DROP CONSTRAINT "orders_totals_nonnegative";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "discount_cents";--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_totals_nonnegative" CHECK ("orders"."subtotal_cents" >= 0 AND "orders"."shipping_cents" >= 0 AND "orders"."total_cents" >= 0 AND "orders"."refunded_cents" >= 0);