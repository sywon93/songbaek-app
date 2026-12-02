// 이 파일은 supabase/migrations 의 스키마와 손으로 맞춰둔 최소 타입입니다.
// Supabase 프로젝트를 연결한 뒤에는 아래 명령으로 자동 생성 타입으로 교체하세요.
//   npx supabase gen types typescript --project-id <project-id> > src/lib/supabase/types.ts

export type UserRole = "student" | "mentor" | "admin";
export type SubmissionStatus = "started" | "submitted" | "approved";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          name: string;
          username: string | null;
          phone: string | null;
          avatar_url: string | null;
          stamp_count: number;
          stamp_goal: number;
          round: number;
          stamp_base: number;
          is_approved: boolean;
          mentoring_day: Weekday | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          name: string;
          username?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          stamp_count?: number;
          stamp_goal?: number;
          round?: number;
          stamp_base?: number;
          is_approved?: boolean;
          mentoring_day?: Weekday | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      mentor_student_links: {
        Row: {
          id: string;
          mentor_id: string;
          student_id: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          mentor_id: string;
          student_id: string;
          created_by?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["mentor_student_links"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "mentor_student_links_mentor_id_fkey";
            columns: ["mentor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mentor_student_links_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      study_records: {
        Row: {
          id: string;
          student_id: string;
          record_date: string;
          status: SubmissionStatus;
          planner_photo_url: string;
          started_at: string;
          study_photo_url: string | null;
          study_minutes: number | null;
          study_content: string | null;
          student_note: string | null;
          submitted_at: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          encouragement_message: string | null;
          manual_override: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          record_date?: string;
          status?: SubmissionStatus;
          planner_photo_url: string;
          started_at?: string;
          study_photo_url?: string | null;
          study_minutes?: number | null;
          study_content?: string | null;
          student_note?: string | null;
          submitted_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          encouragement_message?: string | null;
          manual_override?: boolean;
        };
        Update: Partial<
          Database["public"]["Tables"]["study_records"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "study_records_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      stamp_awards: {
        Row: {
          id: string;
          student_id: string;
          mentor_id: string;
          reason: string;
          awarded_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          mentor_id: string;
          reason: string;
          awarded_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["stamp_awards"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "stamp_awards_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stamp_awards_mentor_id_fkey";
            columns: ["mentor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reward_claims: {
        Row: {
          student_id: string;
          round: number;
          stage: number;
          claimed_at: string;
          claimed_by: string | null;
        };
        Insert: {
          student_id: string;
          round: number;
          stage: number;
          claimed_at?: string;
          claimed_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["reward_claims"]["Insert"]>;
        Relationships: [];
      };
      golden_bonus_claims: {
        Row: {
          record_id: string;
          student_id: string;
          claimed_at: string;
          claimed_by: string | null;
        };
        Insert: {
          record_id: string;
          student_id: string;
          claimed_at?: string;
          claimed_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["golden_bonus_claims"]["Insert"]>;
        Relationships: [];
      };
      season1_snapshot: {
        Row: {
          student_id: string;
          name: string;
          username: string | null;
          round: number;
          stamp_count: number;
          stamp_goal: number;
          taken_at: string;
        };
        Insert: Database["public"]["Tables"]["season1_snapshot"]["Row"];
        Update: Partial<Database["public"]["Tables"]["season1_snapshot"]["Row"]>;
        Relationships: [];
      };
      season1_rewards: {
        Row: {
          student_id: string;
          round: number;
          stage: number;
          needed: number;
          rounded_up: boolean;
          claimed_at: string | null;
          claimed_by: string | null;
        };
        Insert: {
          student_id: string;
          round: number;
          stage: number;
          needed: number;
          rounded_up?: boolean;
          claimed_at?: string | null;
          claimed_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["season1_rewards"]["Insert"]>;
        Relationships: [];
      };
      notices: {
        Row: {
          id: string;
          title: string;
          content: string;
          is_pinned: boolean;
          image_paths: string[];
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          content: string;
          is_pinned?: boolean;
          image_paths?: string[];
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["notices"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "notices_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      start_next_round: {
        Args: { p_student: string };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      mentor_award_free_stamp: {
        Args: { p_student: string; p_reason: string };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      search_students_for_gift: {
        Args: { p_query: string };
        Returns: {
          id: string;
          name: string;
          username: string | null;
          stamp_count: number;
          stamp_goal: number;
          round: number;
        }[];
      };
      admin_set_stamp: {
        Args: {
          p_student: string;
          p_date: string;
          p_approved: boolean;
          p_message: string | null;
        };
        Returns: Database["public"]["Tables"]["study_records"]["Row"];
      };
      recompute_stamp_count: {
        Args: { p_student: string };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
    };
    Enums: {
      user_role: UserRole;
      submission_status: SubmissionStatus;
      weekday: Weekday;
    };
    CompositeTypes: Record<string, never>;
  };
}
