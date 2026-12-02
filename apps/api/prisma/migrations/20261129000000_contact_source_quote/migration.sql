-- Requests sent from the website's "get a quote" popup.
-- AlterTable
ALTER TABLE `contacts` MODIFY `source` ENUM('contact', 'estimator', 'service_page', 'quote') NOT NULL DEFAULT 'contact';
