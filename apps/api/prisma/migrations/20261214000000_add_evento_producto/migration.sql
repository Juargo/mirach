-- ADR-011 §2, SOP-03 (#388): additive, safe to apply before the deploy. Prisma
-- does not model the CHECKs; see the comment on `EventoProducto` in
-- schema.prisma. Widening the closed list of names is a new migration.

-- CreateTable
CREATE TABLE "EventoProducto" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ocurridoEn" TIMESTAMP(3) NOT NULL,
    "plataforma" TEXT,
    "versionApp" TEXT,
    "propiedades" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "EventoProducto_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "EventoProducto_nombre_check" CHECK ("nombre" IN ('respuesta_te_sirvio')),
    CONSTRAINT "EventoProducto_plataforma_check" CHECK ("plataforma" IS NULL OR "plataforma" IN ('ios', 'android'))
);

-- CreateIndex
CREATE INDEX "EventoProducto_userId_idx" ON "EventoProducto"("userId");

-- CreateIndex
CREATE INDEX "EventoProducto_nombre_ocurridoEn_idx" ON "EventoProducto"("nombre", "ocurridoEn");

-- AddForeignKey
ALTER TABLE "EventoProducto" ADD CONSTRAINT "EventoProducto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Issue #105: every new table enables RLS in its own migration.
ALTER TABLE "EventoProducto" ENABLE ROW LEVEL SECURITY;
