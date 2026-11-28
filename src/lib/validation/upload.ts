import { z } from "zod";
import { emptyToUndefined } from "./auth";
import { optionalDate } from "./profile";

/** The agreed upload cap: 2 MB. Enforced here and by the Storage buckets. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const baseFile = z
  .instanceof(File, { message: "Choose a file to upload." })
  .refine((file) => file.size > 0, "The selected file is empty.");

export const resumeFileSchema = baseFile
  .refine((file) => file.size <= MAX_UPLOAD_BYTES, "File exceeds the 2 MB limit.")
  .refine((file) => file.type === "application/pdf", "Resumes must be PDF files.");

export const certificationFileSchema = baseFile
  .refine((file) => file.size <= MAX_UPLOAD_BYTES, "File exceeds the 2 MB limit.")
  .refine(
    (file) => ["application/pdf", "image/png", "image/jpeg"].includes(file.type),
    "Certificates must be PDF, PNG or JPEG files.",
  );

export const certificationUploadSchema = z.object({
  file: certificationFileSchema,
  title: z.string().trim().min(2, "Certificate title is required.").max(120, "Title is too long."),
  issuer: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, "Issuer is too long.").optional(),
  ),
  issuedOn: optionalDate("Issue date must be a date (YYYY-MM-DD)."),
});

export type CertificationUploadInput = z.infer<typeof certificationUploadSchema>;
