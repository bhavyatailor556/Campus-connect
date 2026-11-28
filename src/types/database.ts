/*
 * PROVISIONAL DATABASE TYPES — DO NOT EDIT BY HAND DURING FEATURE WORK.
 *
 * Hand-written from supabase/migrations/0001_tables.sql because no Supabase
 * project is linked yet, so `supabase gen types` could not run. Every table
 * and function below mirrors the migration DDL; nothing is fabricated.
 *
 * The owner MUST regenerate this file from the linked hosted project after
 * `supabase db push` (this replaces the provisional file):
 *
 *   npx supabase gen types typescript --linked > src/types/database.ts
 *
 * If the real schema and this file ever disagree, the real schema wins and
 * the difference must be reported to the project owner.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Standalone so the notifications table and the claim RPC can share it. */
export type NotificationsRow = {
  id: number;
  user_id: string;
  message: string;
  link: string | null;
  is_read: boolean;
  email_status: string;
  email_attempts: number;
  email_claimed_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: string;
          is_active: boolean;
          email_opt_in: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email?: string;
          role?: string;
          is_active?: boolean;
          email_opt_in?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: string;
          is_active?: boolean;
          email_opt_in?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      branches: {
        Row: { id: number; code: string; name: string };
        Insert: { code: string; name: string };
        Update: { code?: string; name?: string };
        Relationships: [];
      };
      divisions: {
        Row: { id: number; branch_id: number; name: string };
        Insert: { branch_id: number; name: string };
        Update: { branch_id?: number; name?: string };
        Relationships: [
          {
            foreignKeyName: "divisions_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      student_profiles: {
        Row: {
          user_id: string;
          roll_no: string | null;
          branch_id: number | null;
          division_id: number | null;
          cgpa: number | null;
          graduation_year: number | null;
          tenth_pct: number | null;
          twelfth_pct: number | null;
          phone: string | null;
        };
        Insert: {
          user_id: string;
          roll_no?: string | null;
          branch_id?: number | null;
          division_id?: number | null;
          cgpa?: number | null;
          graduation_year?: number | null;
          tenth_pct?: number | null;
          twelfth_pct?: number | null;
          phone?: string | null;
        };
        Update: {
          user_id?: string;
          roll_no?: string | null;
          branch_id?: number | null;
          division_id?: number | null;
          cgpa?: number | null;
          graduation_year?: number | null;
          tenth_pct?: number | null;
          twelfth_pct?: number | null;
          phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "student_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_profiles_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_profiles_branch_division_fkey";
            columns: ["branch_id", "division_id"];
            isOneToOne: false;
            referencedRelation: "divisions";
            referencedColumns: ["branch_id", "id"];
          },
        ];
      };
      companies: {
        Row: {
          id: number;
          name: string;
          website: string | null;
          description: string | null;
          created_by: string;
        };
        Insert: {
          name: string;
          website?: string | null;
          description?: string | null;
          created_by: string;
        };
        Update: {
          name?: string;
          website?: string | null;
          description?: string | null;
          created_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      recruiter_profiles: {
        Row: {
          user_id: string;
          company_id: number | null;
          designation: string | null;
          phone: string | null;
        };
        Insert: {
          user_id: string;
          company_id?: number | null;
          designation?: string | null;
          phone?: string | null;
        };
        Update: {
          user_id?: string;
          company_id?: number | null;
          designation?: string | null;
          phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "recruiter_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recruiter_profiles_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      skills: {
        Row: { id: number; name: string };
        Insert: { name: string };
        Update: { name?: string };
        Relationships: [];
      };
      student_skills: {
        Row: { student_id: string; skill_id: number };
        Insert: { student_id: string; skill_id: number };
        Update: { student_id?: string; skill_id?: number };
        Relationships: [
          {
            foreignKeyName: "student_skills_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      resumes: {
        Row: {
          id: number;
          student_id: string;
          original_name: string;
          storage_path: string;
          is_active: boolean;
          uploaded_at: string;
        };
        Insert: {
          student_id: string;
          original_name: string;
          storage_path: string;
          is_active?: boolean;
          uploaded_at?: string;
        };
        Update: {
          student_id?: string;
          original_name?: string;
          storage_path?: string;
          is_active?: boolean;
          uploaded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resumes_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      certifications: {
        Row: {
          id: number;
          student_id: string;
          title: string;
          issuer: string | null;
          issued_on: string | null;
          storage_path: string | null;
        };
        Insert: {
          student_id: string;
          title: string;
          issuer?: string | null;
          issued_on?: string | null;
          storage_path?: string | null;
        };
        Update: {
          student_id?: string;
          title?: string;
          issuer?: string | null;
          issued_on?: string | null;
          storage_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "certifications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      placement_drives: {
        Row: {
          id: number;
          title: string;
          drive_date: string | null;
          venue: string | null;
          description: string | null;
          created_by: string;
        };
        Insert: {
          title: string;
          drive_date?: string | null;
          venue?: string | null;
          description?: string | null;
          created_by: string;
        };
        Update: {
          title?: string;
          drive_date?: string | null;
          venue?: string | null;
          description?: string | null;
          created_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "placement_drives_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          id: number;
          company_id: number;
          posted_by: string;
          drive_id: number | null;
          title: string;
          job_type: string;
          description: string;
          location: string | null;
          salary_text: string | null;
          min_cgpa: number | null;
          deadline: string | null;
          status: string;
          review_note: string | null;
          created_at: string;
        };
        Insert: {
          company_id: number;
          posted_by: string;
          drive_id?: number | null;
          title: string;
          job_type: string;
          description: string;
          location?: string | null;
          salary_text?: string | null;
          min_cgpa?: number | null;
          deadline?: string | null;
          status?: string;
          review_note?: string | null;
        };
        Update: {
          company_id?: number;
          posted_by?: string;
          drive_id?: number | null;
          title?: string;
          job_type?: string;
          description?: string;
          location?: string | null;
          salary_text?: string | null;
          min_cgpa?: number | null;
          deadline?: string | null;
          status?: string;
          review_note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_posted_by_fkey";
            columns: ["posted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_drive_id_fkey";
            columns: ["drive_id"];
            isOneToOne: false;
            referencedRelation: "placement_drives";
            referencedColumns: ["id"];
          },
        ];
      };
      job_branches: {
        Row: { job_id: number; branch_id: number };
        Insert: { job_id: number; branch_id: number };
        Update: { job_id?: number; branch_id?: number };
        Relationships: [
          {
            foreignKeyName: "job_branches_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_branches_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      job_skills: {
        Row: { job_id: number; skill_id: number; is_required: boolean };
        Insert: { job_id: number; skill_id: number; is_required?: boolean };
        Update: { job_id?: number; skill_id?: number; is_required?: boolean };
        Relationships: [
          {
            foreignKeyName: "job_skills_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "job_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          id: number;
          job_id: number;
          student_id: string;
          resume_id: number;
          status: string;
          applied_at: string;
          updated_at: string;
        };
        Insert: {
          job_id: number;
          student_id: string;
          resume_id: number;
          status?: string;
          applied_at?: string;
          updated_at?: string;
        };
        Update: {
          job_id?: number;
          student_id?: string;
          resume_id?: number;
          status?: string;
          applied_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_resume_belongs_to_student_fkey";
            columns: ["student_id", "resume_id"];
            isOneToOne: false;
            referencedRelation: "resumes";
            referencedColumns: ["student_id", "id"];
          },
        ];
      };
      interviews: {
        Row: {
          id: number;
          application_id: number;
          scheduled_at: string;
          mode: string;
          location_or_link: string | null;
          status: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          application_id: number;
          scheduled_at: string;
          mode: string;
          location_or_link?: string | null;
          status?: string;
          notes?: string | null;
        };
        Update: {
          application_id?: number;
          scheduled_at?: string;
          mode?: string;
          location_or_link?: string | null;
          status?: string;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: NotificationsRow;
        Insert: {
          user_id: string;
          message: string;
          link?: string | null;
          is_read?: boolean;
          email_status?: string;
          email_attempts?: number;
          email_claimed_at?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          message?: string;
          link?: string | null;
          is_read?: boolean;
          email_status?: string;
          email_attempts?: number;
          email_claimed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      announcements: {
        Row: {
          id: number;
          title: string;
          body: string;
          audience: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          title: string;
          body: string;
          audience: string;
          created_by: string;
        };
        Update: {
          title?: string;
          body?: string;
          audience?: string;
          created_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      resources: {
        Row: {
          id: number;
          title: string;
          category: string;
          url: string;
          description: string | null;
          skill_id: number | null;
          created_by: string;
        };
        Insert: {
          title: string;
          category: string;
          url: string;
          description?: string | null;
          skill_id?: number | null;
          created_by: string;
        };
        Update: {
          title?: string;
          category?: string;
          url?: string;
          description?: string | null;
          skill_id?: number | null;
          created_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resources_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "resources_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      cc_role: { Args: Record<never, never>; Returns: string | null };
      cc_is_active_user: { Args: { p_user: string }; Returns: boolean };
      cc_student_applied_to_job: {
        Args: { p_job_id: number };
        Returns: boolean;
      };
      cc_caller_owns_application_job: {
        Args: { p_application_id: number };
        Returns: boolean;
      };
      handle_new_user: { Args: Record<never, never>; Returns: undefined };
      jobs_guard: { Args: Record<never, never>; Returns: undefined };
      job_criteria_guard: { Args: Record<never, never>; Returns: undefined };
      resumes_active_guard: { Args: Record<never, never>; Returns: undefined };
      applications_touch: { Args: Record<never, never>; Returns: undefined };
      notify: {
        Args: {
          p_user_id: string;
          p_message: string;
          p_link?: string | null;
          p_email?: boolean;
        };
        Returns: undefined;
      };
      notify_broadcast: { Args: Record<never, never>; Returns: undefined };
      jobs_notify: { Args: Record<never, never>; Returns: undefined };
      applications_notify: { Args: Record<never, never>; Returns: undefined };
      interviews_notify: { Args: Record<never, never>; Returns: undefined };
      announcements_notify: { Args: Record<never, never>; Returns: undefined };
      is_eligible: {
        Args: { p_student_id: string; p_job_id: number };
        Returns: boolean;
      };
      explain_eligibility: {
        Args: { p_job_id: number };
        Returns: {
          account_active: boolean;
          job_open: boolean;
          cgpa_ok: boolean;
          branch_allowed: boolean;
          required_skills_met: boolean;
          missing_required_skills: string[] | null;
          reasons: string[] | null;
        }[];
      };
      apply_to_job: {
        Args: { p_job_id: number; p_resume_id: number };
        Returns: number;
      };
      update_application_status: {
        Args: { p_application_id: number; p_status: string };
        Returns: undefined;
      };
      schedule_interview: {
        Args: {
          p_application_id: number;
          p_scheduled_at: string;
          p_mode: string;
          p_location_or_link?: string | null;
          p_notes?: string | null;
        };
        Returns: number;
      };
      cancel_interview: { Args: { p_interview_id: number }; Returns: undefined };
      complete_interview: { Args: { p_interview_id: number }; Returns: undefined };
      admin_set_user_active: {
        Args: { p_user_id: string; p_is_active: boolean };
        Returns: undefined;
      };
      link_recruiter_company: {
        Args: { p_company_id: number };
        Returns: undefined;
      };
      find_or_create_skills: {
        Args: { p_names: string[] };
        Returns: { skill_id: number; name: string }[];
      };
      student_job_matches: {
        Args: Record<never, never>;
        Returns: {
          job_id: number;
          title: string;
          company_name: string;
          job_type: string;
          location: string | null;
          salary_text: string | null;
          deadline: string | null;
          match_score: number | null;
          eligible: boolean;
          required_matched: number;
          required_total: number;
          preferred_matched: number;
          preferred_total: number;
        }[];
      };
      recommended_jobs: {
        Args: Record<never, never>;
        Returns: {
          job_id: number;
          title: string;
          company_name: string;
          job_type: string;
          location: string | null;
          salary_text: string | null;
          deadline: string | null;
          match_score: number | null;
        }[];
      };
      close_matches: {
        Args: Record<never, never>;
        Returns: {
          job_id: number;
          title: string;
          company_name: string;
          deadline: string | null;
          match_score: number | null;
          missing_required_skills: string[] | null;
        }[];
      };
      job_match: {
        Args: { p_job_id: number };
        Returns: {
          match_score: number | null;
          required_matched: number;
          required_total: number;
          preferred_matched: number;
          preferred_total: number;
        }[];
      };
      job_skill_gap: {
        Args: { p_job_id: number };
        Returns: {
          skill_id: number;
          skill_name: string;
          is_required: boolean;
        }[];
      };
      overall_skill_gap: {
        Args: Record<never, never>;
        Returns: {
          skill_id: number;
          skill_name: string;
          missing_in_jobs: number;
          required_in_jobs: number;
        }[];
      };
      claim_pending_notifications: {
        Args: { p_lease_minutes?: number; p_batch_limit?: number };
        Returns: NotificationsRow[];
      };
      record_email_result: {
        Args: { p_notification_id: number; p_sent: boolean };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type TablesRelationships<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Relationships"];

export type Functions = Database["public"]["Functions"];
