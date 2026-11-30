CREATE TABLE `explora_activities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`activityType` enum('mission','walking','running') NOT NULL,
	`title` varchar(160) NOT NULL,
	`durationSeconds` int NOT NULL DEFAULT 0,
	`distanceMeters` int NOT NULL DEFAULT 0,
	`routeData` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `explora_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `explora_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`displayName` varchar(120) NOT NULL,
	`avatarKey` varchar(32) NOT NULL,
	`onboardingComplete` boolean NOT NULL DEFAULT true,
	`totalPoints` int NOT NULL DEFAULT 0,
	`totalActivities` int NOT NULL DEFAULT 0,
	`streakDays` int NOT NULL DEFAULT 0,
	`lastActivityDate` varchar(10),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `explora_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `explora_profiles_user_idx` UNIQUE(`userId`)
);
--> statement-breakpoint
ALTER TABLE `explora_activities` ADD CONSTRAINT `explora_activities_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `explora_profiles` ADD CONSTRAINT `explora_profiles_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `explora_activities_user_created_idx` ON `explora_activities` (`userId`,`createdAt`);