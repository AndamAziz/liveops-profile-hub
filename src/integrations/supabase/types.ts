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
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_settings: {
        Row: {
          battle_seconds: number
          booster_enabled: boolean
          singleton: boolean
          victory_seconds: number
        }
        ComputedFields: never
        Insert: {
          battle_seconds?: number
          booster_enabled?: boolean
          singleton?: boolean
          victory_seconds?: number
        }
        Update: {
          battle_seconds?: number
          booster_enabled?: boolean
          singleton?: boolean
          victory_seconds?: number
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coin_packages: {
        Row: {
          active: boolean
          coins: number
          created_at: string
          currency: string
          id: string
          name: string
          price_minor: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          coins: number
          created_at?: string
          currency: string
          id?: string
          name: string
          price_minor: number
        }
        Update: {
          active?: boolean
          coins?: number
          created_at?: string
          currency?: string
          id?: string
          name?: string
          price_minor?: number
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
          id?: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_id_fkey"
            columns: ["followed_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_transactions: {
        Row: {
          battle_id: string | null
          created_at: string
          gift_id: string
          id: string
          idempotency_key: string
          quantity: number
          recipient_id: string
          room_id: string
          sender_id: string
          total_coins: number
          unit_coin_cost: number
        }
        ComputedFields: never
        Insert: {
          battle_id?: string | null
          created_at?: string
          gift_id: string
          id?: string
          idempotency_key: string
          quantity: number
          recipient_id: string
          room_id: string
          sender_id: string
          total_coins: number
          unit_coin_cost: number
        }
        Update: {
          battle_id?: string | null
          created_at?: string
          gift_id?: string
          id?: string
          idempotency_key?: string
          quantity?: number
          recipient_id?: string
          room_id?: string
          sender_id?: string
          total_coins?: number
          unit_coin_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "gift_transactions_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "pk_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_transactions_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: false
            referencedRelation: "gifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_transactions_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_transactions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_transactions_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gifts: {
        Row: {
          active: boolean
          animation_type: string
          art_key: string
          coin_cost: number
          created_at: string
          id: string
          name: string
          rarity: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          animation_type?: string
          art_key?: string
          coin_cost: number
          created_at?: string
          id?: string
          name: string
          rarity?: string
        }
        Update: {
          active?: boolean
          animation_type?: string
          art_key?: string
          coin_cost?: number
          created_at?: string
          id?: string
          name?: string
          rarity?: string
        }
        Relationships: []
      }
      level_up_events: {
        Row: {
          created_at: string
          event_type: string
          gift_transaction_id: string
          id: string
          new_level: number
          previous_level: number
          total_coins_sent: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type?: string
          gift_transaction_id: string
          id?: string
          new_level: number
          previous_level: number
          total_coins_sent: number
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          gift_transaction_id?: string
          id?: string
          new_level?: number
          previous_level?: number
          total_coins_sent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_up_events_gift_transaction_id_fkey"
            columns: ["gift_transaction_id"]
            isOneToOne: false
            referencedRelation: "gift_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "level_up_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_events: {
        Row: {
          battle_id: string | null
          created_at: string
          event_type: string
          id: number
          payload: NonNullable<Json>
          room_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id?: string | null
          created_at?: string
          event_type: string
          id?: never
          payload?: NonNullable<Json>
          room_id: string
        }
        Update: {
          battle_id?: string | null
          created_at?: string
          event_type?: string
          id?: never
          payload?: NonNullable<Json>
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_events_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "pk_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      live_participants: {
        Row: {
          id: string
          joined_at: string
          left_at: string | null
          participant_role: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          left_at?: string | null
          participant_role: string
          room_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          left_at?: string | null
          participant_role?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rooms: {
        Row: {
          created_at: string
          ended_at: string | null
          host_id: string
          id: string
          started_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          host_id: string
          id?: string
          started_at?: string | null
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          host_id?: string
          id?: string
          started_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_rooms_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_viewer_sessions: {
        Row: {
          id: string
          joined_at: string
          last_seen_at: string
          left_at: string | null
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          room_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_viewer_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_viewer_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          expires_at: string | null
          id: string
          reason: string
          report_id: string | null
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason: string
          report_id?: string | null
          target_user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          reason?: string
          report_id?: string | null
          target_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_battles: {
        Row: {
          accepted_at: string | null
          battle_seconds: number
          booster_enabled: boolean
          created_at: string
          created_by: string
          ends_at: string | null
          finished_at: string | null
          id: string
          invitation_expires_at: string | null
          phase: string
          result: string | null
          starts_at: string | null
          status: string
          victory_ends_at: string | null
          victory_seconds: number
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          battle_seconds?: number
          booster_enabled?: boolean
          created_at?: string
          created_by: string
          ends_at?: string | null
          finished_at?: string | null
          id?: string
          invitation_expires_at?: string | null
          phase?: string
          result?: string | null
          starts_at?: string | null
          status?: string
          victory_ends_at?: string | null
          victory_seconds?: number
          winner_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          battle_seconds?: number
          booster_enabled?: boolean
          created_at?: string
          created_by?: string
          ends_at?: string | null
          finished_at?: string | null
          id?: string
          invitation_expires_at?: string | null
          phase?: string
          result?: string | null
          starts_at?: string | null
          status?: string
          victory_ends_at?: string | null
          victory_seconds?: number
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pk_battles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_battles_winner_id_fkey"
            columns: ["winner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_match_queue: {
        Row: {
          expires_at: string
          host_id: string
          queued_at: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          host_id: string
          queued_at?: string
          room_id: string
        }
        Update: {
          expires_at?: string
          host_id?: string
          queued_at?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_match_queue_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_match_queue_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_participants: {
        Row: {
          battle_id: string
          created_at: string
          id: string
          room_id: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          created_at?: string
          id?: string
          room_id: string
          score?: number
          user_id: string
        }
        Update: {
          battle_id?: string
          created_at?: string
          id?: string
          room_id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_participants_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "pk_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pk_score_events: {
        Row: {
          battle_id: string
          created_at: string
          gift_transaction_id: string
          id: string
          participant_id: string
          points: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          created_at?: string
          gift_transaction_id: string
          id?: string
          participant_id: string
          points: number
          user_id: string
        }
        Update: {
          battle_id?: string
          created_at?: string
          gift_transaction_id?: string
          id?: string
          participant_id?: string
          points?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pk_score_events_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "pk_battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_score_events_gift_transaction_id_fkey"
            columns: ["gift_transaction_id"]
            isOneToOne: true
            referencedRelation: "gift_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_score_events_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "pk_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pk_score_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          created_at: string
          display_name: string
          id: string
          level: number | null
          total_coins_sent: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id: string
          level?: never
          total_coins_sent?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id?: string
          level?: never
          total_coins_sent?: number
        }
        Relationships: []
      }
      purchases: {
        Row: {
          amount_minor: number
          coin_package_id: string
          coins: number
          created_at: string
          currency: string
          id: string
          provider: string
          provider_reference: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          coin_package_id: string
          coins: number
          created_at?: string
          currency: string
          id?: string
          provider: string
          provider_reference?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          coin_package_id?: string
          coins?: number
          created_at?: string
          currency?: string
          id?: string
          provider?: string
          provider_reference?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_coin_package_id_fkey"
            columns: ["coin_package_id"]
            isOneToOne: false
            referencedRelation: "coin_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string
          id: string
          reason: string
          reported_user_id: string | null
          reporter_id: string
          room_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          room_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          room_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_ledger: {
        Row: {
          balance_after: number
          created_at: string
          delta: number
          gift_transaction_id: string | null
          id: string
          reason: string
          user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          created_at?: string
          delta: number
          gift_transaction_id?: string | null
          id?: string
          reason: string
          user_id: string
          wallet_id: string
        }
        Update: {
          balance_after?: number
          created_at?: string
          delta?: number
          gift_transaction_id?: string | null
          id?: string
          reason?: string
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_ledger_gift_transaction_id_fkey"
            columns: ["gift_transaction_id"]
            isOneToOne: false
            referencedRelation: "gift_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_ledger_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          id: string
          test_coins_claimed: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          id?: string
          test_coins_claimed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          id?: string
          test_coins_claimed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assert_pk_host: {
        Args: { _actor: string; _room: string }
        Returns: undefined
      }
      battle_snapshot: {
        Args: { _actor: string; _battle: string }
        Returns: Json
      }
      can_access_live_room: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      claim_test_coins: { Args: { _actor: string }; Returns: number }
      clear_battle_jobs: { Args: { _battle: string }; Returns: undefined }
      create_live_room: {
        Args: { _actor: string; _title: string }
        Returns: string
      }
      create_pk_battle: {
        Args: {
          _actor: string
          _duration?: number
          _room_a: string
          _room_b: string
        }
        Returns: string
      }
      emit_battle_event: {
        Args: { _battle: string; _event: string }
        Returns: undefined
      }
      finish_pk_battle: {
        Args: { _actor?: string; _battle_id: string; _stop?: boolean }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      host_battle_inbox: { Args: { _actor: string }; Returns: Json }
      is_live_banned: { Args: { _user_id: string }; Returns: boolean }
      level_badge: { Args: { level: number }; Returns: string }
      level_for_coins: { Args: { coins: number }; Returns: number }
      live_room_action: {
        Args: { _action: string; _actor: string; _body?: string; _room: string }
        Returns: string
      }
      live_snapshot: { Args: { _actor: string; _room: string }; Returns: Json }
      live_topic_allowed: { Args: { _topic: string }; Returns: boolean }
      live_viewer_counts: { Args: { _rooms: string[] }; Returns: Json }
      moderate_live_user: {
        Args: {
          _action: string
          _actor: string
          _minutes?: number
          _reason: string
          _target: string
        }
        Returns: string
      }
      pk_host_action: {
        Args: {
          _action: string
          _actor: string
          _battle?: string
          _room?: string
          _target_room?: string
        }
        Returns: Json
      }
      process_gift: {
        Args: {
          _battle_id?: string
          _gift_id: string
          _idempotency_key: string
          _quantity: number
          _recipient_id: string
          _room_id: string
          _sender_id: string
        }
        Returns: string
      }
      run_battle_stage: {
        Args: { _battle: string; _stage: string }
        Returns: undefined
      }
      run_pk_deadline: { Args: { _battle_id: string }; Returns: undefined }
      schedule_battle_stage: {
        Args: { _battle: string; _deadline: string; _stage: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "user" | "host" | "moderator" | "admin"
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
      app_role: ["user", "host", "moderator", "admin"],
    },
  },
} as const
