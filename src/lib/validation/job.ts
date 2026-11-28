import { z } from "zod";
import { emptyToUndefined } from "./auth";
import { optionalDate } from "./profile";

/**
 * Job posting form (job content owned by the recruiter; the company is
 * resolved server-side from recruiter_profiles, never from user input).
 */
export const jobFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(150, "Title is too long."),
  jobType: z.enum(["full_time", "internship"], "Choose a job type."),
  description: z
    .string()
    .trim()
    .min(20, "Describe the role in at least 20 characters.")
    .max(10000, "Description is too long."),
  location: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, "Location is too long.").optional(),
  ),
  salaryText: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, "Salary text is too long.").optional(),
  ),
  minCgpa: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("Minimum CGPA must be a number.")
      .min(0, "Minimum CGPA cannot be below 0.")
      .max(10, "Minimum CGPA cannot be above 10.")
      .optional(),
  ),
  deadline: optionalDate("Deadline must be a date (YYYY-MM-DD)."),
  driveId: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().optional(),
  ),
});

/**
 * Job criteria submitted alongside the content. Eligibility rules are
 * enforced by the database; this only shapes the input.
 */
export const jobCriteriaSchema = z.object({
  branchIds: z.array(z.coerce.number().int().positive()).max(60, "Too many branches.").default([]),
  skills: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(50, "Skill names must be 50 characters or fewer."),
        isRequired: z.boolean(),
      }),
    )
    .max(40, "Too many skills (maximum 40).")
    .default([]),
});

export type JobFormInput = z.infer<typeof jobFormSchema>;
export type JobCriteriaInput = z.infer<typeof jobCriteriaSchema>;
