-- MOV-04: an ignored movement stays visible with a mark but counts in no total
-- or percentage. Additive, safe to apply before the deploy. Existing rows
-- start as false: no movement was ignored before this column existed.

-- AlterTable
ALTER TABLE "Transaccion" ADD COLUMN "ignorado" BOOLEAN NOT NULL DEFAULT false;
