export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          added_at: string
          email: string
          user_id: string
        }
        Insert: {
          added_at?: string
          email: string
          user_id: string
        }
        Update: {
          added_at?: string
          email?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_daily: {
        Row: {
          calls: number
          day: string
        }
        Insert: {
          calls?: number
          day: string
        }
        Update: {
          calls?: number
          day?: string
        }
        Relationships: []
      }
      api_rate_limits: {
        Row: {
          endpoint: string
          id: string
          request_count: number
          user_id: string
          window_start: string
        }
        Insert: {
          endpoint: string
          id?: string
          request_count?: number
          user_id: string
          window_start?: string
        }
        Update: {
          endpoint?: string
          id?: string
          request_count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      body_measurements: {
        Row: {
          body_fat_percentage: number | null
          created_at: string | null
          id: string
          measured_at: string | null
          measurements: Json | null
          notes: string | null
          user_id: string
          weight: number | null
        }
        Insert: {
          body_fat_percentage?: number | null
          created_at?: string | null
          id?: string
          measured_at?: string | null
          measurements?: Json | null
          notes?: string | null
          user_id: string
          weight?: number | null
        }
        Update: {
          body_fat_percentage?: number | null
          created_at?: string | null
          id?: string
          measured_at?: string | null
          measurements?: Json | null
          notes?: string | null
          user_id?: string
          weight?: number | null
        }
        Relationships: []
      }
      challenge_participants: {
        Row: {
          challenge_id: string | null
          completed_at: string | null
          current_progress: number | null
          id: string
          joined_at: string | null
          reward_claimed_at: string | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          challenge_id?: string | null
          completed_at?: string | null
          current_progress?: number | null
          id?: string
          joined_at?: string | null
          reward_claimed_at?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          challenge_id?: string | null
          completed_at?: string | null
          current_progress?: number | null
          id?: string
          joined_at?: string | null
          reward_claimed_at?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "challenge_participants_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          challenge_type: string
          created_at: string | null
          creator_id: string | null
          description: string | null
          end_date: string
          id: string
          is_public: boolean | null
          kind: string
          min_app_version: string | null
          required_platform: string | null
          reward_per_user: number | null
          reward_pool: number | null
          reward_xp: number | null
          rewards_paid: number
          share_code: string | null
          start_date: string
          target_value: number
          title: string
        }
        Insert: {
          challenge_type: string
          created_at?: string | null
          creator_id?: string | null
          description?: string | null
          end_date: string
          id?: string
          is_public?: boolean | null
          kind?: string
          min_app_version?: string | null
          required_platform?: string | null
          reward_per_user?: number | null
          reward_pool?: number | null
          reward_xp?: number | null
          rewards_paid?: number
          share_code?: string | null
          start_date: string
          target_value: number
          title: string
        }
        Update: {
          challenge_type?: string
          created_at?: string | null
          creator_id?: string | null
          description?: string | null
          end_date?: string
          id?: string
          is_public?: boolean | null
          kind?: string
          min_app_version?: string | null
          required_platform?: string | null
          reward_per_user?: number | null
          reward_pool?: number | null
          reward_xp?: number | null
          rewards_paid?: number
          share_code?: string | null
          start_date?: string
          target_value?: number
          title?: string
        }
        Relationships: []
      }
      custom_workouts: {
        Row: {
          created_at: string | null
          description: string | null
          difficulty: string | null
          estimated_duration: number | null
          exercises: Json
          id: string
          name: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          difficulty?: string | null
          estimated_duration?: number | null
          exercises?: Json
          id?: string
          name: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          difficulty?: string | null
          estimated_duration?: number | null
          exercises?: Json
          id?: string
          name?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      exercise_media: {
        Row: {
          created_at: string | null
          difficulty: string | null
          exercise_name: string
          fitness_level: string | null
          gif_url: string | null
          id: string
          image_url: string | null
          muscle_group: string | null
          thumbnail_url: string | null
          youtube_video_id: string | null
        }
        Insert: {
          created_at?: string | null
          difficulty?: string | null
          exercise_name: string
          fitness_level?: string | null
          gif_url?: string | null
          id?: string
          image_url?: string | null
          muscle_group?: string | null
          thumbnail_url?: string | null
          youtube_video_id?: string | null
        }
        Update: {
          created_at?: string | null
          difficulty?: string | null
          exercise_name?: string
          fitness_level?: string | null
          gif_url?: string | null
          id?: string
          image_url?: string | null
          muscle_group?: string | null
          thumbnail_url?: string | null
          youtube_video_id?: string | null
        }
        Relationships: []
      }
      food_logs: {
        Row: {
          calories: number
          carbs: number | null
          created_at: string | null
          fats: number | null
          fiber: number | null
          food_name: string
          id: string
          logged_at: string | null
          meal_type: string | null
          notes: string | null
          photo_url: string | null
          protein: number | null
          user_id: string
        }
        Insert: {
          calories: number
          carbs?: number | null
          created_at?: string | null
          fats?: number | null
          fiber?: number | null
          food_name: string
          id?: string
          logged_at?: string | null
          meal_type?: string | null
          notes?: string | null
          photo_url?: string | null
          protein?: number | null
          user_id: string
        }
        Update: {
          calories?: number
          carbs?: number | null
          created_at?: string | null
          fats?: number | null
          fiber?: number | null
          food_name?: string
          id?: string
          logged_at?: string | null
          meal_type?: string | null
          notes?: string | null
          photo_url?: string | null
          protein?: number | null
          user_id?: string
        }
        Relationships: []
      }
      friends: {
        Row: {
          created_at: string | null
          friend_id: string
          id: string
          status: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          friend_id: string
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          friend_id?: string
          id?: string
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          audio_coaching_enabled: boolean | null
          auto_adjust_difficulty: boolean | null
          avatar_url: string | null
          created_at: string | null
          daily_calorie_goal: number | null
          default_rest_time: number | null
          display_name: string | null
          equipment: string[] | null
          fitness_level: string | null
          gender: string | null
          goals: string[] | null
          id: string
          onboarding_completed: boolean | null
          preferred_days: number[] | null
          recovery_bias: boolean | null
          starting_rank_preference: string | null
          timezone: string | null
          tutorial_completed: boolean | null
          user_id: string
          workout_goal: string | null
          workout_location: string | null
        }
        Insert: {
          audio_coaching_enabled?: boolean | null
          auto_adjust_difficulty?: boolean | null
          avatar_url?: string | null
          created_at?: string | null
          daily_calorie_goal?: number | null
          default_rest_time?: number | null
          display_name?: string | null
          equipment?: string[] | null
          fitness_level?: string | null
          gender?: string | null
          goals?: string[] | null
          id?: string
          onboarding_completed?: boolean | null
          preferred_days?: number[] | null
          recovery_bias?: boolean | null
          starting_rank_preference?: string | null
          timezone?: string | null
          tutorial_completed?: boolean | null
          user_id: string
          workout_goal?: string | null
          workout_location?: string | null
        }
        Update: {
          audio_coaching_enabled?: boolean | null
          auto_adjust_difficulty?: boolean | null
          avatar_url?: string | null
          created_at?: string | null
          daily_calorie_goal?: number | null
          default_rest_time?: number | null
          display_name?: string | null
          equipment?: string[] | null
          fitness_level?: string | null
          gender?: string | null
          goals?: string[] | null
          id?: string
          onboarding_completed?: boolean | null
          preferred_days?: number[] | null
          recovery_bias?: boolean | null
          starting_rank_preference?: string | null
          timezone?: string | null
          tutorial_completed?: boolean | null
          user_id?: string
          workout_goal?: string | null
          workout_location?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          app_version: string | null
          auth: string | null
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string | null
          platform: string
          update_notified_for: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          app_version?: string | null
          auth?: string | null
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh?: string | null
          platform?: string
          update_notified_for?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          app_version?: string | null
          auth?: string | null
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string | null
          platform?: string
          update_notified_for?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rivalries: {
        Row: {
          created_at: string
          rival_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          rival_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          rival_id?: string
          user_id?: string
        }
        Relationships: []
      }
      season_results: {
        Row: {
          division: string
          rank: number
          reward_xp: number
          season_id: string
          season_xp: number
          title: string | null
          user_id: string
          workouts: number
        }
        Insert: {
          division: string
          rank: number
          reward_xp?: number
          season_id: string
          season_xp: number
          title?: string | null
          user_id: string
          workouts: number
        }
        Update: {
          division?: string
          rank?: number
          reward_xp?: number
          season_id?: string
          season_xp?: number
          title?: string | null
          user_id?: string
          workouts?: number
        }
        Relationships: [
          {
            foreignKeyName: "season_results_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          ends_at: string
          finalized_at: string | null
          id: string
          starts_at: string
        }
        Insert: {
          ends_at: string
          finalized_at?: string | null
          id: string
          starts_at: string
        }
        Update: {
          ends_at?: string
          finalized_at?: string | null
          id?: string
          starts_at?: string
        }
        Relationships: []
      }
      set_logs: {
        Row: {
          created_at: string
          exercise_name: string
          id: string
          reps: number
          set_number: number
          user_id: string
          weight_kg: number | null
          workout_id: string | null
        }
        Insert: {
          created_at?: string
          exercise_name: string
          id?: string
          reps: number
          set_number: number
          user_id: string
          weight_kg?: number | null
          workout_id?: string | null
        }
        Update: {
          created_at?: string
          exercise_name?: string
          id?: string
          reps?: number
          set_number?: number
          user_id?: string
          weight_kg?: number | null
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "set_logs_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_workouts: {
        Row: {
          created_at: string | null
          duration_seconds: number | null
          exercises_completed: number | null
          expires_at: string | null
          id: string
          message: string | null
          share_code: string
          user_id: string
          workout_history_id: string | null
          workout_title: string | null
          xp_earned: number | null
        }
        Insert: {
          created_at?: string | null
          duration_seconds?: number | null
          exercises_completed?: number | null
          expires_at?: string | null
          id?: string
          message?: string | null
          share_code: string
          user_id: string
          workout_history_id?: string | null
          workout_title?: string | null
          xp_earned?: number | null
        }
        Update: {
          created_at?: string | null
          duration_seconds?: number | null
          exercises_completed?: number | null
          expires_at?: string | null
          id?: string
          message?: string | null
          share_code?: string
          user_id?: string
          workout_history_id?: string | null
          workout_title?: string | null
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shared_workouts_workout_history_id_fkey"
            columns: ["workout_history_id"]
            isOneToOne: false
            referencedRelation: "workout_history"
            referencedColumns: ["id"]
          },
        ]
      }
      sss_grants: {
        Row: {
          action: string
          created_at: string
          granted_by: string
          id: string
          reason: string | null
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string
          granted_by: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          granted_by?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_achievements: {
        Row: {
          achievement_id: string
          id: string
          unlocked_at: string | null
          user_id: string
        }
        Insert: {
          achievement_id: string
          id?: string
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          achievement_id?: string
          id?: string
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_app_versions: {
        Row: {
          app_version: string
          platform: string
          updated_at: string
          user_id: string
        }
        Insert: {
          app_version: string
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_progression: {
        Row: {
          current_level: number | null
          special_rank: string | null
          total_xp: number | null
          user_id: string
          xp_to_next_level: number | null
        }
        Insert: {
          current_level?: number | null
          special_rank?: string | null
          total_xp?: number | null
          user_id: string
          xp_to_next_level?: number | null
        }
        Update: {
          current_level?: number | null
          special_rank?: string | null
          total_xp?: number | null
          user_id?: string
          xp_to_next_level?: number | null
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          current_streak: number | null
          freezes: number
          last_workout_date: string | null
          longest_streak: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          current_streak?: number | null
          freezes?: number
          last_workout_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          current_streak?: number | null
          freezes?: number
          last_workout_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      workout_history: {
        Row: {
          completed_at: string | null
          duration_seconds: number | null
          exercises_completed: number | null
          id: string
          time_slot: string | null
          total_exercises: number | null
          user_id: string
          workout_id: string | null
          xp_earned: number | null
        }
        Insert: {
          completed_at?: string | null
          duration_seconds?: number | null
          exercises_completed?: number | null
          id?: string
          time_slot?: string | null
          total_exercises?: number | null
          user_id: string
          workout_id?: string | null
          xp_earned?: number | null
        }
        Update: {
          completed_at?: string | null
          duration_seconds?: number | null
          exercises_completed?: number | null
          id?: string
          time_slot?: string | null
          total_exercises?: number | null
          user_id?: string
          workout_id?: string | null
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_history_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sessions: {
        Row: {
          started_at: string
          user_id: string
          workout_id: string
        }
        Insert: {
          started_at?: string
          user_id: string
          workout_id: string
        }
        Update: {
          started_at?: string
          user_id?: string
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: true
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      workouts: {
        Row: {
          created_at: string | null
          description: string | null
          difficulty: string | null
          duration_minutes: number | null
          exercises: Json
          id: string
          is_completed: boolean | null
          scheduled_for: string
          time_slot: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          exercises: Json
          id?: string
          is_completed?: boolean | null
          scheduled_for: string
          time_slot?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          exercises?: Json
          id?: string
          is_completed?: boolean | null
          scheduled_for?: string
          time_slot?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      xp_award_log: {
        Row: {
          amount: number
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          fitness_level: string | null
          goals: string[] | null
          user_id: string | null
          workout_goal: string | null
        }
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          fitness_level?: string | null
          goals?: string[] | null
          user_id?: string | null
          workout_goal?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          fitness_level?: string | null
          goals?: string[] | null
          user_id?: string | null
          workout_goal?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_create_gate: {
        Args: {
          p_days: number
          p_description: string
          p_kind: string
          p_min_version?: string
          p_platform?: string
          p_public: boolean
          p_reward_per_user?: number
          p_reward_pool?: number
          p_target: number
          p_title: string
        }
        Returns: string
      }
      admin_end_gate: { Args: { p_challenge_id: string }; Returns: undefined }
      admin_list_gates: { Args: never; Returns: Json }
      ai_budget_refund: { Args: never; Returns: undefined }
      ai_budget_take: { Args: { p_cap: number }; Returns: boolean }
      am_i_admin: { Args: never; Returns: boolean }
      award_xp: {
        Args: { p_user_id: string; p_xp_amount: number }
        Returns: {
          leveled_up: boolean
          new_level: number
          new_total_xp: number
          xp_to_next: number
        }[]
      }
      check_ss_eligibility: { Args: never; Returns: Json }
      claim_challenge_reward: {
        Args: { p_challenge_id: string }
        Returns: Json
      }
      claim_update_reward: { Args: { p_challenge_id: string }; Returns: Json }
      complete_workout: {
        Args: { p_local_date: string; p_workout_id: string }
        Returns: Json
      }
      delete_account_data: { Args: { p_user_id: string }; Returns: undefined }
      display_name_available: { Args: { p_name: string }; Returns: boolean }
      export_my_data: { Args: never; Returns: Json }
      finalize_season: { Args: { p_season_id: string }; Returns: string }
      gate_details: { Args: { p_challenge_id: string }; Returns: Json }
      gate_reward_for: {
        Args: { p_target: number; p_type: string }
        Returns: number
      }
      get_shared_workout: { Args: { p_share_code: string }; Returns: Json }
      leaderboard_workout_stats: {
        Args: { p_user_ids: string[]; p_week_start: string }
        Returns: {
          user_id: string
          weekly_xp: number
          workout_count: number
        }[]
      }
      level_for_xp: { Args: { p_xp: number }; Returns: number }
      my_update_reward_status: { Args: never; Returns: Json }
      report_app_version: {
        Args: { p_platform: string; p_version: string }
        Returns: undefined
      }
      rival_status: { Args: { p_week_start: string }; Returns: Json }
      season_leaderboard: {
        Args: { p_division?: string; p_limit?: number }
        Returns: {
          avatar_url: string
          current_level: number
          current_streak: number
          display_name: string
          goals: string[]
          is_me: boolean
          rank: number
          season_xp: number
          special_rank: string
          user_id: string
          workout_goal: string
          workouts: number
        }[]
      }
      semver_cmp: { Args: { a: string; b: string }; Returns: number }
      start_workout: { Args: { p_workout_id: string }; Returns: string }
      weekly_report: {
        Args: { p_tz?: string; p_week_start: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
