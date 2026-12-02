-- Real geographic coordinates for search-engine structured data (separate from mapX/mapY pin positions).
-- AlterTable
ALTER TABLE `offices` ADD COLUMN `latitude` DOUBLE NULL, ADD COLUMN `longitude` DOUBLE NULL;
