import { z } from "zod";

/**
 * Shared preprocessing: HTML inputs submit "" for untouched optional fields;
 * treat that as "absent" so optional schemas stay optional.
 */
export function emptyToUndefined(v: unknown): unknown {
  return v === "" || v === null || v === undefined ? undefined : v;
}

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

/**
 * Public registration allows only student and recruiter. Admin is not an
 * option anywhere (the sign-up trigger rejects it server-side too).
 * branchId is required for students (branch at registration) and ignored for
 * recruiters. Password is our UI rule: stricter than Supabase's minimum.
 */
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(80, "Full name is too long."),
    email: z.email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must be at most 72 characters."),
    confirmPassword: z.string(),
    role: z.enum(["student", "recruiter"], "Choose student or recruiter."),
    branchId: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number("Choose a valid branch.")
        .int("Choose a valid branch.")
        .positive("Choose a valid branch.")
        .optional(),
    ),
    divisionId: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number("Choose a valid division.")
        .int("Choose a valid division.")
        .positive("Choose a valid division.")
        .optional(),
    ),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .refine((v) => v.role !== "student" || v.branchId !== undefined, {
    path: ["branchId"],
    message: "Students must choose a branch.",
  })
  .refine((v) => v.role !== "student" || v.divisionId !== undefined, {
    path: ["divisionId"],
    message: "Students must choose a division.",
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
