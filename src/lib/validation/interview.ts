import { z } from "zod";
import { emptyToUndefined } from "./auth";

/**
 * Interview scheduling. The future-time requirement is enforced in the action
 * (against the server clock) and again by schedule_interview() in the
 * database — the schema only checks the shape.
 */
export const scheduleInterviewSchema = z.object({
  applicationId: z.coerce
    .number("Invalid application.")
    .int()
    .positive("Invalid application."),
  scheduledAt: z
    .string()
    .min(1, "Choose a date and time.")
    .refine((s) => !Number.isNaN(Date.parse(s)), "Enter a valid date and time."),
  mode: z.enum(["online", "in_person"], "Choose a mode."),
  locationOrLink: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(300, "Location/link is too long.").optional(),
  ),
  notes: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(2000, "Notes are too long.").optional(),
  ),
});

export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;
