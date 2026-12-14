ALTER TABLE "orders" ADD COLUMN "checkout_hash" text;--> statement-breakpoint
ALTER TABLE "shipping_methods" ADD COLUMN "cities" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "shipping_methods" ADD COLUMN "cutoff_hour" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_checkout_hash_unique" UNIQUE("checkout_hash");--> statement-breakpoint
UPDATE "shipping_methods" SET "cities" = 'تهران', "cutoff_hour" = 16
WHERE "name" = 'پیک همان‌روز' AND "provinces" = 'تهران' AND "description" = 'سفارش‌های پیش از ساعت ۱۶، همان روز';
