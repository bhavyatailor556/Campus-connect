import { z } from "zod";
import { emptyToUndefined } from "./auth";
import { optionalDate } from "./profile";

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(150, "Title is too long."),
  body: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters.")
    .max(5000, "Body is too long."),
  audience: z.enum(["all", "students", "recruiters"], "Choose an audience."),
});

export const resourceSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(150, "Title is too long."),
  category: z.string().trim().min(2, "Category is required.").max(60, "Category is too long."),
  url: z.url("Enter a valid URL (https://…)."),
  description: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(1000, "Description is too long.").optional(),
  ),
  skillName: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(50, "Skill name is too long.").optional(),
  ),
});

export const driveSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(150, "Title is too long."),
  driveDate: optionalDate("Drive date must be a date (YYYY-MM-DD)."),
  venue: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(150, "Venue is too long.").optional(),
  ),
  description: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(2000, "Description is too long.").optional(),
  ),
});

/** Admin enable/disable account — used with admin_set_user_active RPC. */
export const userActiveSchema = z.object({
  userId: z.uuid("Invalid user."),
  isActive: z.boolean(),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type ResourceInput = z.infer<typeof resourceSchema>;
export type DriveInput = z.infer<typeof driveSchema>;
