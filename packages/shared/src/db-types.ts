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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          criteria_kind: string
          household_id: string | null
          icon: string | null
          id: string
          name: string
          parent_id: string | null
          slug: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criteria_kind?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          sort?: number
        }
        Update: {
          created_at?: string
          criteria_kind?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      digests: {
        Row: {
          created_at: string
          id: string
          item_count: number
          period_end: string
          period_start: string
          profile_id: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_count?: number
          period_end: string
          period_start: string
          profile_id: string
          sent_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_count?: number
          period_end?: string
          period_start?: string
          profile_id?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "digests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          default_cep: string
          default_city: string
          id: string
          name: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_cep?: string
          default_city?: string
          id?: string
          name: string
          timezone?: string
        }
        Update: {
          created_at?: string
          default_cep?: string
          default_city?: string
          id?: string
          name?: string
          timezone?: string
        }
        Relationships: []
      }
      invites: {
        Row: {
          accepted_at: string | null
          code: string
          created_at: string
          created_by: string | null
          email: string | null
          expires_at: string
          household_id: string
          id: string
          profile_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string
          household_id: string
          id?: string
          profile_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string
          household_id?: string
          id?: string
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      llm_usage: {
        Row: {
          cost_usd: number
          created_at: string
          id: number
          input_tokens: number
          model: string
          output_tokens: number
          purpose: string
          ref: string | null
        }
        ComputedFields: never
        Insert: {
          cost_usd: number
          created_at?: string
          id?: never
          input_tokens: number
          model: string
          output_tokens: number
          purpose: string
          ref?: string | null
        }
        Update: {
          cost_usd?: number
          created_at?: string
          id?: never
          input_tokens?: number
          model?: string
          output_tokens?: number
          purpose?: string
          ref?: string | null
        }
        Relationships: []
      }
      login_transfers: {
        Row: {
          code_hash: string
          created_at: string
          expires_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          expires_at?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          expires_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      match_feedback: {
        Row: {
          less_reason: string | null
          match_id: string
          profile_id: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          less_reason?: string | null
          match_id: string
          profile_id: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          less_reason?: string | null
          match_id?: string
          profile_id?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_feedback_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_feedback_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "v_feed"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "match_feedback_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          breakdown: NonNullable<Json>
          created_at: string
          criteria_failed: string[]
          criteria_met: string[]
          criteria_results: NonNullable<Json>
          household_id: string
          id: string
          last_alert_at: string | null
          last_alert_price: number | null
          offer_id: string
          passed: boolean
          reason: string
          score: number
          total_cost: number | null
          updated_at: string
          urgent: boolean
          watch_id: string
        }
        ComputedFields: never
        Insert: {
          breakdown?: NonNullable<Json>
          created_at?: string
          criteria_failed?: string[]
          criteria_met?: string[]
          criteria_results?: NonNullable<Json>
          household_id: string
          id?: string
          last_alert_at?: string | null
          last_alert_price?: number | null
          offer_id: string
          passed: boolean
          reason: string
          score: number
          total_cost?: number | null
          updated_at?: string
          urgent?: boolean
          watch_id: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          created_at?: string
          criteria_failed?: string[]
          criteria_met?: string[]
          criteria_results?: NonNullable<Json>
          household_id?: string
          id?: string
          last_alert_at?: string | null
          last_alert_price?: number | null
          offer_id?: string
          passed?: boolean
          reason?: string
          score?: number
          total_cost?: number | null
          updated_at?: string
          urgent?: boolean
          watch_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_watch_id_fkey"
            columns: ["watch_id"]
            isOneToOne: false
            referencedRelation: "watches"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          allow_urgent_in_quiet: boolean
          daily_limit: number | null
          digest_every_hours: number
          digest_time: string
          enabled: boolean
          lockscreen_details: boolean
          mode: Database["public"]["Enums"]["notify_mode"]
          muted_category_ids: string[]
          profile_id: string
          quiet_enabled: boolean
          quiet_end: string | null
          quiet_start: string | null
          telegram_chat_id: string | null
          threshold_adjust: number
          updated_at: string
          urgent_daily_limit: number
          watch_overrides: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          allow_urgent_in_quiet?: boolean
          daily_limit?: number | null
          digest_every_hours?: number
          digest_time?: string
          enabled?: boolean
          lockscreen_details?: boolean
          mode?: Database["public"]["Enums"]["notify_mode"]
          muted_category_ids?: string[]
          profile_id: string
          quiet_enabled?: boolean
          quiet_end?: string | null
          quiet_start?: string | null
          telegram_chat_id?: string | null
          threshold_adjust?: number
          updated_at?: string
          urgent_daily_limit?: number
          watch_overrides?: NonNullable<Json>
        }
        Update: {
          allow_urgent_in_quiet?: boolean
          daily_limit?: number | null
          digest_every_hours?: number
          digest_time?: string
          enabled?: boolean
          lockscreen_details?: boolean
          mode?: Database["public"]["Enums"]["notify_mode"]
          muted_category_ids?: string[]
          profile_id?: string
          quiet_enabled?: boolean
          quiet_end?: string | null
          quiet_start?: string | null
          telegram_chat_id?: string | null
          threshold_adjust?: number
          updated_at?: string
          urgent_daily_limit?: number
          watch_overrides?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          deliveries: NonNullable<Json>
          digest_due_at: string | null
          digest_id: string | null
          error: string | null
          feedback: Database["public"]["Enums"]["feedback_value"] | null
          feedback_at: string | null
          id: string
          image_url: string | null
          kind: Database["public"]["Enums"]["notification_kind"]
          match_id: string | null
          opened_at: string | null
          profile_id: string
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          tag: string | null
          title: string
          urgent: boolean
          url: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deliveries?: NonNullable<Json>
          digest_due_at?: string | null
          digest_id?: string | null
          error?: string | null
          feedback?: Database["public"]["Enums"]["feedback_value"] | null
          feedback_at?: string | null
          id?: string
          image_url?: string | null
          kind?: Database["public"]["Enums"]["notification_kind"]
          match_id?: string | null
          opened_at?: string | null
          profile_id: string
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          tag?: string | null
          title: string
          urgent?: boolean
          url: string
        }
        Update: {
          body?: string
          created_at?: string
          deliveries?: NonNullable<Json>
          digest_due_at?: string | null
          digest_id?: string | null
          error?: string | null
          feedback?: Database["public"]["Enums"]["feedback_value"] | null
          feedback_at?: string | null
          id?: string
          image_url?: string | null
          kind?: Database["public"]["Enums"]["notification_kind"]
          match_id?: string | null
          opened_at?: string | null
          profile_id?: string
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          tag?: string | null
          title?: string
          urgent?: boolean
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_digest_id_fkey"
            columns: ["digest_id"]
            isOneToOne: false
            referencedRelation: "digests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "v_feed"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          attributes: NonNullable<Json>
          brand: string | null
          canonical_url: string | null
          cashback_pct: number | null
          community: Json | null
          condition: Database["public"]["Enums"]["offer_condition"]
          coupon_code: string | null
          coupon_value: number | null
          delivery_days: number | null
          ean: string | null
          expires_at: string | null
          external_id: string
          first_seen_at: string
          flash: boolean
          id: string
          image_url: string | null
          in_stock: boolean | null
          installment_price: number | null
          installments: number | null
          installments_interest_free: boolean | null
          last_price_change_at: string | null
          last_seen_at: string
          list_price: number | null
          local_store: boolean
          model: string | null
          price: number
          product_group_id: string | null
          rating: number | null
          review_count: number | null
          seller: string | null
          seller_official: boolean | null
          seller_reputation: number | null
          shipping_cost: number | null
          site_id: string | null
          source: string
          store: string | null
          store_pickup: boolean | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          brand?: string | null
          canonical_url?: string | null
          cashback_pct?: number | null
          community?: Json | null
          condition?: Database["public"]["Enums"]["offer_condition"]
          coupon_code?: string | null
          coupon_value?: number | null
          delivery_days?: number | null
          ean?: string | null
          expires_at?: string | null
          external_id: string
          first_seen_at?: string
          flash?: boolean
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          installment_price?: number | null
          installments?: number | null
          installments_interest_free?: boolean | null
          last_price_change_at?: string | null
          last_seen_at?: string
          list_price?: number | null
          local_store?: boolean
          model?: string | null
          price: number
          product_group_id?: string | null
          rating?: number | null
          review_count?: number | null
          seller?: string | null
          seller_official?: boolean | null
          seller_reputation?: number | null
          shipping_cost?: number | null
          site_id?: string | null
          source: string
          store?: string | null
          store_pickup?: boolean | null
          title: string
          url: string
        }
        Update: {
          attributes?: NonNullable<Json>
          brand?: string | null
          canonical_url?: string | null
          cashback_pct?: number | null
          community?: Json | null
          condition?: Database["public"]["Enums"]["offer_condition"]
          coupon_code?: string | null
          coupon_value?: number | null
          delivery_days?: number | null
          ean?: string | null
          expires_at?: string | null
          external_id?: string
          first_seen_at?: string
          flash?: boolean
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          installment_price?: number | null
          installments?: number | null
          installments_interest_free?: boolean | null
          last_price_change_at?: string | null
          last_seen_at?: string
          list_price?: number | null
          local_store?: boolean
          model?: string | null
          price?: number
          product_group_id?: string | null
          rating?: number | null
          review_count?: number | null
          seller?: string | null
          seller_official?: boolean | null
          seller_reputation?: number | null
          shipping_cost?: number | null
          site_id?: string | null
          source?: string
          store?: string | null
          store_pickup?: boolean | null
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_product_group_id_fkey"
            columns: ["product_group_id"]
            isOneToOne: false
            referencedRelation: "product_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          id: number
          list_price: number | null
          observed_at: string
          offer_id: string
          price: number
          product_group_id: string | null
          total_cost: number | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          list_price?: number | null
          observed_at?: string
          offer_id: string
          price: number
          product_group_id?: string | null
          total_cost?: number | null
        }
        Update: {
          id?: never
          list_price?: number | null
          observed_at?: string
          offer_id?: string
          price?: number
          product_group_id?: string | null
          total_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "price_history_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_product_group_id_fkey"
            columns: ["product_group_id"]
            isOneToOne: false
            referencedRelation: "product_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      product_groups: {
        Row: {
          brand: string | null
          canonical_title: string
          created_at: string
          ean: string | null
          id: string
          match_key: string | null
          model: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          canonical_title: string
          created_at?: string
          ean?: string | null
          id?: string
          match_key?: string | null
          model?: string | null
        }
        Update: {
          brand?: string | null
          canonical_title?: string
          created_at?: string
          ean?: string | null
          id?: string
          match_key?: string | null
          model?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          color: string
          created_at: string
          email: string | null
          household_id: string
          id: string
          name: string
          role: Database["public"]["Enums"]["profile_role"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          email?: string | null
          household_id: string
          id?: string
          name: string
          role?: Database["public"]["Enums"]["profile_role"]
          user_id?: string | null
        }
        Update: {
          color?: string
          created_at?: string
          email?: string | null
          household_id?: string
          id?: string
          name?: string
          role?: Database["public"]["Enums"]["profile_role"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          disabled_at: string | null
          endpoint: string
          failure_count: number
          id: string
          last_error: string | null
          last_error_at: string | null
          last_ok_at: string | null
          nickname: string | null
          p256dh: string
          platform: string
          profile_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          disabled_at?: string | null
          endpoint: string
          failure_count?: number
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          nickname?: string | null
          p256dh: string
          platform?: string
          profile_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          disabled_at?: string | null
          endpoint?: string
          failure_count?: number
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          nickname?: string | null
          p256dh?: string
          platform?: string
          profile_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quota_usage: {
        Row: {
          cost_usd: number
          limit_units: number | null
          limit_usd: number | null
          period: string
          provider: string
          units: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number
          limit_units?: number | null
          limit_usd?: number | null
          period: string
          provider: string
          units?: number
          updated_at?: string
        }
        Update: {
          cost_usd?: number
          limit_units?: number | null
          limit_usd?: number | null
          period?: string
          provider?: string
          units?: number
          updated_at?: string
        }
        Relationships: []
      }
      seen_items: {
        Row: {
          data: Json | null
          external_id: string
          seen_at: string
          source: string
        }
        ComputedFields: never
        Insert: {
          data?: Json | null
          external_id: string
          seen_at?: string
          source: string
        }
        Update: {
          data?: Json | null
          external_id?: string
          seen_at?: string
          source?: string
        }
        Relationships: []
      }
      site_tests: {
        Row: {
          created_at: string
          criteria_supported: string[]
          detected_name: string | null
          error: string | null
          fields: NonNullable<Json>
          fields_found: string[]
          finished_at: string | null
          household_id: string | null
          id: string
          preview: NonNullable<Json>
          requested_by: string | null
          site_id: string | null
          stage: string
          status: Database["public"]["Enums"]["site_test_status"]
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criteria_supported?: string[]
          detected_name?: string | null
          error?: string | null
          fields?: NonNullable<Json>
          fields_found?: string[]
          finished_at?: string | null
          household_id?: string | null
          id?: string
          preview?: NonNullable<Json>
          requested_by?: string | null
          site_id?: string | null
          stage?: string
          status?: Database["public"]["Enums"]["site_test_status"]
          url: string
        }
        Update: {
          created_at?: string
          criteria_supported?: string[]
          detected_name?: string | null
          error?: string | null
          fields?: NonNullable<Json>
          fields_found?: string[]
          finished_at?: string | null
          household_id?: string | null
          id?: string
          preview?: NonNullable<Json>
          requested_by?: string | null
          site_id?: string | null
          stage?: string
          status?: Database["public"]["Enums"]["site_test_status"]
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_tests_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_tests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_tests_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          adapter: string
          added_by: string | null
          alternative: string | null
          category_slugs: string[]
          config: NonNullable<Json>
          created_at: string
          domain: string
          health: Database["public"]["Enums"]["health_status"]
          household_id: string | null
          id: string
          name: string
          recipe: Json | null
          status_reason: string | null
          support_status: Database["public"]["Enums"]["support_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adapter?: string
          added_by?: string | null
          alternative?: string | null
          category_slugs?: string[]
          config?: NonNullable<Json>
          created_at?: string
          domain: string
          health?: Database["public"]["Enums"]["health_status"]
          household_id?: string | null
          id?: string
          name: string
          recipe?: Json | null
          status_reason?: string | null
          support_status?: Database["public"]["Enums"]["support_status"]
          updated_at?: string
        }
        Update: {
          adapter?: string
          added_by?: string | null
          alternative?: string | null
          category_slugs?: string[]
          config?: NonNullable<Json>
          created_at?: string
          domain?: string
          health?: Database["public"]["Enums"]["health_status"]
          household_id?: string | null
          id?: string
          name?: string
          recipe?: Json | null
          status_reason?: string | null
          support_status?: Database["public"]["Enums"]["support_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sites_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      source_health: {
        Row: {
          alerted_at: string | null
          cadence_minutes: number
          consecutive_failures: number
          essential: boolean
          last_error: string | null
          last_error_at: string | null
          last_ok_at: string | null
          next_due_at: string
          recovered_at: string | null
          source: string
          status: Database["public"]["Enums"]["health_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          cadence_minutes?: number
          consecutive_failures?: number
          essential?: boolean
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          next_due_at?: string
          recovered_at?: string | null
          source: string
          status?: Database["public"]["Enums"]["health_status"]
          updated_at?: string
        }
        Update: {
          alerted_at?: string | null
          cadence_minutes?: number
          consecutive_failures?: number
          essential?: boolean
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          next_due_at?: string
          recovered_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["health_status"]
          updated_at?: string
        }
        Relationships: []
      }
      source_runs: {
        Row: {
          duration_ms: number | null
          error: string | null
          finished_at: string | null
          id: number
          items: number
          new_offers: number
          ok: boolean | null
          source: string
          started_at: string
          tick_id: string | null
          watch_id: string | null
        }
        ComputedFields: never
        Insert: {
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: never
          items?: number
          new_offers?: number
          ok?: boolean | null
          source: string
          started_at?: string
          tick_id?: string | null
          watch_id?: string | null
        }
        Update: {
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: never
          items?: number
          new_offers?: number
          ok?: boolean | null
          source?: string
          started_at?: string
          tick_id?: string | null
          watch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "source_runs_tick_id_fkey"
            columns: ["tick_id"]
            isOneToOne: false
            referencedRelation: "ticks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_runs_watch_id_fkey"
            columns: ["watch_id"]
            isOneToOne: false
            referencedRelation: "watches"
            referencedColumns: ["id"]
          },
        ]
      }
      threshold_adjustments: {
        Row: {
          created_at: string
          delta: number
          id: number
          new_value: number
          notification_id: string | null
          profile_id: string
          reason: string
          watch_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: never
          new_value: number
          notification_id?: string | null
          profile_id: string
          reason: string
          watch_id?: string | null
        }
        Update: {
          created_at?: string
          delta?: number
          id?: never
          new_value?: number
          notification_id?: string | null
          profile_id?: string
          reason?: string
          watch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "threshold_adjustments_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threshold_adjustments_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "v_feed"
            referencedColumns: ["notification_id"]
          },
          {
            foreignKeyName: "threshold_adjustments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threshold_adjustments_watch_id_fkey"
            columns: ["watch_id"]
            isOneToOne: false
            referencedRelation: "watches"
            referencedColumns: ["id"]
          },
        ]
      }
      ticks: {
        Row: {
          billed_minutes: number | null
          duration_ms: number | null
          error: string | null
          finished_at: string | null
          id: string
          started_at: string
          summary: NonNullable<Json>
          trigger: string
        }
        ComputedFields: never
        Insert: {
          billed_minutes?: number | null
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          started_at?: string
          summary?: NonNullable<Json>
          trigger: string
        }
        Update: {
          billed_minutes?: number | null
          duration_ms?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          started_at?: string
          summary?: NonNullable<Json>
          trigger?: string
        }
        Relationships: []
      }
      watches: {
        Row: {
          active: boolean
          archived_at: string | null
          baseline_until: string | null
          brands_exclude: string[]
          brands_include: string[]
          cadence_minutes: number
          category_id: string | null
          cooldown_minutes: number
          created_at: string
          created_by: string | null
          criteria: NonNullable<Json>
          daily_limit: number | null
          daily_time: string | null
          description: string | null
          ean: string | null
          frequency: string
          household_id: string
          id: string
          interval_hours: number | null
          keywords: string[]
          last_checked_at: string | null
          next_due_at: string
          owner_profile_id: string | null
          paused_until: string | null
          priority: number
          product_url: string | null
          query_text: string | null
          recipient_profile_ids: string[]
          sensitivity: Database["public"]["Enums"]["sensitivity"]
          site_ids: string[]
          subcategory_id: string | null
          terms_exclude: string[]
          threshold_adjust: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          archived_at?: string | null
          baseline_until?: string | null
          brands_exclude?: string[]
          brands_include?: string[]
          cadence_minutes?: number
          category_id?: string | null
          cooldown_minutes?: number
          created_at?: string
          created_by?: string | null
          criteria?: NonNullable<Json>
          daily_limit?: number | null
          daily_time?: string | null
          description?: string | null
          ean?: string | null
          frequency?: string
          household_id: string
          id?: string
          interval_hours?: number | null
          keywords?: string[]
          last_checked_at?: string | null
          next_due_at?: string
          owner_profile_id?: string | null
          paused_until?: string | null
          priority?: number
          product_url?: string | null
          query_text?: string | null
          recipient_profile_ids?: string[]
          sensitivity?: Database["public"]["Enums"]["sensitivity"]
          site_ids?: string[]
          subcategory_id?: string | null
          terms_exclude?: string[]
          threshold_adjust?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          baseline_until?: string | null
          brands_exclude?: string[]
          brands_include?: string[]
          cadence_minutes?: number
          category_id?: string | null
          cooldown_minutes?: number
          created_at?: string
          created_by?: string | null
          criteria?: NonNullable<Json>
          daily_limit?: number | null
          daily_time?: string | null
          description?: string | null
          ean?: string | null
          frequency?: string
          household_id?: string
          id?: string
          interval_hours?: number | null
          keywords?: string[]
          last_checked_at?: string | null
          next_due_at?: string
          owner_profile_id?: string | null
          paused_until?: string | null
          priority?: number
          product_url?: string | null
          query_text?: string | null
          recipient_profile_ids?: string[]
          sensitivity?: Database["public"]["Enums"]["sensitivity"]
          site_ids?: string[]
          subcategory_id?: string | null
          terms_exclude?: string[]
          threshold_adjust?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "watches_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watches_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watches_owner_profile_id_fkey"
            columns: ["owner_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watches_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_feed: {
        Row: {
          category_id: string | null
          created_at: string | null
          criteria_failed: string[] | null
          criteria_met: string[] | null
          expires_at: string | null
          feedback: Database["public"]["Enums"]["feedback_value"] | null
          flash: boolean | null
          image_url: string | null
          list_price: number | null
          local_store: boolean | null
          match_id: string | null
          notification_id: string | null
          notification_status:
            | Database["public"]["Enums"]["notification_status"]
            | null
          offer_id: string | null
          price: number | null
          product_group_id: string | null
          reason: string | null
          score: number | null
          source: string | null
          store: string | null
          title: string | null
          total_cost: number | null
          updated_at: string | null
          urgent: boolean | null
          url: string | null
          watch_id: string | null
          watch_title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "matches_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_watch_id_fkey"
            columns: ["watch_id"]
            isOneToOne: false
            referencedRelation: "watches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_product_group_id_fkey"
            columns: ["product_group_id"]
            isOneToOne: false
            referencedRelation: "product_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watches_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      v_pending_invite: {
        Row: {
          email: string | null
          expires_at: string | null
          household_id: string | null
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          expires_at?: string | null
          household_id?: string | null
          sent_at?: string | null
        }
        Update: {
          email?: string | null
          expires_at?: string | null
          household_id?: string | null
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      v_quotas: {
        Row: {
          cost_usd: number | null
          limit_units: number | null
          limit_usd: number | null
          pct_units: number | null
          pct_usd: number | null
          period: string | null
          provider: string | null
          units: number | null
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number | null
          limit_units?: number | null
          limit_usd?: number | null
          pct_units?: never
          pct_usd?: never
          period?: string | null
          provider?: string | null
          units?: number | null
        }
        Update: {
          cost_usd?: number | null
          limit_units?: number | null
          limit_usd?: number | null
          pct_units?: never
          pct_usd?: never
          period?: string | null
          provider?: string | null
          units?: number | null
        }
        Relationships: []
      }
      v_source_health: {
        Row: {
          cadence_minutes: number | null
          consecutive_failures: number | null
          essential: boolean | null
          last_error: string | null
          last_error_at: string | null
          last_ok_at: string | null
          new_offers_24h: number | null
          next_due_at: string | null
          ok_24h: number | null
          runs_24h: number | null
          source: string | null
          status: Database["public"]["Enums"]["health_status"] | null
        }
        ComputedFields: never
        Insert: {
          cadence_minutes?: number | null
          consecutive_failures?: number | null
          essential?: boolean | null
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          new_offers_24h?: never
          next_due_at?: string | null
          ok_24h?: never
          runs_24h?: never
          source?: string | null
          status?: Database["public"]["Enums"]["health_status"] | null
        }
        Update: {
          cadence_minutes?: number | null
          consecutive_failures?: number | null
          essential?: boolean | null
          last_error?: string | null
          last_error_at?: string | null
          last_ok_at?: string | null
          new_offers_24h?: never
          next_due_at?: string | null
          ok_24h?: never
          runs_24h?: never
          source?: string | null
          status?: Database["public"]["Enums"]["health_status"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_invite: { Args: { p_code: string }; Returns: string }
      bootstrap_household: {
        Args: { p_code?: string; p_name?: string }
        Returns: string
      }
      cancel_invite: { Args: Record<PropertyKey, never>; Returns: undefined }
      cleanup_old_rows: { Args: Record<PropertyKey, never>; Returns: undefined }
      consume_login_transfer: { Args: { p_code: string }; Returns: string }
      copy_category_tree: { Args: { p_household: string }; Returns: undefined }
      create_invite: { Args: { p_email: string }; Returns: string }
      create_login_transfer: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_household_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      delete_category: {
        Args: { p_id: string; p_move_to?: string }
        Returns: undefined
      }
      dispatch_workflow: {
        Args: { p_inputs?: Json; p_workflow: string }
        Returns: number
      }
      get_digest: { Args: { p_digest_id: string }; Returns: Json }
      get_invite: { Args: { p_code: string }; Returns: Json }
      get_offer_detail: { Args: { p_offer_id: string }; Returns: Json }
      get_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_notification_opened: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      mute_watch_for_me: {
        Args: { p_muted: boolean; p_watch_id: string }
        Returns: undefined
      }
      pair_push_subscription: {
        Args: {
          p_auth: string
          p_code: string
          p_endpoint: string
          p_nickname?: string
          p_p256dh: string
          p_platform?: string
          p_user_agent?: string
        }
        Returns: string
      }
      partner_device_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      register_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_nickname?: string
          p_p256dh: string
          p_platform?: string
          p_user_agent?: string
        }
        Returns: string
      }
      request_site_test: {
        Args: { p_site_id?: string; p_url: string }
        Returns: string
      }
      request_source_check: { Args: { p_source: string }; Returns: undefined }
      set_match_feedback: {
        Args: { p_less_reason?: string; p_match_id: string; p_value: string }
        Returns: Json
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      submit_feedback: {
        Args: {
          p_notification_id: string
          p_value: Database["public"]["Enums"]["feedback_value"]
        }
        Returns: Json
      }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      feedback_value: "up" | "down" | "less"
      health_status: "ok" | "degraded" | "down" | "unknown"
      notification_kind: "match" | "digest" | "system" | "test"
      notification_status:
        | "queued"
        | "sent"
        | "grouped"
        | "opened"
        | "failed"
        | "suppressed"
      notify_mode: "instant" | "digest_hours" | "digest_daily" | "urgent_only"
      offer_condition: "new" | "used" | "refurbished" | "unknown"
      profile_role: "admin" | "member"
      sensitivity: "conservative" | "balanced" | "aggressive"
      site_test_status: "queued" | "running" | "ok" | "partial" | "failed"
      support_status: "supported" | "partial" | "experimental" | "unavailable"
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
  public: {
    Enums: {
      feedback_value: ["up", "down", "less"],
      health_status: ["ok", "degraded", "down", "unknown"],
      notification_kind: ["match", "digest", "system", "test"],
      notification_status: [
        "queued",
        "sent",
        "grouped",
        "opened",
        "failed",
        "suppressed",
      ],
      notify_mode: ["instant", "digest_hours", "digest_daily", "urgent_only"],
      offer_condition: ["new", "used", "refurbished", "unknown"],
      profile_role: ["admin", "member"],
      sensitivity: ["conservative", "balanced", "aggressive"],
      site_test_status: ["queued", "running", "ok", "partial", "failed"],
      support_status: ["supported", "partial", "experimental", "unavailable"],
    },
  },
} as const
