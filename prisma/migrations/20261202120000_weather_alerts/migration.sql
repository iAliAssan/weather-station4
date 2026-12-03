-- WeatherAlert: generated smart alerts (deduped per category/basis/day)
CREATE TABLE "WeatherAlert" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WeatherAlert_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WeatherAlert_dedupeKey_key" ON "WeatherAlert"("dedupeKey");
CREATE INDEX "WeatherAlert_isActive_validUntil_idx" ON "WeatherAlert"("isActive", "validUntil");
CREATE INDEX "WeatherAlert_category_createdAt_idx" ON "WeatherAlert"("category", "createdAt");
