-- Phase 20: Delivery Challan module

CREATE TYPE "DeliveryChallanStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');

CREATE TABLE "delivery_challan_books" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "financial_year_id" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "book_name" TEXT NOT NULL,
    "opening_balance" DECIMAL(15,3) NOT NULL DEFAULT 0.000,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_challan_books_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "delivery_challans" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "financial_year_id" TEXT NOT NULL,
    "delivery_challan_book_id" TEXT NOT NULL,
    "challan_number" TEXT NOT NULL,
    "challan_date" TIMESTAMP(3) NOT NULL,
    "party_id" TEXT,
    "delivery_address" TEXT,
    "party_gstin" TEXT,
    "yarn_quality_id" TEXT,
    "quality_text" TEXT,
    "yarn_grade_id" TEXT,
    "grade_text" TEXT,
    "lot_number" TEXT,
    "broker_id" TEXT,
    "broker_name" TEXT,
    "rate" DECIMAL(15,2),
    "lr_number" TEXT,
    "vehicle_number" TEXT,
    "remark" TEXT,
    "order_number" TEXT,
    "source_production_receive_id" TEXT NOT NULL,
    "total_cartons" INTEGER NOT NULL DEFAULT 0,
    "total_cops" INTEGER NOT NULL DEFAULT 0,
    "total_gross_weight" DECIMAL(15,3) NOT NULL DEFAULT 0.000,
    "total_net_weight" DECIMAL(15,3) NOT NULL DEFAULT 0.000,
    "status" "DeliveryChallanStatus" NOT NULL DEFAULT 'CONFIRMED',
    "cancellation_reason" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_challans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "delivery_challan_items" (
    "id" TEXT NOT NULL,
    "delivery_challan_id" TEXT NOT NULL,
    "source_production_receive_id" TEXT NOT NULL,
    "source_production_receive_item_id" TEXT NOT NULL,
    "row_number" INTEGER NOT NULL,
    "carton_number" TEXT NOT NULL,
    "carton_weight" DECIMAL(10,3) NOT NULL,
    "cops" INTEGER NOT NULL,
    "gross_weight" DECIMAL(10,3) NOT NULL,
    "cops_weight" DECIMAL(10,3) NOT NULL,
    "tare_weight" DECIMAL(10,3) NOT NULL,
    "net_weight" DECIMAL(10,3) NOT NULL,
    "average_weight" DECIMAL(10,3) NOT NULL,
    "twist" TEXT,
    "lot_number" TEXT,
    "grade" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_challan_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "delivery_challan_books_company_id_financial_year_id_is_active_idx" ON "delivery_challan_books"("company_id", "financial_year_id", "is_active");
CREATE UNIQUE INDEX "delivery_challan_books_company_id_id_key" ON "delivery_challan_books"("company_id", "id");
CREATE UNIQUE INDEX "delivery_challan_books_company_id_financial_year_id_id_key" ON "delivery_challan_books"("company_id", "financial_year_id", "id");
CREATE UNIQUE INDEX "delivery_challan_books_company_id_financial_year_id_book_name_key" ON "delivery_challan_books"("company_id", "financial_year_id", "book_name");
CREATE UNIQUE INDEX "delivery_challan_books_company_id_financial_year_id_prefix_key" ON "delivery_challan_books"("company_id", "financial_year_id", "prefix");

CREATE UNIQUE INDEX "delivery_challans_company_id_id_key" ON "delivery_challans"("company_id", "id");
CREATE UNIQUE INDEX "delivery_challans_company_id_financial_year_id_delivery_chal_key" ON "delivery_challans"("company_id", "financial_year_id", "delivery_challan_book_id", "challan_number");
CREATE INDEX "delivery_challans_company_id_financial_year_id_challan_date_idx" ON "delivery_challans"("company_id", "financial_year_id", "challan_date");
CREATE INDEX "delivery_challans_company_id_party_id_idx" ON "delivery_challans"("company_id", "party_id");
CREATE INDEX "delivery_challans_company_id_source_production_receive_id_idx" ON "delivery_challans"("company_id", "source_production_receive_id");

CREATE INDEX "delivery_challan_items_delivery_challan_id_idx" ON "delivery_challan_items"("delivery_challan_id");
CREATE INDEX "delivery_challan_items_source_production_receive_item_id_idx" ON "delivery_challan_items"("source_production_receive_item_id");
CREATE INDEX "delivery_challan_items_source_production_receive_id_idx" ON "delivery_challan_items"("source_production_receive_id");
CREATE UNIQUE INDEX "delivery_challan_items_delivery_challan_id_source_productio_key" ON "delivery_challan_items"("delivery_challan_id", "source_production_receive_item_id");

ALTER TABLE "delivery_challan_books" ADD CONSTRAINT "delivery_challan_books_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "delivery_challan_books" ADD CONSTRAINT "delivery_challan_books_company_id_financial_year_id_fkey" FOREIGN KEY ("company_id", "financial_year_id") REFERENCES "financial_years"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_financial_year_id_fkey" FOREIGN KEY ("company_id", "financial_year_id") REFERENCES "financial_years"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_financial_year_id_delivery_ch_fkey" FOREIGN KEY ("company_id", "financial_year_id", "delivery_challan_book_id") REFERENCES "delivery_challan_books"("company_id", "financial_year_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_party_id_fkey" FOREIGN KEY ("company_id", "party_id") REFERENCES "parties"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_yarn_quality_id_fkey" FOREIGN KEY ("company_id", "yarn_quality_id") REFERENCES "yarn_qualities"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_yarn_grade_id_fkey" FOREIGN KEY ("company_id", "yarn_grade_id") REFERENCES "yarn_grades"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_company_id_broker_id_fkey" FOREIGN KEY ("company_id", "broker_id") REFERENCES "brokers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challans" ADD CONSTRAINT "delivery_challans_source_production_receive_id_fkey" FOREIGN KEY ("source_production_receive_id") REFERENCES "production_receives"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "delivery_challan_items" ADD CONSTRAINT "delivery_challan_items_delivery_challan_id_fkey" FOREIGN KEY ("delivery_challan_id") REFERENCES "delivery_challans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "delivery_challan_items" ADD CONSTRAINT "delivery_challan_items_source_production_receive_id_fkey" FOREIGN KEY ("source_production_receive_id") REFERENCES "production_receives"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_challan_items" ADD CONSTRAINT "delivery_challan_items_source_production_receive_item_id_fkey" FOREIGN KEY ("source_production_receive_item_id") REFERENCES "production_receive_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
