"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { updateSkillsAction } from "@/actions/profile";
import type { FormResult } from "@/actions/types";
import { SubmitButton } from "@/components/auth/login-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { XIcon } from "lucide-react";
import { toast } from "@/components/shared/toast";
import type { SkillRef } from "@/lib/queries/profiles";

/**
 * Custom skills: the student types their own skills (no catalogue). Names are
 * normalised (case/spacing) by find_or_create_skills in the database; the
 * action diffs additions and removals under the caller's own-row RLS.
 */
export function SkillsEditor({ initialSkills }: { initialSkills: SkillRef[] }) {
  const [names, setNames] = useState<string[]>(initialSkills.map((s) => s.name));
  const [draft, setDraft] = useState("");
  const [state, formAction] = useActionState<FormResult | null, FormData>(updateSkillsAction, null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: "Skills updated" });
      router.refresh();
    }
  }, [state, router]);

  function addDraft() {
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (names.length >= 40) {
      toast({ title: "Too many skills", description: "Maximum 40 skills.", variant: "destructive" });
      return;
    }
    // Case/spacing-insensitive duplicate guard mirrors the database rule.
    const exists = names.some((n) => n.toLowerCase() === cleaned.toLowerCase());
    if (exists) {
      toast({ title: "Skill already in the list" });
      return;
    }
    setNames([...names, cleaned]);
    setDraft("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>My skills</CardTitle>
        <CardDescription>
          Type the skills you have. Matching compares names exactly (spelling matters — “JS” and
          “JavaScript” are different skills).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {names.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No skills yet. Add the ones you are confident about — required job skills must match
            for you to be eligible.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {names.map((name) => (
              <Badge key={name.toLowerCase()} variant="secondary" className="gap-1 pr-1">
                {name}
                <button
                  type="button"
                  aria-label={`Remove skill ${name}`}
                  className="rounded p-0.5 hover:bg-muted"
                  onClick={() => setNames(names.filter((n) => n !== name))}
                >
                  <XIcon className="size-3" aria-hidden />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addDraft();
              }
            }}
            placeholder="Add a skill (e.g. Python)"
            maxLength={50}
            aria-label="New skill name"
          />
          <Button type="button" variant="outline" onClick={addDraft}>
            Add
          </Button>
        </div>

        <form action={formAction}>
          <input type="hidden" name="names" value={JSON.stringify(names)} />
          {state && !state.ok ? (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {state.message}
            </p>
          ) : null}
          <SubmitButton label="Save skills" />
        </form>
      </CardContent>
    </Card>
  );
}
