-- ADR-016: additive, safe to apply before the deploy. Maps the id of an account
-- absorbed by a merge to the account that survived, so a store event that still
-- names the absorbed id reaches the surviving one.

-- CreateTable
CREATE TABLE "CuentaAbsorbida" (
    "id" TEXT NOT NULL,
    "destinoId" TEXT NOT NULL,
    "fusionadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CuentaAbsorbida_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CuentaAbsorbida_destinoId_idx" ON "CuentaAbsorbida"("destinoId");

-- AddForeignKey
ALTER TABLE "CuentaAbsorbida" ADD CONSTRAINT "CuentaAbsorbida_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Issue #105: every new table enables RLS in its own migration.
ALTER TABLE "CuentaAbsorbida" ENABLE ROW LEVEL SECURITY;
