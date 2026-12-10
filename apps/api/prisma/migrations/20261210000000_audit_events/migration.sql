-- CreateTable
CREATE TABLE `audit_events` (
    `id` VARCHAR(191) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `actorId` VARCHAR(36) NULL,
    `actorName` VARCHAR(100) NOT NULL,
    `actorKind` ENUM('user', 'system', 'anonymous') NOT NULL,
    `action` VARCHAR(60) NOT NULL,
    `targetType` VARCHAR(40) NOT NULL,
    `targetId` VARCHAR(64) NULL,
    `targetLabel` VARCHAR(200) NULL,
    `changes` JSON NULL,
    `meta` JSON NULL,
    `ipAddress` VARCHAR(45) NULL,
    `requestId` VARCHAR(36) NULL,

    INDEX `audit_events_at_idx`(`at`),
    INDEX `audit_events_actorId_at_idx`(`actorId`, `at`),
    INDEX `audit_events_action_at_idx`(`action`, `at`),
    INDEX `audit_events_targetType_targetId_at_idx`(`targetType`, `targetId`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

