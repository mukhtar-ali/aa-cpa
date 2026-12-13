-- AlterTable
ALTER TABLE `users` ADD COLUMN `adminLanguage` ENUM('en', 'ar') NOT NULL DEFAULT 'ar';

-- People who already use the admin have been reading it in English (FR-040): they keep it until they switch.
UPDATE `users` SET `adminLanguage` = 'en';
