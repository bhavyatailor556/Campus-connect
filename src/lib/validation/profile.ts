import { z } from "zod";
import { emptyToUndefined } from "./auth";

const phoneSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{6,20}$/, "Enter a valid phone number.")
    .optional(),
);

const optionalDate = (message: string) =>
  z.preprocess(
    emptyToUndefined,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message).optional(),
  );

/** Editable student academic details (student_profiles columns). */
export const studentProfileSchema = z.object({
  rollNo: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(40, "Roll number is too long.").optional(),
  ),
  branchId: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int("Choose a valid branch.").positive("Choose a valid branch.").optional(),
  ),
  divisionId: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("Choose a valid division.")
      .int("Choose a valid division.")
      .positive("Choose a valid division.")
      .optional(),
  ),
  cgpa: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("CGPA must be a number.")
      .min(0, "CGPA cannot be below 0.")
      .max(10, "CGPA cannot be above 10.")
      .optional(),
  ),
  graduationYear: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("Graduation year must be a number.")
      .int()
      .min(1990, "Graduation year looks wrong.")
      .max(2100, "Graduation year looks wrong.")
      .optional(),
  ),
  tenthPct: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("10th percentage must be a number.")
      .min(0, "Percentage cannot be below 0.")
      .max(100, "Percentage cannot be above 100.")
      .optional(),
  ),
  twelfthPct: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number("12th percentage must be a number.")
      .min(0, "Percentage cannot be below 0.")
      .max(100, "Percentage cannot be above 100.")
      .optional(),
  ),
  phone: phoneSchema,
});

/** Recruiter contact details (designation, phone) — company is managed separately. */
export const recruiterProfileSchema = z.object({
  designation: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(80, "Designation is too long.").optional(),
  ),
  phone: phoneSchema,
});

/** Company profile created/edited by a recruiter. */
export const companySchema = z.object({
  name: z.string().trim().min(2, "Company name is required.").max(120, "Name is too long."),
  website: z.preprocess(
    emptyToUndefined,
    z.url("Enter a valid URL (https://…).").optional(),
  ),
  description: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(2000, "Description is too long.").optional(),
  ),
});

/** Custom skill names (case/spacing normalised by find_or_create_skills). */
export const skillNamesSchema = z.object({
  names: z
    .array(z.string().trim().min(1).max(50, "Skill names must be 50 characters or fewer."))
    .max(40, "Too many skills (maximum 40)."),
});

export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
export type RecruiterProfileInput = z.infer<typeof recruiterProfileSchema>;
export type CompanyInput = z.infer<typeof companySchema>;
export type SkillNamesInput = z.infer<typeof skillNamesSchema>;
export { optionalDate };
