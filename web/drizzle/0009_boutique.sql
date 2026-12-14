CREATE TABLE "product_costs" (
	"product_id" integer PRIMARY KEY NOT NULL,
	"unit_cost" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_estimate" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "shipping_methods" ADD COLUMN "min_days" integer;--> statement-breakpoint
ALTER TABLE "shipping_methods" ADD COLUMN "max_days" integer;--> statement-breakpoint
ALTER TABLE "product_costs" ADD CONSTRAINT "product_costs_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
UPDATE shipping_methods SET min_days=1, max_days=2 WHERE name='تیپاکس' AND description='۱ تا ۲ روز کاری';
--> statement-breakpoint
UPDATE shipping_methods SET min_days=2, max_days=4 WHERE name='پست پیشتاز' AND description='۲ تا ۴ روز کاری';
