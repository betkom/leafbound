CREATE TABLE `reader_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`preferences` text NOT NULL,
	`entries` text NOT NULL,
	`updated_at` text NOT NULL
);
