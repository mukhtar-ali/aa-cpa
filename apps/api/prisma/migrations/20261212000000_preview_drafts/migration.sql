-- CreateTable
CREATE TABLE `preview_drafts` (
    `id` VARCHAR(191) NOT NULL,
    `sectionType` VARCHAR(100) NOT NULL,
    `data` JSON NOT NULL,
    `createdById` VARCHAR(36) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `preview_drafts_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
