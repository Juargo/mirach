-- Rule 4: own-account transfers. Additive, safe to apply before the deploy.
-- "Traspaso" links the charge and the credit of a confirmed transfer;
-- "TraspasoDescartado" remembers a rejected suggestion. Both cascade with the
-- movements, so deleting a movement can never leave a stale link.

-- CreateTable
CREATE TABLE "Traspaso" (
    "id" TEXT NOT NULL,
    "cargoId" TEXT NOT NULL,
    "abonoId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Traspaso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TraspasoDescartado" (
    "id" TEXT NOT NULL,
    "cargoId" TEXT NOT NULL,
    "abonoId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TraspasoDescartado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Traspaso_cargoId_key" ON "Traspaso"("cargoId");

-- CreateIndex
CREATE UNIQUE INDEX "Traspaso_abonoId_key" ON "Traspaso"("abonoId");

-- CreateIndex
CREATE INDEX "TraspasoDescartado_abonoId_idx" ON "TraspasoDescartado"("abonoId");

-- CreateIndex
CREATE UNIQUE INDEX "TraspasoDescartado_cargoId_abonoId_key" ON "TraspasoDescartado"("cargoId", "abonoId");

-- AddForeignKey
ALTER TABLE "Traspaso" ADD CONSTRAINT "Traspaso_cargoId_fkey" FOREIGN KEY ("cargoId") REFERENCES "Transaccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Traspaso" ADD CONSTRAINT "Traspaso_abonoId_fkey" FOREIGN KEY ("abonoId") REFERENCES "Transaccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraspasoDescartado" ADD CONSTRAINT "TraspasoDescartado_cargoId_fkey" FOREIGN KEY ("cargoId") REFERENCES "Transaccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TraspasoDescartado" ADD CONSTRAINT "TraspasoDescartado_abonoId_fkey" FOREIGN KEY ("abonoId") REFERENCES "Transaccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Issue #105: every new table enables RLS in its own migration.
ALTER TABLE "Traspaso" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TraspasoDescartado" ENABLE ROW LEVEL SECURITY;
