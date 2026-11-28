"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkRole } from "@/lib/auth";
import { companySchema } from "@/lib/validation";
import { getRecruiterProfileData } from "@/lib/queries/profiles";
import { describeRpcError } from "./rpc-errors";
import { fieldErrorsFromZod, type FormResult } from "./types";

/**
 * Company profile: created by the recruiter (created_by = auth.uid()), then
 * editable by the creator or any recruiter linked to the company (RLS).
 */
export async function saveCompanyAction(
  _prev: FormResult | null,
  formData: FormData,
): Promise<FormResult> {
  const auth = await checkRole("recruiter");
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = companySchema.safeParse({
    name: formData.get("name"),
    website: formData.get("website"),
    description: formData.get("description"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const supabase = await createClient();
  const { company } = await getRecruiterProfileData(auth.user.id);

  if (company) {
    const { error } = await supabase
      .from("companies")
      .update(parsed.data)
      .eq("id", company.id);
    if (error) return { ok: false, message: error.message };
    revalidatePath("/recruiter/company");
    return { ok: true, message: "Company profile saved." };
  }

  const { data: created, error } = await supabase
    .from("companies")
    .insert({ ...parsed.data, created_by: auth.user.id })
    .select("id")
    .single();
  if (error) {
    if (error.message.toLowerCase().includes("unique") || error.message.toLowerCase().includes("duplicate")) {
      return { ok: false, message: "A company with this name already exists." };
    }
    return { ok: false, message: error.message };
  }

  // Link the recruiter to the company they just created. Company association
  // runs exclusively through the checked function: company_id is not a
  // writable column for client roles, so nobody can claim another
  // recruiter's company (audit F-2).
  const { error: linkError } = await supabase.rpc("link_recruiter_company", {
    p_company_id: created.id,
  });
  if (linkError) return { ok: false, message: describeRpcError(linkError) };

  revalidatePath("/recruiter/company");
  revalidatePath("/recruiter/jobs");
  return { ok: true, message: "Company created. You can post jobs now." };
}
