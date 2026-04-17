import { Database } from "./supabase";

// Define custom types that extend the generated Supabase types
export type DocumentUpdate = {
  view_count?: number;
  status?: string;
  updated_at?: string;
};

export type SubmissionUpdate = {
  status?: string;
  updated_at?: string;
  document_id?: string;
};

export type ProfileUpdate = {
  role?: string;
  updated_at?: string;
  username?: string;
};

// DocumentType not used since documents table doesn't exist in current schema
// export type DocumentType = Database['public']['Tables']['documents']['Row'];
export type CategoryType = Database["public"]["Tables"]["categories"]["Row"];
// Define SubmissionType manually since submissions table is not in generated types
export type SubmissionType = {
  id: string;
  title: string;
  description: string;
  content: string;
  status: "pending" | "approved" | "rejected";
  submitted_by: string;
  feedback?: string | null;
  approved_by?: string | null;
  file_url?: string | null;
  document_id?: string;
  created_at: string;
  updated_at: string;
};
export type ProfileType = Database["public"]["Tables"]["profiles"]["Row"] & {
  email?: string;
  username?: string;
  role?: string;
};

// Type assertion utility functions to help with Supabase typing issues
export function asUpdatePayload<T>(payload: T): any {
  return payload as any;
}

export function asInsertPayload<T>(payload: T): any {
  return payload as any;
}
