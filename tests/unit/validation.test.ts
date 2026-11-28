import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  studentProfileSchema,
  companySchema,
  jobFormSchema,
  jobCriteriaSchema,
  scheduleInterviewSchema,
  certificationUploadSchema,
  announcementSchema,
  resourceSchema,
  userActiveSchema,
  MAX_UPLOAD_BYTES,
} from "@/lib/validation";

function file(bytes: number, type: string, name = "test.bin"): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("loginSchema", () => {
  it("accepts a valid login", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
  it("rejects invalid email and empty password", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("registerSchema", () => {
  const base = {
    fullName: "Test User",
    email: "a@b.co",
    password: "longenough1",
    confirmPassword: "longenough1",
    role: "student",
    branchId: "3",
    divisionId: "7",
  };

  it("accepts a student with a branch", () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
  });

  it("rejects an admin role — public registration cannot create admins", () => {
    const result = registerSchema.safeParse({ ...base, role: "admin" });
    expect(result.success).toBe(false);
  });

  it("requires a branch for students", () => {
    const result = registerSchema.safeParse({ ...base, branchId: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes("branchId"))).toBe(true);
    }
  });

  it("allows a recruiter without a branch", () => {
    expect(
      registerSchema
        .safeParse({ ...base, role: "recruiter", branchId: "", divisionId: "" })
        .success,
    ).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({ ...base, confirmPassword: "different1" });
    expect(result.success).toBe(false);
  });

  it("rejects short passwords (boundary: 7 fails, 8 passes)", () => {
    expect(
      registerSchema.safeParse({ ...base, password: "1234567", confirmPassword: "1234567" })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, password: "12345678", confirmPassword: "12345678" })
        .success,
    ).toBe(true);
  });

  it("requires a division for students", () => {
    const result = registerSchema.safeParse({ ...base, divisionId: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes("divisionId"))).toBe(true);
    }
  });

  it("rejects branch ids that are not positive integers", () => {
    expect(registerSchema.safeParse({ ...base, branchId: "-1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, branchId: "abc" }).success).toBe(false);
  });
});

describe("studentProfileSchema", () => {
  it("accepts empty optionals", () => {
    expect(studentProfileSchema.safeParse({}).success).toBe(true);
  });

  it("enforces CGPA boundaries 0–10 (0 and 10 pass, 10.01 fails)", () => {
    expect(studentProfileSchema.safeParse({ cgpa: "0" }).success).toBe(true);
    expect(studentProfileSchema.safeParse({ cgpa: "10" }).success).toBe(true);
    expect(studentProfileSchema.safeParse({ cgpa: "10.01" }).success).toBe(false);
    expect(studentProfileSchema.safeParse({ cgpa: "-0.5" }).success).toBe(false);
  });

  it("enforces percentage boundaries 0–100 (100 passes, 100.1 fails)", () => {
    expect(studentProfileSchema.safeParse({ tenthPct: "100" }).success).toBe(true);
    expect(studentProfileSchema.safeParse({ tenthPct: "100.1" }).success).toBe(false);
    expect(studentProfileSchema.safeParse({ twelfthPct: "0" }).success).toBe(true);
  });

  it("rejects malformed phone numbers", () => {
    expect(studentProfileSchema.safeParse({ phone: "abc!!" }).success).toBe(false);
    expect(studentProfileSchema.safeParse({ phone: "+91 9876543210" }).success).toBe(true);
  });
});

describe("companySchema", () => {
  it("requires a name of at least 2 characters", () => {
    expect(companySchema.safeParse({ name: "A" }).success).toBe(false);
    expect(companySchema.safeParse({ name: "Acme" }).success).toBe(true);
  });
  it("validates the website URL", () => {
    expect(companySchema.safeParse({ name: "Acme", website: "not a url" }).success).toBe(false);
    expect(companySchema.safeParse({ name: "Acme", website: "https://acme.example" }).success).toBe(true);
  });
});

describe("jobFormSchema", () => {
  const base = {
    title: "Backend Intern",
    jobType: "internship",
    description: "Work on our services with a senior mentor for six months.",
  };

  it("accepts a valid job", () => {
    expect(jobFormSchema.safeParse(base).success).toBe(true);
  });

  it("rejects short titles and descriptions", () => {
    expect(jobFormSchema.safeParse({ ...base, title: "ab" }).success).toBe(false);
    expect(jobFormSchema.safeParse({ ...base, description: "too short" }).success).toBe(false);
  });

  it("rejects unknown job types", () => {
    expect(jobFormSchema.safeParse({ ...base, jobType: "contract" }).success).toBe(false);
  });

  it("enforces minCgpa boundaries 0–10", () => {
    expect(jobFormSchema.safeParse({ ...base, minCgpa: "10" }).success).toBe(true);
    expect(jobFormSchema.safeParse({ ...base, minCgpa: "10.5" }).success).toBe(false);
  });

  it("validates the deadline format", () => {
    expect(jobFormSchema.safeParse({ ...base, deadline: "2026-12-01" }).success).toBe(true);
    expect(jobFormSchema.safeParse({ ...base, deadline: "01/12/2026" }).success).toBe(false);
  });
});

describe("jobCriteriaSchema", () => {
  it("accepts empty criteria (no restriction)", () => {
    expect(jobCriteriaSchema.safeParse({ branchIds: [], skills: [] }).success).toBe(true);
    expect(jobCriteriaSchema.safeParse({}).success).toBe(true);
  });
  it("rejects oversized skill lists", () => {
    const skills = Array.from({ length: 41 }, (_, i) => ({ name: `s${i}`, isRequired: true }));
    expect(jobCriteriaSchema.safeParse({ skills }).success).toBe(false);
  });
});

describe("scheduleInterviewSchema", () => {
  it("accepts a valid schedule", () => {
    expect(
      scheduleInterviewSchema.safeParse({
        applicationId: "12",
        scheduledAt: "2026-12-01T10:00:00Z",
        mode: "online",
      }).success,
    ).toBe(true);
  });
  it("rejects unparseable dates and unknown modes", () => {
    expect(
      scheduleInterviewSchema.safeParse({
        applicationId: "12",
        scheduledAt: "not a date",
        mode: "online",
      }).success,
    ).toBe(false);
    expect(
      scheduleInterviewSchema.safeParse({
        applicationId: "12",
        scheduledAt: "2026-12-01T10:00:00Z",
        mode: "hybrid",
      }).success,
    ).toBe(false);
  });
});

describe("certificationUploadSchema", () => {
  it("accepts a PDF/PNG/JPEG at exactly the 2 MB boundary", () => {
    for (const type of ["application/pdf", "image/png", "image/jpeg"]) {
      expect(
        certificationUploadSchema.safeParse({
          file: file(MAX_UPLOAD_BYTES, type),
          title: "AWS CCSP",
        }).success,
      ).toBe(true);
    }
  });

  it("rejects a file one byte over the cap", () => {
    expect(
      certificationUploadSchema.safeParse({
        file: file(MAX_UPLOAD_BYTES + 1, "application/pdf"),
        title: "AWS CCSP",
      }).success,
    ).toBe(false);
  });

  it("rejects other file types and empty files", () => {
    expect(
      certificationUploadSchema.safeParse({ file: file(10, "image/gif"), title: "x" }).success,
    ).toBe(false);
    expect(
      certificationUploadSchema.safeParse({ file: file(0, "application/pdf"), title: "x" })
        .success,
    ).toBe(false);
  });

  it("requires a title", () => {
    expect(certificationUploadSchema.safeParse({ file: file(10, "application/pdf") }).success).toBe(
      false,
    );
  });
});

describe("admin schemas", () => {
  it("announcement audience is constrained to approved values", () => {
    expect(
      announcementSchema.safeParse({ title: "Campus drive", body: "On Monday at the auditorium.", audience: "admins" })
        .success,
    ).toBe(false);
    expect(
      announcementSchema.safeParse({ title: "Campus drive", body: "On Monday at the auditorium.", audience: "all" })
        .success,
    ).toBe(true);
  });

  it("resource URL must be a real URL", () => {
    expect(resourceSchema.safeParse({ title: "SQL basics", category: "Video", url: "nope" }).success).toBe(false);
    expect(
      resourceSchema.safeParse({ title: "SQL basics", category: "Video", url: "https://x.example/a" })
        .success,
    ).toBe(true);
  });

  it("userActiveSchema requires a uuid and a boolean", () => {
    expect(userActiveSchema.safeParse({ userId: "not-a-uuid", isActive: true }).success).toBe(false);
    expect(
      userActiveSchema.safeParse({ userId: "00000000-0000-0000-0000-000000000000", isActive: false })
        .success,
    ).toBe(true);
  });
});
