-- Rule 15 (CLA-04): an automatic credit from the overdraft line is neither
-- income nor expense; it stays visible with a mark and counts in no total.
-- Additive, safe to apply before the deploy. Existing rows start as false and
-- are marked by prisma/backfill-sobregiro.ts after the deploy.

-- AlterTable
ALTER TABLE "Transaccion" ADD COLUMN "sobregiro" BOOLEAN NOT NULL DEFAULT false;
