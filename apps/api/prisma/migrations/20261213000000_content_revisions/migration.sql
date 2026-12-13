-- CreateTable
CREATE TABLE `content_revisions` (
    `id` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(20) NOT NULL DEFAULT 'section',
    `entityKey` VARCHAR(100) NOT NULL,
    `data` JSON NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `actorName` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `restoredFromId` VARCHAR(191) NULL,

    INDEX `content_revisions_entityKey_createdAt_idx`(`entityKey`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
