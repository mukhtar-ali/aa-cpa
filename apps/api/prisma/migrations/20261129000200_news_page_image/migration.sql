-- A separate picture for the article page; cards keep using the cover.
-- AlterTable
ALTER TABLE `news` ADD COLUMN `pageImage` JSON NULL;
