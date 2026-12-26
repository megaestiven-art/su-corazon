export type Gender = "woman" | "man" | "nonbinary" | "other";
export type Goal = "serious" | "casual" | "friendship" | "unsure";
export type Plan = "free" | "premium" | "vip";

export type Profile = {
  id: string; display_name: string; birthdate: string; city: string; city_lat: number | null; city_lon: number | null;
  gender: Gender | null; show_gender: boolean; seeking: Gender[]; age_min: number; age_max: number; max_distance_km: number;
  bio: string; hobbies: string[]; interests: string[]; music: string[]; activities: string[]; languages: string[];
  relationship_goal: Goal; main_photo_path: string | null; photo_verified: boolean; phone_verified: boolean;
  is_suspended: boolean; suspended_reason: string | null; is_demo: boolean; show_profile_visits: boolean;
  hide_from_discovery: boolean; invisible_mode: boolean; last_active_at: string; created_at: string;
  zodiac_sign: string | null; has_kids: string | null; wants_kids: string | null;
};

export type DiscoverProfile = {
  id: string; display_name: string; age: number; city: string; distance_km: number | null; gender: Gender | null;
  bio: string; interests: string[]; hobbies: string[]; relationship_goal: Goal; main_photo_path: string | null;
  photo_verified: boolean; is_demo: boolean; boosted: boolean;
};

export type AccountSummary = {
  plan: Plan; likes_today: number; daily_like_limit: number; unread_notifications: number; unread_messages: number;
  is_admin: boolean; subscription: { plan: Plan; status: string; current_period_end: string | null; cancel_at_period_end: boolean } | null;
};

export type Conversation = {
  conversation_id: string; match_id: string; other_id: string; other_name: string; other_photo: string | null;
  other_last_active: string; last_body: string | null; last_at: string | null; last_sender: string | null; unread: number; matched_at: string;
};

export type Message = { id: string; conversation_id: string; sender_id: string; body: string | null; image_path: string | null; created_at: string; read_at: string | null };
