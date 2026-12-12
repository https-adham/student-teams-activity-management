export type UserRole = "super_admin" | "admin" | "team_leader";

export type ActivityStatus =
  | "draft"
  | "pending_review"
  | "under_review"
  | "approved"
  | "rejected"
  | "requires_modification";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
}

export interface Activity {
  id: string;
  title: string;
  activity_date: string;
  status: ActivityStatus;
  participants_count: number;
  team_id: string;
  category_id: string;
  created_at: string;
  location: string;
  description?: string;
  objectives?: string;
  start_time?: string;
  end_time?: string;
  target_audience?: string;
  organizers?: string;
  outcomes?: string;
  achievements?: string;
  challenges?: string;
  recommendations?: string;
  additional_notes?: string;
  activity_categories:
    | { name_ar: string; name_en: string }
    | { name_ar: string; name_en: string }[]
    | null;
  teams:
    | { name_ar: string; name_en: string }
    | { name_ar: string; name_en: string }[]
    | null;
}

export interface ActivityFormValues {
  title: string;
  category_id: string;
  description: string;
  objectives: string;
  activity_date: string;
  location: string;
  start_time: string;
  end_time: string;
  participants_count: number;
  target_audience: string;
  organizers: string;
  outcomes: string;
  achievements: string;
  challenges: string;
  recommendations: string;
  additional_notes: string;
}

export interface ActivityReviewEntry {
  id: string;
  reviewer_id: string;
  previous_status: ActivityStatus | null;
  new_status: ActivityStatus;
  comment: string;
  created_at: string;
}

export interface ActivityAttachment {
  id: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  signed_url: string;
}
