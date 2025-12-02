npm warn exec The following package was not found and will be installed: supabase@2.47.2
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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      activity_logs_legacy: {
        Row: {
          action: string
          created_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown | null
          metadata: Json | null
          new_values: Json | null
          old_values: Json | null
          service_id: string | null
          user_agent: string | null
          user_id: string | null
          user_name: string | null
          user_role: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          service_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_role?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          service_id?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_summaries: {
        Row: {
          action_counts: Json | null
          assignments_completed: number | null
          assignments_created: number | null
          created_at: string | null
          entity_id: string | null
          entity_type: string
          first_action_at: string | null
          id: string
          last_action_at: string | null
          payments_processed: number | null
          peak_hour: number | null
          summary_date: string
          total_actions: number | null
          total_payment_amount: number | null
          unique_users: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          action_counts?: Json | null
          assignments_completed?: number | null
          assignments_created?: number | null
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          first_action_at?: string | null
          id?: string
          last_action_at?: string | null
          payments_processed?: number | null
          peak_hour?: number | null
          summary_date: string
          total_actions?: number | null
          total_payment_amount?: number | null
          unique_users?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          action_counts?: Json | null
          assignments_completed?: number | null
          assignments_created?: number | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          first_action_at?: string | null
          id?: string
          last_action_at?: string | null
          payments_processed?: number | null
          peak_hour?: number | null
          summary_date?: string
          total_actions?: number | null
          total_payment_amount?: number | null
          unique_users?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: number
          last_changed_by: string | null
          required_permission: string | null
          setting_key: string
          setting_type: string
          setting_value: Json | null
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: never
          last_changed_by?: string | null
          required_permission?: string | null
          setting_key: string
          setting_type: string
          setting_value?: Json | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: never
          last_changed_by?: string | null
          required_permission?: string | null
          setting_key?: string
          setting_type?: string
          setting_value?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      agent_memory: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      ai_agent_commands: {
        Row: {
          action: string
          agent: string
          command_data: Json | null
          created_at: string | null
          id: string
          processed_at: string | null
          status: string | null
        }
        Insert: {
          action: string
          agent: string
          command_data?: Json | null
          created_at?: string | null
          id?: string
          processed_at?: string | null
          status?: string | null
        }
        Update: {
          action?: string
          agent?: string
          command_data?: Json | null
          created_at?: string | null
          id?: string
          processed_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      ai_agents: {
        Row: {
          agent_metadata: Json | null
          agent_name: string
          agent_role: string | null
          agent_status: string | null
          agent_type: string | null
          average_confidence: number | null
          capabilities: string[] | null
          clean_id: string | null
          config: Json | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          id: string
          last_active: string | null
          metadata: Json | null
          model_version: string | null
          permissions: Json | null
          priority: number | null
          status: string | null
          success_rate: number | null
          tasks_completed: number | null
          updated_at: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          agent_name: string
          agent_role?: string | null
          agent_status?: string | null
          agent_type?: string | null
          average_confidence?: number | null
          capabilities?: string[] | null
          clean_id?: string | null
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          last_active?: string | null
          metadata?: Json | null
          model_version?: string | null
          permissions?: Json | null
          priority?: number | null
          status?: string | null
          success_rate?: number | null
          tasks_completed?: number | null
          updated_at?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          agent_name?: string
          agent_role?: string | null
          agent_status?: string | null
          agent_type?: string | null
          average_confidence?: number | null
          capabilities?: string[] | null
          clean_id?: string | null
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          last_active?: string | null
          metadata?: Json | null
          model_version?: string | null
          permissions?: Json | null
          priority?: number | null
          status?: string | null
          success_rate?: number | null
          tasks_completed?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      ai_interactions: {
        Row: {
          agents_used: string[] | null
          confidence: number | null
          context: Json | null
          created_at: string
          id: string
          input: string | null
          response: string | null
          result: Json | null
          session_id: string | null
          source: string | null
          success: boolean | null
          timestamp: string
          understanding: Json | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          agents_used?: string[] | null
          confidence?: number | null
          context?: Json | null
          created_at?: string
          id?: string
          input?: string | null
          response?: string | null
          result?: Json | null
          session_id?: string | null
          source?: string | null
          success?: boolean | null
          timestamp?: string
          understanding?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          agents_used?: string[] | null
          confidence?: number | null
          context?: Json | null
          created_at?: string
          id?: string
          input?: string | null
          response?: string | null
          result?: Json | null
          session_id?: string | null
          source?: string | null
          success?: boolean | null
          timestamp?: string
          understanding?: Json | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      aopa_tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          dependencies: Json | null
          description: string | null
          id: string
          log: Json | null
          priority: string
          status: string
          task_id: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          dependencies?: Json | null
          description?: string | null
          id?: string
          log?: Json | null
          priority?: string
          status?: string
          task_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          dependencies?: Json | null
          description?: string | null
          id?: string
          log?: Json | null
          priority?: string
          status?: string
          task_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      approval_requests: {
        Row: {
          assignment_id: string
          created_at: string | null
          details: Json | null
          expires_at: string | null
          id: string
          reason: string
          requester_id: string
          resolution_reason: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string | null
          target_valet_id: string | null
          type: string
          updated_at: string | null
          urgency_level: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          details?: Json | null
          expires_at?: string | null
          id?: string
          reason: string
          requester_id: string
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          target_valet_id?: string | null
          type: string
          updated_at?: string | null
          urgency_level?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          details?: Json | null
          expires_at?: string | null
          id?: string
          reason?: string
          requester_id?: string
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          target_valet_id?: string | null
          type?: string
          updated_at?: string | null
          urgency_level?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "approval_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_message_reactions: {
        Row: {
          created_at: string | null
          id: string
          message_id: string
          reaction_type: string
          reactor_id: string
          reactor_type: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          message_id: string
          reaction_type: string
          reactor_id: string
          reactor_type: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message_id?: string
          reaction_type?: string
          reactor_id?: string
          reactor_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "assignment_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_message_templates: {
        Row: {
          assignment_status: string[] | null
          author_type: string | null
          category: string
          created_at: string | null
          id: string
          is_active: boolean | null
          last_used_at: string | null
          name: string
          requires_variables: boolean | null
          template: string
          updated_at: string | null
          usage_count: number | null
          variables: Json | null
        }
        Insert: {
          assignment_status?: string[] | null
          author_type?: string | null
          category: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          name: string
          requires_variables?: boolean | null
          template: string
          updated_at?: string | null
          usage_count?: number | null
          variables?: Json | null
        }
        Update: {
          assignment_status?: string[] | null
          author_type?: string | null
          category?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          name?: string
          requires_variables?: boolean | null
          template?: string
          updated_at?: string | null
          usage_count?: number | null
          variables?: Json | null
        }
        Relationships: []
      }
      assignment_message_threads: {
        Row: {
          assignment_id: string
          created_at: string | null
          created_by_id: string | null
          created_by_type: string | null
          id: string
          last_message_at: string | null
          last_message_author_id: string | null
          last_message_author_type: string | null
          message_count: number | null
          participants: Json | null
          priority: string | null
          resolved_at: string | null
          resolved_by_id: string | null
          status: string | null
          title: string | null
          topic: string | null
          updated_at: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          created_by_id?: string | null
          created_by_type?: string | null
          id?: string
          last_message_at?: string | null
          last_message_author_id?: string | null
          last_message_author_type?: string | null
          message_count?: number | null
          participants?: Json | null
          priority?: string | null
          resolved_at?: string | null
          resolved_by_id?: string | null
          status?: string | null
          title?: string | null
          topic?: string | null
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          created_by_id?: string | null
          created_by_type?: string | null
          id?: string
          last_message_at?: string | null
          last_message_author_id?: string | null
          last_message_author_type?: string | null
          message_count?: number | null
          participants?: Json | null
          priority?: string | null
          resolved_at?: string | null
          resolved_by_id?: string | null
          status?: string | null
          title?: string | null
          topic?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_message_threads_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_message_threads_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_messages: {
        Row: {
          assignment_id: string
          attachments: Json | null
          author_email: string | null
          author_id: string | null
          author_name: string
          author_type: string
          created_at: string | null
          deleted_at: string | null
          id: string
          is_private: boolean | null
          is_urgent: boolean | null
          message: string
          message_type: string | null
          metadata: Json | null
          parent_message_id: string | null
          read_at: string | null
          read_by: Json | null
          requires_response: boolean | null
          thread_id: string | null
          updated_at: string | null
        }
        Insert: {
          assignment_id: string
          attachments?: Json | null
          author_email?: string | null
          author_id?: string | null
          author_name: string
          author_type: string
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          is_private?: boolean | null
          is_urgent?: boolean | null
          message: string
          message_type?: string | null
          metadata?: Json | null
          parent_message_id?: string | null
          read_at?: string | null
          read_by?: Json | null
          requires_response?: boolean | null
          thread_id?: string | null
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string
          attachments?: Json | null
          author_email?: string | null
          author_id?: string | null
          author_name?: string
          author_type?: string
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          is_private?: boolean | null
          is_urgent?: boolean | null
          message?: string
          message_type?: string | null
          metadata?: Json | null
          parent_message_id?: string | null
          read_at?: string | null
          read_by?: Json | null
          requires_response?: boolean | null
          thread_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_messages_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_messages_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "assignment_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_notes: {
        Row: {
          acknowledged_by: string[] | null
          assignment_id: string
          content: string
          created_at: string | null
          created_by: string
          id: string
          is_important: boolean | null
          note_type: string | null
          requires_acknowledgment: boolean | null
          updated_at: string | null
          visibility: string | null
        }
        Insert: {
          acknowledged_by?: string[] | null
          assignment_id: string
          content: string
          created_at?: string | null
          created_by: string
          id?: string
          is_important?: boolean | null
          note_type?: string | null
          requires_acknowledgment?: boolean | null
          updated_at?: string | null
          visibility?: string | null
        }
        Update: {
          acknowledged_by?: string[] | null
          assignment_id?: string
          content?: string
          created_at?: string | null
          created_by?: string
          id?: string
          is_important?: boolean | null
          note_type?: string | null
          requires_acknowledgment?: boolean | null
          updated_at?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_notes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_notes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_offers: {
        Row: {
          assignment_id: string
          created_at: string | null
          decline_reason: string | null
          expires_at: string | null
          id: string
          metadata: Json | null
          notification_id: string | null
          notification_method: string | null
          notification_sent: boolean | null
          offer_priority: number | null
          offered_at: string | null
          responded_at: string | null
          response: string | null
          updated_at: string | null
          valet_id: string
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          decline_reason?: string | null
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          notification_id?: string | null
          notification_method?: string | null
          notification_sent?: boolean | null
          offer_priority?: number | null
          offered_at?: string | null
          responded_at?: string | null
          response?: string | null
          updated_at?: string | null
          valet_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          decline_reason?: string | null
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          notification_id?: string | null
          notification_method?: string | null
          notification_sent?: boolean | null
          offer_priority?: number | null
          offered_at?: string | null
          responded_at?: string | null
          response?: string | null
          updated_at?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_offers_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_offers_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_photos: {
        Row: {
          assignment_id: string
          id: string
          notes: string | null
          photo_type: string
          photo_url: string
          uploaded_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          assignment_id: string
          id?: string
          notes?: string | null
          photo_type?: string
          photo_url: string
          uploaded_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          assignment_id?: string
          id?: string
          notes?: string | null
          photo_type?: string
          photo_url?: string
          uploaded_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      assignment_roles: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          assignment_id: string | null
          created_at: string | null
          id: string
          role_type: string
          status: string | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          created_at?: string | null
          id?: string
          role_type: string
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          created_at?: string | null
          id?: string
          role_type?: string
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_roles_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_roles_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_roles_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_status_history: {
        Row: {
          assignment_id: string
          changed_at: string | null
          changed_by: string | null
          created_at: string | null
          id: string
          ip_address: unknown | null
          metadata: Json | null
          new_status: string
          previous_status: string | null
          reason: string | null
          source: string | null
          user_agent: string | null
        }
        Insert: {
          assignment_id: string
          changed_at?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown | null
          metadata?: Json | null
          new_status: string
          previous_status?: string | null
          reason?: string | null
          source?: string | null
          user_agent?: string | null
        }
        Update: {
          assignment_id?: string
          changed_at?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown | null
          metadata?: Json | null
          new_status?: string
          previous_status?: string | null
          reason?: string | null
          source?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_status_history_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_status_history_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_status_logs: {
        Row: {
          assignment_id: string
          changed_at: string
          changed_by: string | null
          from_status: string | null
          id: string
          metadata: Json | null
          to_status: string
        }
        Insert: {
          assignment_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          metadata?: Json | null
          to_status: string
        }
        Update: {
          assignment_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          metadata?: Json | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_status_logs_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_status_logs_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_tips: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          amount: number
          assignment_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          received_at: string | null
          tip_type: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount: number
          assignment_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          received_at?: string | null
          tip_type?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount?: number
          assignment_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          received_at?: string | null
          tip_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_tips_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_tips_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_trades: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          assignment_id: string
          created_at: string | null
          id: string
          new_valet_id: string
          notes: string | null
          original_valet_id: string
          requested_at: string | null
          requested_by: string | null
          status: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          assignment_id: string
          created_at?: string | null
          id?: string
          new_valet_id: string
          notes?: string | null
          original_valet_id: string
          requested_at?: string | null
          requested_by?: string | null
          status?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          assignment_id?: string
          created_at?: string | null
          id?: string
          new_valet_id?: string
          notes?: string | null
          original_valet_id?: string
          requested_at?: string | null
          requested_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_trades_new_valet_id_fkey"
            columns: ["new_valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_trades_original_valet_id_fkey"
            columns: ["original_valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          badges_earned: Json | null
          base_rate: number | null
          bubble_id: string | null
          cash_sales: number | null
          check_in_time: string | null
          check_out_time: string | null
          client_id: string
          confirmation_status: string | null
          created_at: string | null
          created_by: string | null
          created_from: string | null
          credit_sales: number | null
          date: string
          deductions: number | null
          duration_hours: number | null
          end_time: string
          hours_worked: number | null
          id: string
          location_id: string | null
          match_score: number | null
          notes: string | null
          override_requirements: boolean | null
          product_id: string | null
          published_at: string | null
          published_by: string | null
          requirements: Json | null
          sales_amount: number | null
          service_category: string | null
          service_id: string | null
          service_type: string | null
          service_week_id: string | null
          shift_date: string | null
          square_payment_id: string | null
          square_tip_data: Json | null
          start_time: string
          status: string | null
          template_id: string | null
          ticket_data: Json | null
          tip_amount: number | null
          tips: number | null
          total_earnings: number | null
          updated_at: string | null
          updated_by: string | null
          valet_id: string | null
          week_number: number | null
          xp_earned: number | null
          year: number | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          badges_earned?: Json | null
          base_rate?: number | null
          bubble_id?: string | null
          cash_sales?: number | null
          check_in_time?: string | null
          check_out_time?: string | null
          client_id: string
          confirmation_status?: string | null
          created_at?: string | null
          created_by?: string | null
          created_from?: string | null
          credit_sales?: number | null
          date: string
          deductions?: number | null
          duration_hours?: number | null
          end_time: string
          hours_worked?: number | null
          id?: string
          location_id?: string | null
          match_score?: number | null
          notes?: string | null
          override_requirements?: boolean | null
          product_id?: string | null
          published_at?: string | null
          published_by?: string | null
          requirements?: Json | null
          sales_amount?: number | null
          service_category?: string | null
          service_id?: string | null
          service_type?: string | null
          service_week_id?: string | null
          shift_date?: string | null
          square_payment_id?: string | null
          square_tip_data?: Json | null
          start_time: string
          status?: string | null
          template_id?: string | null
          ticket_data?: Json | null
          tip_amount?: number | null
          tips?: number | null
          total_earnings?: number | null
          updated_at?: string | null
          updated_by?: string | null
          valet_id?: string | null
          week_number?: number | null
          xp_earned?: number | null
          year?: number | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          badges_earned?: Json | null
          base_rate?: number | null
          bubble_id?: string | null
          cash_sales?: number | null
          check_in_time?: string | null
          check_out_time?: string | null
          client_id?: string
          confirmation_status?: string | null
          created_at?: string | null
          created_by?: string | null
          created_from?: string | null
          credit_sales?: number | null
          date?: string
          deductions?: number | null
          duration_hours?: number | null
          end_time?: string
          hours_worked?: number | null
          id?: string
          location_id?: string | null
          match_score?: number | null
          notes?: string | null
          override_requirements?: boolean | null
          product_id?: string | null
          published_at?: string | null
          published_by?: string | null
          requirements?: Json | null
          sales_amount?: number | null
          service_category?: string | null
          service_id?: string | null
          service_type?: string | null
          service_week_id?: string | null
          shift_date?: string | null
          square_payment_id?: string | null
          square_tip_data?: Json | null
          start_time?: string
          status?: string | null
          template_id?: string | null
          ticket_data?: Json | null
          tip_amount?: number | null
          tips?: number | null
          total_earnings?: number | null
          updated_at?: string | null
          updated_by?: string | null
          valet_id?: string | null
          week_number?: number | null
          xp_earned?: number | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "shift_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "upcoming_shift_assignments"
            referencedColumns: ["template_id"]
          },
          {
            foreignKeyName: "assignments_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          contract_id: string | null
          created_at: string | null
          id: string
          metadata: Json | null
          timestamp: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          contract_id?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          timestamp?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          contract_id?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          timestamp?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      autonomous_agent_log: {
        Row: {
          action: string
          agent_name: string
          details: Json | null
          error_message: string | null
          id: string
          status: string
          timestamp: string | null
        }
        Insert: {
          action: string
          agent_name: string
          details?: Json | null
          error_message?: string | null
          id?: string
          status: string
          timestamp?: string | null
        }
        Update: {
          action?: string
          agent_name?: string
          details?: Json | null
          error_message?: string | null
          id?: string
          status?: string
          timestamp?: string | null
        }
        Relationships: []
      }
      availability: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          availability_type: string | null
          created_at: string | null
          date: string
          end_time: string
          id: string
          notes: string | null
          recurring_pattern: string | null
          start_time: string
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          availability_type?: string | null
          created_at?: string | null
          date: string
          end_time: string
          id?: string
          notes?: string | null
          recurring_pattern?: string | null
          start_time: string
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          availability_type?: string | null
          created_at?: string | null
          date?: string
          end_time?: string
          id?: string
          notes?: string | null
          recurring_pattern?: string | null
          start_time?: string
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "availability_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      badge_categories: {
        Row: {
          color_hex: string | null
          created_at: string | null
          description: string | null
          icon_url: string | null
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
        }
        Insert: {
          color_hex?: string | null
          created_at?: string | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
        }
        Update: {
          color_hex?: string | null
          created_at?: string | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      badge_configurations: {
        Row: {
          badge_category: string
          badge_name: string
          created_at: string | null
          description: string | null
          icon_url: string | null
          id: string
          is_active: boolean | null
          point_value: number | null
          rarity: string | null
          unlock_conditions: Json
        }
        Insert: {
          badge_category: string
          badge_name: string
          created_at?: string | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          point_value?: number | null
          rarity?: string | null
          unlock_conditions: Json
        }
        Update: {
          badge_category?: string
          badge_name?: string
          created_at?: string | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          point_value?: number | null
          rarity?: string | null
          unlock_conditions?: Json
        }
        Relationships: []
      }
      badge_definitions: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          agent_webhook: string | null
          category: string
          color_hex: string | null
          created_at: string | null
          criteria: Json
          description: string
          difficulty: string | null
          icon_url: string | null
          id: string
          is_active: boolean | null
          is_hidden: boolean | null
          is_recurring: boolean | null
          level_required: number | null
          max_awards: number | null
          name: string
          rarity: string | null
          slug: string
          special_requirements: string | null
          updated_at: string | null
          xp_award: number | null
          xp_multiplier: number | null
          xp_required: number | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          category: string
          color_hex?: string | null
          created_at?: string | null
          criteria: Json
          description: string
          difficulty?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          is_hidden?: boolean | null
          is_recurring?: boolean | null
          level_required?: number | null
          max_awards?: number | null
          name: string
          rarity?: string | null
          slug: string
          special_requirements?: string | null
          updated_at?: string | null
          xp_award?: number | null
          xp_multiplier?: number | null
          xp_required?: number | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          category?: string
          color_hex?: string | null
          created_at?: string | null
          criteria?: Json
          description?: string
          difficulty?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          is_hidden?: boolean | null
          is_recurring?: boolean | null
          level_required?: number | null
          max_awards?: number | null
          name?: string
          rarity?: string | null
          slug?: string
          special_requirements?: string | null
          updated_at?: string | null
          xp_award?: number | null
          xp_multiplier?: number | null
          xp_required?: number | null
        }
        Relationships: []
      }
      badge_progress: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          badge_id: string
          completed_at: string | null
          current_progress: Json | null
          id: string
          is_complete: boolean | null
          last_updated: string | null
          progress_percentage: number | null
          started_at: string | null
          valet_id: string
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          badge_id: string
          completed_at?: string | null
          current_progress?: Json | null
          id?: string
          is_complete?: boolean | null
          last_updated?: string | null
          progress_percentage?: number | null
          started_at?: string | null
          valet_id: string
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          badge_id?: string
          completed_at?: string | null
          current_progress?: Json | null
          id?: string
          is_complete?: boolean | null
          last_updated?: string | null
          progress_percentage?: number | null
          started_at?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "badge_progress_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "badge_progress_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          badge_type: string | null
          created_date: string | null
          data: Json
          firestore_id: string
          id: string
          modified_date: string | null
          permissions: Json | null
          synced_at: string | null
          xp_value: number | null
        }
        Insert: {
          badge_type?: string | null
          created_date?: string | null
          data: Json
          firestore_id: string
          id?: string
          modified_date?: string | null
          permissions?: Json | null
          synced_at?: string | null
          xp_value?: number | null
        }
        Update: {
          badge_type?: string | null
          created_date?: string | null
          data?: Json
          firestore_id?: string
          id?: string
          modified_date?: string | null
          permissions?: Json | null
          synced_at?: string | null
          xp_value?: number | null
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          amount: number
          category: string | null
          category_confidence: number | null
          created_at: string | null
          description: string
          financial_transaction_id: string | null
          id: string
          needs_review: boolean | null
          processed: boolean | null
          processed_at: string | null
          qbo_id: string | null
          suggested_category: string | null
          transaction_date: string
          updated_at: string | null
          vendor: string | null
        }
        Insert: {
          amount: number
          category?: string | null
          category_confidence?: number | null
          created_at?: string | null
          description: string
          financial_transaction_id?: string | null
          id?: string
          needs_review?: boolean | null
          processed?: boolean | null
          processed_at?: string | null
          qbo_id?: string | null
          suggested_category?: string | null
          transaction_date: string
          updated_at?: string | null
          vendor?: string | null
        }
        Update: {
          amount?: number
          category?: string | null
          category_confidence?: number | null
          created_at?: string | null
          description?: string
          financial_transaction_id?: string | null
          id?: string
          needs_review?: boolean | null
          processed?: boolean | null
          processed_at?: string | null
          qbo_id?: string | null
          suggested_category?: string | null
          transaction_date?: string
          updated_at?: string | null
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_financial_transaction_id_fkey"
            columns: ["financial_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      breaking_bread_pools: {
        Row: {
          created_at: string | null
          distributed_at: string | null
          distributed_by: string | null
          distribution_formula: Json | null
          id: string
          metadata: Json | null
          participants: Json | null
          period_end: string
          period_start: string
          pool_name: string
          pool_type: string | null
          status: string | null
          total_amount: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          distributed_at?: string | null
          distributed_by?: string | null
          distribution_formula?: Json | null
          id?: string
          metadata?: Json | null
          participants?: Json | null
          period_end: string
          period_start: string
          pool_name: string
          pool_type?: string | null
          status?: string | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          distributed_at?: string | null
          distributed_by?: string | null
          distribution_formula?: Json | null
          id?: string
          metadata?: Json | null
          participants?: Json | null
          period_end?: string
          period_start?: string
          pool_name?: string
          pool_type?: string | null
          status?: string | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "breaking_bread_pools_distributed_by_fkey"
            columns: ["distributed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      bubble_aggregates: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          "Average field": string | null
          "Average value": number | null
          background_check_completed_q: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          contract_signed_q: string | null
          "Created Date": string | null
          custom_fields: string | null
          deleted_q: string | null
          "Deleted?": string | null
          id: string
          Location: string | null
          metadata: string | null
          Metadata: Json | null
          "Modified Date": string | null
          notes: string | null
          Notes: string | null
          payment_terms: string | null
          Period: string | null
          "Period end": string | null
          "Period start": string | null
          profile_complete_q: string | null
          "Record count": number | null
          "Sum field": string | null
          "Sum value": number | null
          "Table name": string | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          "Average field"?: string | null
          "Average value"?: number | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          id: string
          Location?: string | null
          metadata?: string | null
          Metadata?: Json | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          Period?: string | null
          "Period end"?: string | null
          "Period start"?: string | null
          profile_complete_q?: string | null
          "Record count"?: number | null
          "Sum field"?: string | null
          "Sum value"?: number | null
          "Table name"?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          "Average field"?: string | null
          "Average value"?: number | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          Metadata?: Json | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          Period?: string | null
          "Period end"?: string | null
          "Period start"?: string | null
          profile_complete_q?: string | null
          "Record count"?: number | null
          "Sum field"?: string | null
          "Sum value"?: number | null
          "Table name"?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Relationships: []
      }
      bubble_assignments: {
        Row: {
          address: Json | null
          arrived_date_time: string | null
          assignment_date: string | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          cc_tips: number | null
          check_in_loc: Json | null
          check_out_loc: Json | null
          client_charge: number | null
          client_name: string | null
          created_date: string | null
          data: Json
          depart_date_time: string | null
          end_date_time: string | null
          id: string
          is_paid: boolean | null
          is_published: boolean | null
          modified_date: string | null
          month: string | null
          product_name: string | null
          related_client: string | null
          related_product: string | null
          related_valet: string | null
          related_valet_name: string | null
          start_date_time: string | null
          status: string | null
          synced_at: string | null
          time_tracked_hours: number | null
          time_tracked_minutes: number | null
          tips: number | null
          total_valet_pay: number | null
          training_assignment: boolean | null
          valet_pay: number | null
          week: number | null
          year: number | null
        }
        Insert: {
          address?: Json | null
          arrived_date_time?: string | null
          assignment_date?: string | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          cc_tips?: number | null
          check_in_loc?: Json | null
          check_out_loc?: Json | null
          client_charge?: number | null
          client_name?: string | null
          created_date?: string | null
          data: Json
          depart_date_time?: string | null
          end_date_time?: string | null
          id?: string
          is_paid?: boolean | null
          is_published?: boolean | null
          modified_date?: string | null
          month?: string | null
          product_name?: string | null
          related_client?: string | null
          related_product?: string | null
          related_valet?: string | null
          related_valet_name?: string | null
          start_date_time?: string | null
          status?: string | null
          synced_at?: string | null
          time_tracked_hours?: number | null
          time_tracked_minutes?: number | null
          tips?: number | null
          total_valet_pay?: number | null
          training_assignment?: boolean | null
          valet_pay?: number | null
          week?: number | null
          year?: number | null
        }
        Update: {
          address?: Json | null
          arrived_date_time?: string | null
          assignment_date?: string | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          cc_tips?: number | null
          check_in_loc?: Json | null
          check_out_loc?: Json | null
          client_charge?: number | null
          client_name?: string | null
          created_date?: string | null
          data?: Json
          depart_date_time?: string | null
          end_date_time?: string | null
          id?: string
          is_paid?: boolean | null
          is_published?: boolean | null
          modified_date?: string | null
          month?: string | null
          product_name?: string | null
          related_client?: string | null
          related_product?: string | null
          related_valet?: string | null
          related_valet_name?: string | null
          start_date_time?: string | null
          status?: string | null
          synced_at?: string | null
          time_tracked_hours?: number | null
          time_tracked_minutes?: number | null
          tips?: number | null
          total_valet_pay?: number | null
          training_assignment?: boolean | null
          valet_pay?: number | null
          week?: number | null
          year?: number | null
        }
        Relationships: []
      }
      bubble_assignments_backup: {
        Row: {
          assignment_date: string | null
          backup_timestamp: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          bubble_unique_id: string
          client_bubble_id: string | null
          id: number
          location: string | null
          raw_data: Json
          status: string | null
          total_amount: number | null
          uuid_id: string | null
          valet_bubble_id: string | null
        }
        Insert: {
          assignment_date?: string | null
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id: string
          client_bubble_id?: string | null
          id?: number
          location?: string | null
          raw_data: Json
          status?: string | null
          total_amount?: number | null
          uuid_id?: string | null
          valet_bubble_id?: string | null
        }
        Update: {
          assignment_date?: string | null
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id?: string
          client_bubble_id?: string | null
          id?: number
          location?: string | null
          raw_data?: Json
          status?: string | null
          total_amount?: number | null
          uuid_id?: string | null
          valet_bubble_id?: string | null
        }
        Relationships: []
      }
      bubble_assignments_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_assignments_staging: {
        Row: {
          assignment_date: string | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          client_bubble_id: string | null
          created_date: string | null
          hours_worked: number | null
          id: string
          imported_at: string | null
          location: string | null
          migration_session_id: string | null
          modified_date: string | null
          processed: boolean | null
          raw_data: Json
          shift_end: string | null
          shift_start: string | null
          status: string | null
          valet_bubble_id: string | null
          validation_errors: Json | null
        }
        Insert: {
          assignment_date?: string | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          client_bubble_id?: string | null
          created_date?: string | null
          hours_worked?: number | null
          id?: string
          imported_at?: string | null
          location?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          processed?: boolean | null
          raw_data: Json
          shift_end?: string | null
          shift_start?: string | null
          status?: string | null
          valet_bubble_id?: string | null
          validation_errors?: Json | null
        }
        Update: {
          assignment_date?: string | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          client_bubble_id?: string | null
          created_date?: string | null
          hours_worked?: number | null
          id?: string
          imported_at?: string | null
          location?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          processed?: boolean | null
          raw_data?: Json
          shift_end?: string | null
          shift_start?: string | null
          status?: string | null
          valet_bubble_id?: string | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      bubble_claims: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          Amount: number | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          "Claim date": string | null
          "Claim label": string | null
          "Claim number": string | null
          "Claim type": string | null
          claim_images: Json | null
          claim_label: string | null
          claim_percentage: number | null
          client: string | null
          contract_signed_q: string | null
          cost: number | null
          "Created By": string | null
          "Created Date": string | null
          created_by: string | null
          created_date: string | null
          custom_fields: string | null
          customer_address: Json | null
          customer_cell: string | null
          customer_email: string | null
          customer_first_name: string | null
          customer_last_name: string | null
          dataset: string | null
          deleted_q: string | null
          "Deleted?": string | null
          Description: string | null
          details: string | null
          emailsenttocustomer: boolean | null
          fault: string | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          modified_date: string | null
          notes: string | null
          Notes: string | null
          occurred: string | null
          payment_terms: string | null
          profile_complete_q: string | null
          raw_data: Json | null
          reason: string | null
          "Related assignment": string | null
          "Related client": string | null
          "Related valet": string | null
          related_estimates: Json | null
          related_payments: Json | null
          related_valet: string | null
          Resolution: string | null
          "Resolved date": string | null
          status: string | null
          Status: string | null
          synced_at: string | null
          terms_accepted: string | null
          test_mode_q: string | null
          timestamp: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
          valet_balance: number | null
          valet_increment: number | null
          valet_status: string | null
          vehicle_color: string | null
          vehicle_color_hex: string | null
          vehicle_label: number | null
          vehicle_make: string | null
          vehicle_model: string | null
          vehicle_year: number | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          Amount?: number | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          "Claim date"?: string | null
          "Claim label"?: string | null
          "Claim number"?: string | null
          "Claim type"?: string | null
          claim_images?: Json | null
          claim_label?: string | null
          claim_percentage?: number | null
          client?: string | null
          contract_signed_q?: string | null
          cost?: number | null
          "Created By"?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          customer_address?: Json | null
          customer_cell?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Description?: string | null
          details?: string | null
          emailsenttocustomer?: boolean | null
          fault?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          notes?: string | null
          Notes?: string | null
          occurred?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          raw_data?: Json | null
          reason?: string | null
          "Related assignment"?: string | null
          "Related client"?: string | null
          "Related valet"?: string | null
          related_estimates?: Json | null
          related_payments?: Json | null
          related_valet?: string | null
          Resolution?: string | null
          "Resolved date"?: string | null
          status?: string | null
          Status?: string | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          timestamp?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
          valet_balance?: number | null
          valet_increment?: number | null
          valet_status?: string | null
          vehicle_color?: string | null
          vehicle_color_hex?: string | null
          vehicle_label?: number | null
          vehicle_make?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          Amount?: number | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          "Claim date"?: string | null
          "Claim label"?: string | null
          "Claim number"?: string | null
          "Claim type"?: string | null
          claim_images?: Json | null
          claim_label?: string | null
          claim_percentage?: number | null
          client?: string | null
          contract_signed_q?: string | null
          cost?: number | null
          "Created By"?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          customer_address?: Json | null
          customer_cell?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Description?: string | null
          details?: string | null
          emailsenttocustomer?: boolean | null
          fault?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          notes?: string | null
          Notes?: string | null
          occurred?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          raw_data?: Json | null
          reason?: string | null
          "Related assignment"?: string | null
          "Related client"?: string | null
          "Related valet"?: string | null
          related_estimates?: Json | null
          related_payments?: Json | null
          related_valet?: string | null
          Resolution?: string | null
          "Resolved date"?: string | null
          status?: string | null
          Status?: string | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          timestamp?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
          valet_balance?: number | null
          valet_increment?: number | null
          valet_status?: string | null
          vehicle_color?: string | null
          vehicle_color_hex?: string | null
          vehicle_label?: number | null
          vehicle_make?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
        }
        Relationships: []
      }
      bubble_claims_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_client: {
        Row: {
          active: boolean | null
          addcctipsinrevenue: boolean | null
          address: Json | null
          adminclient: boolean | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          cc_tips_type: string | null
          class: string | null
          client: string | null
          discord_channel_id: string | null
          discord_role_id: string | null
          email: string | null
          exec: string | null
          id: string
          kot: string | null
          logo: string | null
          oobeo_location_id: number | null
          pay: number | null
          phone: string | null
          poc: string | null
          preferred_payment_type: string | null
          rate: number | null
          rate_type: string | null
          raw_data: Json | null
          related_kot: string | null
          related_user: string | null
          sales_account: boolean | null
          synced_at: string | null
          tipped_account: boolean | null
        }
        Insert: {
          active?: boolean | null
          addcctipsinrevenue?: boolean | null
          address?: Json | null
          adminclient?: boolean | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          cc_tips_type?: string | null
          class?: string | null
          client?: string | null
          discord_channel_id?: string | null
          discord_role_id?: string | null
          email?: string | null
          exec?: string | null
          id?: string
          kot?: string | null
          logo?: string | null
          oobeo_location_id?: number | null
          pay?: number | null
          phone?: string | null
          poc?: string | null
          preferred_payment_type?: string | null
          rate?: number | null
          rate_type?: string | null
          raw_data?: Json | null
          related_kot?: string | null
          related_user?: string | null
          sales_account?: boolean | null
          synced_at?: string | null
          tipped_account?: boolean | null
        }
        Update: {
          active?: boolean | null
          addcctipsinrevenue?: boolean | null
          address?: Json | null
          adminclient?: boolean | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          cc_tips_type?: string | null
          class?: string | null
          client?: string | null
          discord_channel_id?: string | null
          discord_role_id?: string | null
          email?: string | null
          exec?: string | null
          id?: string
          kot?: string | null
          logo?: string | null
          oobeo_location_id?: number | null
          pay?: number | null
          phone?: string | null
          poc?: string | null
          preferred_payment_type?: string | null
          rate?: number | null
          rate_type?: string | null
          raw_data?: Json | null
          related_kot?: string | null
          related_user?: string | null
          sales_account?: boolean | null
          synced_at?: string | null
          tipped_account?: boolean | null
        }
        Relationships: []
      }
      bubble_client_shifts: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          client: string | null
          client_name: string | null
          created_by: string | null
          created_date: string | null
          day_of_week: number | null
          end_date_time: string | null
          event_product: string | null
          id: string
          is_template: boolean | null
          migrated_to_block_id: string | null
          modified_date: string | null
          notes: string | null
          product: string | null
          product_id: string | null
          raw_data: Json | null
          related_client: string | null
          shift_date: string | null
          shift_end_time: string | null
          shift_start_time: string | null
          start_date_time: string | null
          status: string | null
          synced_at: string | null
          valet_assigned: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          client?: string | null
          client_name?: string | null
          created_by?: string | null
          created_date?: string | null
          day_of_week?: number | null
          end_date_time?: string | null
          event_product?: string | null
          id?: string
          is_template?: boolean | null
          migrated_to_block_id?: string | null
          modified_date?: string | null
          notes?: string | null
          product?: string | null
          product_id?: string | null
          raw_data?: Json | null
          related_client?: string | null
          shift_date?: string | null
          shift_end_time?: string | null
          shift_start_time?: string | null
          start_date_time?: string | null
          status?: string | null
          synced_at?: string | null
          valet_assigned?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          client?: string | null
          client_name?: string | null
          created_by?: string | null
          created_date?: string | null
          day_of_week?: number | null
          end_date_time?: string | null
          event_product?: string | null
          id?: string
          is_template?: boolean | null
          migrated_to_block_id?: string | null
          modified_date?: string | null
          notes?: string | null
          product?: string | null
          product_id?: string | null
          raw_data?: Json | null
          related_client?: string | null
          shift_date?: string | null
          shift_end_time?: string | null
          shift_start_time?: string | null
          start_date_time?: string | null
          status?: string | null
          synced_at?: string | null
          valet_assigned?: string | null
        }
        Relationships: []
      }
      bubble_clients: {
        Row: {
          active: boolean | null
          addcctipsinrevenue: boolean | null
          address: Json | null
          adminclient: boolean | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          cc_tips_type: string | null
          class: string | null
          client: string | null
          created_by: string | null
          created_date: string | null
          discord_channel_id: string | null
          discord_role_id: string | null
          email: string | null
          exec: string | null
          id: string
          kot: string | null
          logo: string | null
          modified_date: string | null
          oobeo_location_id: number | null
          pay: number | null
          phone: string | null
          poc: string | null
          preferred_payment_type: string | null
          rate: number | null
          rate_type: string | null
          raw_data: Json
          related_kot: string | null
          related_user: string | null
          sales_account: boolean | null
          synced_at: string | null
          tipped_account: boolean | null
        }
        Insert: {
          active?: boolean | null
          addcctipsinrevenue?: boolean | null
          address?: Json | null
          adminclient?: boolean | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          cc_tips_type?: string | null
          class?: string | null
          client?: string | null
          created_by?: string | null
          created_date?: string | null
          discord_channel_id?: string | null
          discord_role_id?: string | null
          email?: string | null
          exec?: string | null
          id?: string
          kot?: string | null
          logo?: string | null
          modified_date?: string | null
          oobeo_location_id?: number | null
          pay?: number | null
          phone?: string | null
          poc?: string | null
          preferred_payment_type?: string | null
          rate?: number | null
          rate_type?: string | null
          raw_data: Json
          related_kot?: string | null
          related_user?: string | null
          sales_account?: boolean | null
          synced_at?: string | null
          tipped_account?: boolean | null
        }
        Update: {
          active?: boolean | null
          addcctipsinrevenue?: boolean | null
          address?: Json | null
          adminclient?: boolean | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          cc_tips_type?: string | null
          class?: string | null
          client?: string | null
          created_by?: string | null
          created_date?: string | null
          discord_channel_id?: string | null
          discord_role_id?: string | null
          email?: string | null
          exec?: string | null
          id?: string
          kot?: string | null
          logo?: string | null
          modified_date?: string | null
          oobeo_location_id?: number | null
          pay?: number | null
          phone?: string | null
          poc?: string | null
          preferred_payment_type?: string | null
          rate?: number | null
          rate_type?: string | null
          raw_data?: Json
          related_kot?: string | null
          related_user?: string | null
          sales_account?: boolean | null
          synced_at?: string | null
          tipped_account?: boolean | null
        }
        Relationships: []
      }
      bubble_clients_backup: {
        Row: {
          backup_timestamp: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          bubble_unique_id: string
          client_email: string | null
          client_name: string | null
          created_date: string | null
          id: number
          last_modified: string | null
          phone_number: string | null
          raw_data: Json
          uuid_id: string | null
        }
        Insert: {
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id: string
          client_email?: string | null
          client_name?: string | null
          created_date?: string | null
          id?: number
          last_modified?: string | null
          phone_number?: string | null
          raw_data: Json
          uuid_id?: string | null
        }
        Update: {
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id?: string
          client_email?: string | null
          client_name?: string | null
          created_date?: string | null
          id?: number
          last_modified?: string | null
          phone_number?: string | null
          raw_data?: Json
          uuid_id?: string | null
        }
        Relationships: []
      }
      bubble_clients_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_clients_staging: {
        Row: {
          address_city: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          client_type: string | null
          company_name: string | null
          contact_email: string | null
          contact_phone: string | null
          created_date: string | null
          id: string
          imported_at: string | null
          migration_session_id: string | null
          modified_date: string | null
          processed: boolean | null
          raw_data: Json
          status: string | null
          validation_errors: Json | null
        }
        Insert: {
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          client_type?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_date?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          processed?: boolean | null
          raw_data: Json
          status?: string | null
          validation_errors?: Json | null
        }
        Update: {
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          client_type?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_date?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          processed?: boolean | null
          raw_data?: Json
          status?: string | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      bubble_contracts: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          "Base rate": number | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          "Contract type": string | null
          contract_signed_q: string | null
          "Created Date": string | null
          custom_fields: string | null
          deleted_q: string | null
          "Deleted?": string | null
          "Document URL": string | null
          "End date": string | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          notes: string | null
          Notes: string | null
          payment_terms: string | null
          profile_complete_q: string | null
          "Related valet": string | null
          "Signature date": string | null
          "Start date": string | null
          Status: string | null
          "Terms accepted": boolean | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          "Base rate"?: number | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          "Contract type"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Document URL"?: string | null
          "End date"?: string | null
          id: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          "Related valet"?: string | null
          "Signature date"?: string | null
          "Start date"?: string | null
          Status?: string | null
          "Terms accepted"?: boolean | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          "Base rate"?: number | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          "Contract type"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Document URL"?: string | null
          "End date"?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          "Related valet"?: string | null
          "Signature date"?: string | null
          "Start date"?: string | null
          Status?: string | null
          "Terms accepted"?: boolean | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Relationships: []
      }
      bubble_event_packages: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          Active: boolean | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          contract_signed_q: string | null
          "Created Date": string | null
          custom_fields: string | null
          deleted_q: string | null
          "Deleted?": string | null
          Description: string | null
          "Duration hours": number | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          notes: string | null
          Notes: string | null
          "Package cost": number | null
          "Package name": string | null
          payment_terms: string | null
          profile_complete_q: string | null
          "Related event": string | null
          "Staff required": number | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          Active?: boolean | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Description?: string | null
          "Duration hours"?: number | null
          id: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          "Package cost"?: number | null
          "Package name"?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          "Related event"?: string | null
          "Staff required"?: number | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          Active?: boolean | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Description?: string | null
          "Duration hours"?: number | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          "Package cost"?: number | null
          "Package name"?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          "Related event"?: string | null
          "Staff required"?: number | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Relationships: []
      }
      bubble_events: {
        Row: {
          additional_information: string | null
          address: Json | null
          archived: boolean | null
          balance_due: number | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          company: string | null
          contact_person: string | null
          contact_phone: string | null
          contract_file_url: string | null
          created_by: string | null
          created_date: string | null
          customer_name: string | null
          date: string | null
          deleted: boolean | null
          deposit: number | null
          discord_channel_id: string | null
          email: string | null
          end_time: string | null
          event_name: string | null
          event_package: string | null
          expected_vehicle_count: number | null
          id: string
          location: string | null
          modified_date: string | null
          notes: string | null
          number_of_guests: number | null
          phone: string | null
          raw_data: Json | null
          related_customer: string | null
          require_deposit: boolean | null
          special_instructions: string | null
          start_time: string | null
          status: string | null
          synced_at: string | null
          total_cost: number | null
          type: string | null
          vehicle_parking_area: string | null
          venue_type: string | null
        }
        Insert: {
          additional_information?: string | null
          address?: Json | null
          archived?: boolean | null
          balance_due?: number | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          company?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          contract_file_url?: string | null
          created_by?: string | null
          created_date?: string | null
          customer_name?: string | null
          date?: string | null
          deleted?: boolean | null
          deposit?: number | null
          discord_channel_id?: string | null
          email?: string | null
          end_time?: string | null
          event_name?: string | null
          event_package?: string | null
          expected_vehicle_count?: number | null
          id?: string
          location?: string | null
          modified_date?: string | null
          notes?: string | null
          number_of_guests?: number | null
          phone?: string | null
          raw_data?: Json | null
          related_customer?: string | null
          require_deposit?: boolean | null
          special_instructions?: string | null
          start_time?: string | null
          status?: string | null
          synced_at?: string | null
          total_cost?: number | null
          type?: string | null
          vehicle_parking_area?: string | null
          venue_type?: string | null
        }
        Update: {
          additional_information?: string | null
          address?: Json | null
          archived?: boolean | null
          balance_due?: number | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          company?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          contract_file_url?: string | null
          created_by?: string | null
          created_date?: string | null
          customer_name?: string | null
          date?: string | null
          deleted?: boolean | null
          deposit?: number | null
          discord_channel_id?: string | null
          email?: string | null
          end_time?: string | null
          event_name?: string | null
          event_package?: string | null
          expected_vehicle_count?: number | null
          id?: string
          location?: string | null
          modified_date?: string | null
          notes?: string | null
          number_of_guests?: number | null
          phone?: string | null
          raw_data?: Json | null
          related_customer?: string | null
          require_deposit?: boolean | null
          special_instructions?: string | null
          start_time?: string | null
          status?: string | null
          synced_at?: string | null
          total_cost?: number | null
          type?: string | null
          vehicle_parking_area?: string | null
          venue_type?: string | null
        }
        Relationships: []
      }
      bubble_events_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_io_backup: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          created_by: string | null
          data: Json
          id: string
          imported_at: string | null
          metadata: Json | null
          original_id: string | null
          original_table: string
          processed: boolean | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          created_by?: string | null
          data: Json
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          original_id?: string | null
          original_table: string
          processed?: boolean | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          created_by?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          original_id?: string | null
          original_table?: string
          processed?: boolean | null
        }
        Relationships: []
      }
      bubble_locations_staging: {
        Row: {
          active: boolean | null
          address_city: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          client_bubble_id: string | null
          geofence_data: Json | null
          id: string
          imported_at: string | null
          location_name: string | null
          migration_session_id: string | null
          processed: boolean | null
          raw_data: Json
          validation_errors: Json | null
        }
        Insert: {
          active?: boolean | null
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          client_bubble_id?: string | null
          geofence_data?: Json | null
          id?: string
          imported_at?: string | null
          location_name?: string | null
          migration_session_id?: string | null
          processed?: boolean | null
          raw_data: Json
          validation_errors?: Json | null
        }
        Update: {
          active?: boolean | null
          address_city?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          client_bubble_id?: string | null
          geofence_data?: Json | null
          id?: string
          imported_at?: string | null
          location_name?: string | null
          migration_session_id?: string | null
          processed?: boolean | null
          raw_data?: Json
          validation_errors?: Json | null
        }
        Relationships: []
      }
      bubble_payouts: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          "1099 amount": number | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          contract_signed_q: string | null
          "Created Date": string | null
          custom_fields: string | null
          Deductions: number | null
          deleted_q: string | null
          "Deleted?": string | null
          "Early cashout": boolean | null
          "Early cashout fee": number | null
          "Final amount": number | null
          "Gross pay": number | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          "Net pay": number | null
          notes: string | null
          Notes: string | null
          "Payment date": string | null
          "Payment method": string | null
          payment_terms: string | null
          "Processing fee": number | null
          profile_complete_q: string | null
          "Related valet": string | null
          Status: string | null
          "Tax withholding": number | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: number | null
          uuid_id: string | null
          "Week number": number | null
          Year: number | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          "1099 amount"?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          Deductions?: number | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Early cashout"?: boolean | null
          "Early cashout fee"?: number | null
          "Final amount"?: number | null
          "Gross pay"?: number | null
          id: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          "Net pay"?: number | null
          notes?: string | null
          Notes?: string | null
          "Payment date"?: string | null
          "Payment method"?: string | null
          payment_terms?: string | null
          "Processing fee"?: number | null
          profile_complete_q?: string | null
          "Related valet"?: string | null
          Status?: string | null
          "Tax withholding"?: number | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: number | null
          uuid_id?: string | null
          "Week number"?: number | null
          Year?: number | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          "1099 amount"?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          Deductions?: number | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Early cashout"?: boolean | null
          "Early cashout fee"?: number | null
          "Final amount"?: number | null
          "Gross pay"?: number | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          "Net pay"?: number | null
          notes?: string | null
          Notes?: string | null
          "Payment date"?: string | null
          "Payment method"?: string | null
          payment_terms?: string | null
          "Processing fee"?: number | null
          profile_complete_q?: string | null
          "Related valet"?: string | null
          Status?: string | null
          "Tax withholding"?: number | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: number | null
          uuid_id?: string | null
          "Week number"?: number | null
          Year?: number | null
        }
        Relationships: []
      }
      bubble_products: {
        Row: {
          accepted_t_and_c: boolean | null
          active: boolean | null
          add_cc_tips_in_revenue: boolean | null
          additional_information: string | null
          address: string | null
          approved: boolean | null
          approved_by: string | null
          approved_by_kot: boolean | null
          archived: boolean | null
          background_check_completed: boolean | null
          base_pay_rate: number | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          cash_tips_enabled: boolean | null
          cc_tips_enabled: boolean | null
          charge_rate: number | null
          charge_type: string | null
          client: string | null
          client_id: string | null
          contract_signed: boolean | null
          created_at: string | null
          created_by: string | null
          created_date: string | null
          custom_fields: Json | null
          dataset: string | null
          default_hours: number | null
          deleted: boolean | null
          description: string | null
          id: string
          location: string | null
          metadata: Json | null
          modified_date: string | null
          name: string | null
          notes: string | null
          pay_type: string | null
          payment_terms: string | null
          position_type: string | null
          profile_complete: boolean | null
          raw_data: Json | null
          related_client: string | null
          synced_at: string | null
          terms_accepted: boolean | null
          test_mode: boolean | null
          tip_amount: number | null
          tips_enabled: boolean | null
          updated_at: string | null
        }
        Insert: {
          accepted_t_and_c?: boolean | null
          active?: boolean | null
          add_cc_tips_in_revenue?: boolean | null
          additional_information?: string | null
          address?: string | null
          approved?: boolean | null
          approved_by?: string | null
          approved_by_kot?: boolean | null
          archived?: boolean | null
          background_check_completed?: boolean | null
          base_pay_rate?: number | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          cash_tips_enabled?: boolean | null
          cc_tips_enabled?: boolean | null
          charge_rate?: number | null
          charge_type?: string | null
          client?: string | null
          client_id?: string | null
          contract_signed?: boolean | null
          created_at?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: Json | null
          dataset?: string | null
          default_hours?: number | null
          deleted?: boolean | null
          description?: string | null
          id?: string
          location?: string | null
          metadata?: Json | null
          modified_date?: string | null
          name?: string | null
          notes?: string | null
          pay_type?: string | null
          payment_terms?: string | null
          position_type?: string | null
          profile_complete?: boolean | null
          raw_data?: Json | null
          related_client?: string | null
          synced_at?: string | null
          terms_accepted?: boolean | null
          test_mode?: boolean | null
          tip_amount?: number | null
          tips_enabled?: boolean | null
          updated_at?: string | null
        }
        Update: {
          accepted_t_and_c?: boolean | null
          active?: boolean | null
          add_cc_tips_in_revenue?: boolean | null
          additional_information?: string | null
          address?: string | null
          approved?: boolean | null
          approved_by?: string | null
          approved_by_kot?: boolean | null
          archived?: boolean | null
          background_check_completed?: boolean | null
          base_pay_rate?: number | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          cash_tips_enabled?: boolean | null
          cc_tips_enabled?: boolean | null
          charge_rate?: number | null
          charge_type?: string | null
          client?: string | null
          client_id?: string | null
          contract_signed?: boolean | null
          created_at?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: Json | null
          dataset?: string | null
          default_hours?: number | null
          deleted?: boolean | null
          description?: string | null
          id?: string
          location?: string | null
          metadata?: Json | null
          modified_date?: string | null
          name?: string | null
          notes?: string | null
          pay_type?: string | null
          payment_terms?: string | null
          position_type?: string | null
          profile_complete?: boolean | null
          raw_data?: Json | null
          related_client?: string | null
          synced_at?: string | null
          terms_accepted?: boolean | null
          test_mode?: boolean | null
          tip_amount?: number | null
          tips_enabled?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      bubble_products_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_ratings: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          Anonymous: boolean | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          Comments: string | null
          contract_signed_q: string | null
          "Created Date": string | null
          custom_fields: string | null
          deleted_q: string | null
          "Deleted?": string | null
          Flagged: boolean | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          notes: string | null
          Notes: string | null
          payment_terms: string | null
          profile_complete_q: string | null
          Rating: number | null
          "Rating type": string | null
          "Related assignment": string | null
          "Related client": string | null
          "Related valet": string | null
          Response: string | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          Anonymous?: boolean | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          Comments?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Flagged?: boolean | null
          id: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          Rating?: number | null
          "Rating type"?: string | null
          "Related assignment"?: string | null
          "Related client"?: string | null
          "Related valet"?: string | null
          Response?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          Anonymous?: boolean | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          Comments?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          Flagged?: boolean | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          profile_complete_q?: string | null
          Rating?: number | null
          "Rating type"?: string | null
          "Related assignment"?: string | null
          "Related client"?: string | null
          "Related valet"?: string | null
          Response?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
        }
        Relationships: []
      }
      bubble_recruits: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Application date": string | null
          approved: boolean | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          availability: Json | null
          background_check_completed_q: string | null
          birthdate: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          cellphone: string | null
          city: string | null
          contract: string | null
          contract_signed_q: string | null
          "Created Date": string | null
          created_by: string | null
          created_date: string | null
          custom_fields: string | null
          deleted_q: string | null
          "Deleted?": string | null
          development_1_assignment: string | null
          development_2_assignment: string | null
          dl_s_state: string | null
          driver_s_license_number: string | null
          email: string | null
          Email: string | null
          experience: Json | null
          "First name": string | null
          first_name: string | null
          have_another_job: boolean | null
          height: string | null
          "Hire date": string | null
          id: string
          "Interview date": string | null
          "Last name": string | null
          last_name: string | null
          Location: string | null
          metadata: string | null
          middle_name: string | null
          "Modified Date": string | null
          modified_date: string | null
          mvr: string | null
          name: string | null
          notes: string | null
          Notes: string | null
          payment_terms: string | null
          Phone: string | null
          picture_of_license: string | null
          profile_complete_q: string | null
          profile_picture: string | null
          raw_data: Json | null
          recruit_status: string | null
          Recruiter: string | null
          "Rejection reason": string | null
          related_co_signer: Json | null
          related_notes: Json | null
          related_stage_assignment: string | null
          signature: string | null
          Source: string | null
          specific_location: Json | null
          state: string | null
          Status: string | null
          street_address: Json | null
          student: boolean | null
          synced_at: string | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          uuid_id: string | null
          valet_profile: string | null
          weight: number | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Application date"?: string | null
          approved?: boolean | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          availability?: Json | null
          background_check_completed_q?: string | null
          birthdate?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          cellphone?: string | null
          city?: string | null
          contract?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          development_1_assignment?: string | null
          development_2_assignment?: string | null
          dl_s_state?: string | null
          driver_s_license_number?: string | null
          email?: string | null
          Email?: string | null
          experience?: Json | null
          "First name"?: string | null
          first_name?: string | null
          have_another_job?: boolean | null
          height?: string | null
          "Hire date"?: string | null
          id?: string
          "Interview date"?: string | null
          "Last name"?: string | null
          last_name?: string | null
          Location?: string | null
          metadata?: string | null
          middle_name?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          mvr?: string | null
          name?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          Phone?: string | null
          picture_of_license?: string | null
          profile_complete_q?: string | null
          profile_picture?: string | null
          raw_data?: Json | null
          recruit_status?: string | null
          Recruiter?: string | null
          "Rejection reason"?: string | null
          related_co_signer?: Json | null
          related_notes?: Json | null
          related_stage_assignment?: string | null
          signature?: string | null
          Source?: string | null
          specific_location?: Json | null
          state?: string | null
          Status?: string | null
          street_address?: Json | null
          student?: boolean | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
          valet_profile?: string | null
          weight?: number | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Application date"?: string | null
          approved?: boolean | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          availability?: Json | null
          background_check_completed_q?: string | null
          birthdate?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          cellphone?: string | null
          city?: string | null
          contract?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          development_1_assignment?: string | null
          development_2_assignment?: string | null
          dl_s_state?: string | null
          driver_s_license_number?: string | null
          email?: string | null
          Email?: string | null
          experience?: Json | null
          "First name"?: string | null
          first_name?: string | null
          have_another_job?: boolean | null
          height?: string | null
          "Hire date"?: string | null
          id?: string
          "Interview date"?: string | null
          "Last name"?: string | null
          last_name?: string | null
          Location?: string | null
          metadata?: string | null
          middle_name?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          mvr?: string | null
          name?: string | null
          notes?: string | null
          Notes?: string | null
          payment_terms?: string | null
          Phone?: string | null
          picture_of_license?: string | null
          profile_complete_q?: string | null
          profile_picture?: string | null
          raw_data?: Json | null
          recruit_status?: string | null
          Recruiter?: string | null
          "Rejection reason"?: string | null
          related_co_signer?: Json | null
          related_notes?: Json | null
          related_stage_assignment?: string | null
          signature?: string | null
          Source?: string | null
          specific_location?: Json | null
          state?: string | null
          Status?: string | null
          street_address?: Json | null
          student?: boolean | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          uuid_id?: string | null
          valet_profile?: string | null
          weight?: number | null
        }
        Relationships: []
      }
      bubble_recruits_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_rosters: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          accepted_t_and_c: string | null
          "Access level": string | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          background_check_completed_q: string | null
          "Badge earned date": string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          Certified: boolean | null
          client: string | null
          Client: string | null
          contract_signed_q: string | null
          "Created Date": string | null
          created_by: string | null
          created_date: string | null
          custom_fields: string | null
          dataset: string | null
          deleted_q: string | null
          "Deleted?": string | null
          "End date": string | null
          id: string
          Location: string | null
          metadata: string | null
          "Modified Date": string | null
          modified_date: string | null
          notes: string | null
          Notes: string | null
          pay_rate: number | null
          payment_terms: string | null
          "Performance score": number | null
          product: string | null
          profile_complete_q: string | null
          raw_data: Json | null
          "Related client": string | null
          "Related valet": string | null
          "Start date": string | null
          Status: string | null
          synced_at: string | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          "Training completed": boolean | null
          valet: string | null
          valet_name: string | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          "Access level"?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          "Badge earned date"?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          Certified?: boolean | null
          client?: string | null
          Client?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "End date"?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          notes?: string | null
          Notes?: string | null
          pay_rate?: number | null
          payment_terms?: string | null
          "Performance score"?: number | null
          product?: string | null
          profile_complete_q?: string | null
          raw_data?: Json | null
          "Related client"?: string | null
          "Related valet"?: string | null
          "Start date"?: string | null
          Status?: string | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          "Training completed"?: boolean | null
          valet?: string | null
          valet_name?: string | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          accepted_t_and_c?: string | null
          "Access level"?: string | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          background_check_completed_q?: string | null
          "Badge earned date"?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          Certified?: boolean | null
          client?: string | null
          Client?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_by?: string | null
          created_date?: string | null
          custom_fields?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "End date"?: string | null
          id?: string
          Location?: string | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          notes?: string | null
          Notes?: string | null
          pay_rate?: number | null
          payment_terms?: string | null
          "Performance score"?: number | null
          product?: string | null
          profile_complete_q?: string | null
          raw_data?: Json | null
          "Related client"?: string | null
          "Related valet"?: string | null
          "Start date"?: string | null
          Status?: string | null
          synced_at?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          "Training completed"?: boolean | null
          valet?: string | null
          valet_name?: string | null
        }
        Relationships: []
      }
      bubble_rosters_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_sales: {
        Row: {
          bubble_id: string
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_id: string
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_id?: string
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_schema_reference: {
        Row: {
          analyzed_at: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          column_name: string
          dataset_name: string
          field_name: string
          field_types: Json | null
          first_seen: string | null
          frequency_percent: string | null
          id: string
          is_array: boolean | null
          is_nullable: boolean | null
          last_seen: string | null
          occurrences: number | null
          postgres_type: string
          sample_values: Json | null
          table_name: string
        }
        Insert: {
          analyzed_at?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          column_name: string
          dataset_name: string
          field_name: string
          field_types?: Json | null
          first_seen?: string | null
          frequency_percent?: string | null
          id?: string
          is_array?: boolean | null
          is_nullable?: boolean | null
          last_seen?: string | null
          occurrences?: number | null
          postgres_type: string
          sample_values?: Json | null
          table_name: string
        }
        Update: {
          analyzed_at?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          column_name?: string
          dataset_name?: string
          field_name?: string
          field_types?: Json | null
          first_seen?: string | null
          frequency_percent?: string | null
          id?: string
          is_array?: boolean | null
          is_nullable?: boolean | null
          last_seen?: string | null
          occurrences?: number | null
          postgres_type?: string
          sample_values?: Json | null
          table_name?: string
        }
        Relationships: []
      }
      bubble_table_aggregates: {
        Row: {
          active_users_count: number | null
          admin_user_count: number | null
          all_users: Json | null
          all_users_count: number | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          created_by: string | null
          created_date: string | null
          id: string
          inactive_user_count: number | null
          modified_date: string | null
        }
        Insert: {
          active_users_count?: number | null
          admin_user_count?: number | null
          all_users?: Json | null
          all_users_count?: number | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          created_by?: string | null
          created_date?: string | null
          id?: string
          inactive_user_count?: number | null
          modified_date?: string | null
        }
        Update: {
          active_users_count?: number | null
          admin_user_count?: number | null
          all_users?: Json | null
          all_users_count?: number | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          created_by?: string | null
          created_date?: string | null
          id?: string
          inactive_user_count?: number | null
          modified_date?: string | null
        }
        Relationships: []
      }
      bubble_totals: {
        Row: {
          bubble_id: string
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_id: string
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_id?: string
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_users: {
        Row: {
          _bubble_id: string | null
          _imported_at: string | null
          _version: number | null
          "44 day active": boolean | null
          "Accepted t&c": string | null
          accepted_t_and_c: string | null
          accepted_t_c: boolean | null
          active: boolean | null
          Active: boolean | null
          active_q: string | null
          "Active?": string | null
          "AddCCTipsInRevenue?": string | null
          "Additional information": string | null
          additional_information: string | null
          address: Json | null
          Address: string | null
          "Approved by": string | null
          "Approved by KOT?": string | null
          "Approved?": string | null
          archived_q: string | null
          "Archived?": string | null
          authentication: string | null
          "Background check completed?": string | null
          background_check_completed_q: string | null
          "Badge count": number | null
          "balance owed": string | null
          balance_owed: number | null
          "Banking info complete": boolean | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          "Cash Tips": string | null
          "CC Tips": string | null
          client: string | null
          Client: string | null
          clients: Json | null
          Clients: string | null
          contract_signed_q: string | null
          "Created Date": string | null
          created_date: string | null
          "Cred Email": string | null
          cred_email: string | null
          custom_fields: string | null
          customers: Json | null
          Customers: string | null
          dataset: string | null
          deleted_q: string | null
          "Deleted?": string | null
          "Discord id": string | null
          discord_id: string | null
          dl: string | null
          "DL#": number | null
          dob: string | null
          DOB: string | null
          email: string | null
          "Emergency contact name": string | null
          "Emergency contact phone": string | null
          enablenotification: boolean | null
          "EnableNotification?": boolean | null
          "first name": string | null
          "First name": string | null
          first_name: string | null
          id: string
          isadmin: boolean | null
          "IsAdmin?": boolean | null
          isapproved: boolean | null
          "IsApproved?": boolean | null
          isdeveloper: boolean | null
          "IsDeveloper?": boolean | null
          ispayrollmanager: boolean | null
          "IsPayrollManager?": number | null
          "Last assignment center date": string | null
          "Last assignment date": string | null
          "Last customer": string | null
          "Last month": string | null
          "last name": string | null
          "Last name": string | null
          last_assignment_center_date: string | null
          last_customer: string | null
          last_month: string | null
          last_name: string | null
          Location: string | null
          "Manual transmission?": boolean | null
          manual_transmission: boolean | null
          metadata: string | null
          "Modified Date": string | null
          modified_date: string | null
          name: string | null
          Name: string | null
          notes: string | null
          Notes: string | null
          "Odv valet contract signed?": boolean | null
          "Odv valet contract url": string | null
          odv_valet_contract_signed: boolean | null
          odv_valet_contract_url: string | null
          payment_terms: string | null
          Phone: string | null
          "Phone Number": string | null
          phone_number: string | null
          "Power Score": number | null
          "Profile complete": boolean | null
          "Profile complete?": string | null
          "Profile Complete?": boolean | null
          profile_complete: boolean | null
          profile_complete_q: string | null
          profilepic: string | null
          ProfilePic: string | null
          raw_data: Json | null
          "related claims": string | null
          "related valet contract": string | null
          related_claims: Json | null
          related_notes: Json | null
          related_recruit_profile: string | null
          related_valet_contract: string | null
          Role: string | null
          salesaccountmanager: boolean | null
          "SalesAccountManager?": boolean | null
          "Shift decline count": number | null
          shift_decline_count: number | null
          showloader: boolean | null
          "ShowLoader?": boolean | null
          ss: string | null
          "SS#": number | null
          start_date: string | null
          "Terms accepted": string | null
          terms_accepted: string | null
          test_mode_q: string | null
          "Tip amount": string | null
          Tips: string | null
          "Total shifts": string | null
          "Total XP": number | null
          total_shifts: Json | null
          uniform: string | null
          Uniform: string | null
          "User type": string | null
          user_signed_up: string | null
          user_type: string | null
          uuid_id: string | null
          "Valet contract signature img": string | null
          valet_contract_signature_img: string | null
          viewclient: string | null
          ViewClient: string | null
          viewvalet: string | null
          ViewValet: string | null
          viewweek: number | null
          ViewWeek: string | null
          viewyear: number | null
          ViewYear: string | null
          "W9 contract file": string | null
          w9_contract_file: string | null
          w9_contract_signed: boolean | null
          "W9-contract-signed?": boolean | null
          workmarket_id: string | null
          "Years of service": number | null
        }
        Insert: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          "44 day active"?: boolean | null
          "Accepted t&c"?: string | null
          accepted_t_and_c?: string | null
          accepted_t_c?: boolean | null
          active?: boolean | null
          Active?: boolean | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          address?: Json | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          authentication?: string | null
          "Background check completed?"?: string | null
          background_check_completed_q?: string | null
          "Badge count"?: number | null
          "balance owed"?: string | null
          balance_owed?: number | null
          "Banking info complete"?: boolean | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          client?: string | null
          Client?: string | null
          clients?: Json | null
          Clients?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_date?: string | null
          "Cred Email"?: string | null
          cred_email?: string | null
          custom_fields?: string | null
          customers?: Json | null
          Customers?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Discord id"?: string | null
          discord_id?: string | null
          dl?: string | null
          "DL#"?: number | null
          dob?: string | null
          DOB?: string | null
          email?: string | null
          "Emergency contact name"?: string | null
          "Emergency contact phone"?: string | null
          enablenotification?: boolean | null
          "EnableNotification?"?: boolean | null
          "first name"?: string | null
          "First name"?: string | null
          first_name?: string | null
          id: string
          isadmin?: boolean | null
          "IsAdmin?"?: boolean | null
          isapproved?: boolean | null
          "IsApproved?"?: boolean | null
          isdeveloper?: boolean | null
          "IsDeveloper?"?: boolean | null
          ispayrollmanager?: boolean | null
          "IsPayrollManager?"?: number | null
          "Last assignment center date"?: string | null
          "Last assignment date"?: string | null
          "Last customer"?: string | null
          "Last month"?: string | null
          "last name"?: string | null
          "Last name"?: string | null
          last_assignment_center_date?: string | null
          last_customer?: string | null
          last_month?: string | null
          last_name?: string | null
          Location?: string | null
          "Manual transmission?"?: boolean | null
          manual_transmission?: boolean | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          name?: string | null
          Name?: string | null
          notes?: string | null
          Notes?: string | null
          "Odv valet contract signed?"?: boolean | null
          "Odv valet contract url"?: string | null
          odv_valet_contract_signed?: boolean | null
          odv_valet_contract_url?: string | null
          payment_terms?: string | null
          Phone?: string | null
          "Phone Number"?: string | null
          phone_number?: string | null
          "Power Score"?: number | null
          "Profile complete"?: boolean | null
          "Profile complete?"?: string | null
          "Profile Complete?"?: boolean | null
          profile_complete?: boolean | null
          profile_complete_q?: string | null
          profilepic?: string | null
          ProfilePic?: string | null
          raw_data?: Json | null
          "related claims"?: string | null
          "related valet contract"?: string | null
          related_claims?: Json | null
          related_notes?: Json | null
          related_recruit_profile?: string | null
          related_valet_contract?: string | null
          Role?: string | null
          salesaccountmanager?: boolean | null
          "SalesAccountManager?"?: boolean | null
          "Shift decline count"?: number | null
          shift_decline_count?: number | null
          showloader?: boolean | null
          "ShowLoader?"?: boolean | null
          ss?: string | null
          "SS#"?: number | null
          start_date?: string | null
          "Terms accepted"?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          "Total shifts"?: string | null
          "Total XP"?: number | null
          total_shifts?: Json | null
          uniform?: string | null
          Uniform?: string | null
          "User type"?: string | null
          user_signed_up?: string | null
          user_type?: string | null
          uuid_id?: string | null
          "Valet contract signature img"?: string | null
          valet_contract_signature_img?: string | null
          viewclient?: string | null
          ViewClient?: string | null
          viewvalet?: string | null
          ViewValet?: string | null
          viewweek?: number | null
          ViewWeek?: string | null
          viewyear?: number | null
          ViewYear?: string | null
          "W9 contract file"?: string | null
          w9_contract_file?: string | null
          w9_contract_signed?: boolean | null
          "W9-contract-signed?"?: boolean | null
          workmarket_id?: string | null
          "Years of service"?: number | null
        }
        Update: {
          _bubble_id?: string | null
          _imported_at?: string | null
          _version?: number | null
          "44 day active"?: boolean | null
          "Accepted t&c"?: string | null
          accepted_t_and_c?: string | null
          accepted_t_c?: boolean | null
          active?: boolean | null
          Active?: boolean | null
          active_q?: string | null
          "Active?"?: string | null
          "AddCCTipsInRevenue?"?: string | null
          "Additional information"?: string | null
          additional_information?: string | null
          address?: Json | null
          Address?: string | null
          "Approved by"?: string | null
          "Approved by KOT?"?: string | null
          "Approved?"?: string | null
          archived_q?: string | null
          "Archived?"?: string | null
          authentication?: string | null
          "Background check completed?"?: string | null
          background_check_completed_q?: string | null
          "Badge count"?: number | null
          "balance owed"?: string | null
          balance_owed?: number | null
          "Banking info complete"?: boolean | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          "Cash Tips"?: string | null
          "CC Tips"?: string | null
          client?: string | null
          Client?: string | null
          clients?: Json | null
          Clients?: string | null
          contract_signed_q?: string | null
          "Created Date"?: string | null
          created_date?: string | null
          "Cred Email"?: string | null
          cred_email?: string | null
          custom_fields?: string | null
          customers?: Json | null
          Customers?: string | null
          dataset?: string | null
          deleted_q?: string | null
          "Deleted?"?: string | null
          "Discord id"?: string | null
          discord_id?: string | null
          dl?: string | null
          "DL#"?: number | null
          dob?: string | null
          DOB?: string | null
          email?: string | null
          "Emergency contact name"?: string | null
          "Emergency contact phone"?: string | null
          enablenotification?: boolean | null
          "EnableNotification?"?: boolean | null
          "first name"?: string | null
          "First name"?: string | null
          first_name?: string | null
          id?: string
          isadmin?: boolean | null
          "IsAdmin?"?: boolean | null
          isapproved?: boolean | null
          "IsApproved?"?: boolean | null
          isdeveloper?: boolean | null
          "IsDeveloper?"?: boolean | null
          ispayrollmanager?: boolean | null
          "IsPayrollManager?"?: number | null
          "Last assignment center date"?: string | null
          "Last assignment date"?: string | null
          "Last customer"?: string | null
          "Last month"?: string | null
          "last name"?: string | null
          "Last name"?: string | null
          last_assignment_center_date?: string | null
          last_customer?: string | null
          last_month?: string | null
          last_name?: string | null
          Location?: string | null
          "Manual transmission?"?: boolean | null
          manual_transmission?: boolean | null
          metadata?: string | null
          "Modified Date"?: string | null
          modified_date?: string | null
          name?: string | null
          Name?: string | null
          notes?: string | null
          Notes?: string | null
          "Odv valet contract signed?"?: boolean | null
          "Odv valet contract url"?: string | null
          odv_valet_contract_signed?: boolean | null
          odv_valet_contract_url?: string | null
          payment_terms?: string | null
          Phone?: string | null
          "Phone Number"?: string | null
          phone_number?: string | null
          "Power Score"?: number | null
          "Profile complete"?: boolean | null
          "Profile complete?"?: string | null
          "Profile Complete?"?: boolean | null
          profile_complete?: boolean | null
          profile_complete_q?: string | null
          profilepic?: string | null
          ProfilePic?: string | null
          raw_data?: Json | null
          "related claims"?: string | null
          "related valet contract"?: string | null
          related_claims?: Json | null
          related_notes?: Json | null
          related_recruit_profile?: string | null
          related_valet_contract?: string | null
          Role?: string | null
          salesaccountmanager?: boolean | null
          "SalesAccountManager?"?: boolean | null
          "Shift decline count"?: number | null
          shift_decline_count?: number | null
          showloader?: boolean | null
          "ShowLoader?"?: boolean | null
          ss?: string | null
          "SS#"?: number | null
          start_date?: string | null
          "Terms accepted"?: string | null
          terms_accepted?: string | null
          test_mode_q?: string | null
          "Tip amount"?: string | null
          Tips?: string | null
          "Total shifts"?: string | null
          "Total XP"?: number | null
          total_shifts?: Json | null
          uniform?: string | null
          Uniform?: string | null
          "User type"?: string | null
          user_signed_up?: string | null
          user_type?: string | null
          uuid_id?: string | null
          "Valet contract signature img"?: string | null
          valet_contract_signature_img?: string | null
          viewclient?: string | null
          ViewClient?: string | null
          viewvalet?: string | null
          ViewValet?: string | null
          viewweek?: number | null
          ViewWeek?: string | null
          viewyear?: number | null
          ViewYear?: string | null
          "W9 contract file"?: string | null
          w9_contract_file?: string | null
          w9_contract_signed?: boolean | null
          "W9-contract-signed?"?: boolean | null
          workmarket_id?: string | null
          "Years of service"?: number | null
        }
        Relationships: []
      }
      bubble_users_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_valet_invoices: {
        Row: {
          amount: number | null
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          created_by: string | null
          created_date: string | null
          date: string | null
          id: string
          modified_date: string | null
          payment_request_number: string | null
          related_assignments: Json | null
          related_payroll: string | null
          related_valet: string | null
          uniform_order: string | null
          valet_invoice_status: string | null
          valet_name: string | null
          week: number | null
          year: number | null
        }
        Insert: {
          amount?: number | null
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          created_by?: string | null
          created_date?: string | null
          date?: string | null
          id?: string
          modified_date?: string | null
          payment_request_number?: string | null
          related_assignments?: Json | null
          related_payroll?: string | null
          related_valet?: string | null
          uniform_order?: string | null
          valet_invoice_status?: string | null
          valet_name?: string | null
          week?: number | null
          year?: number | null
        }
        Update: {
          amount?: number | null
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          created_by?: string | null
          created_date?: string | null
          date?: string | null
          id?: string
          modified_date?: string | null
          payment_request_number?: string | null
          related_assignments?: Json | null
          related_payroll?: string | null
          related_valet?: string | null
          uniform_order?: string | null
          valet_invoice_status?: string | null
          valet_name?: string | null
          week?: number | null
          year?: number | null
        }
        Relationships: []
      }
      bubble_valet_invoices_jsonb: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          data: Json
          id: string
          imported_at: string | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          data: Json
          id?: string
          imported_at?: string | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          data?: Json
          id?: string
          imported_at?: string | null
        }
        Relationships: []
      }
      bubble_valets_backup: {
        Row: {
          backup_timestamp: string | null
          bubble_created_date: string | null
          bubble_id: string | null
          bubble_modified_date: string | null
          bubble_unique_id: string
          email: string | null
          hire_date: string | null
          id: number
          phone: string | null
          raw_data: Json
          status: string | null
          uuid_id: string | null
          valet_name: string | null
        }
        Insert: {
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id: string
          email?: string | null
          hire_date?: string | null
          id?: number
          phone?: string | null
          raw_data: Json
          status?: string | null
          uuid_id?: string | null
          valet_name?: string | null
        }
        Update: {
          backup_timestamp?: string | null
          bubble_created_date?: string | null
          bubble_id?: string | null
          bubble_modified_date?: string | null
          bubble_unique_id?: string
          email?: string | null
          hire_date?: string | null
          id?: number
          phone?: string | null
          raw_data?: Json
          status?: string | null
          uuid_id?: string | null
          valet_name?: string | null
        }
        Relationships: []
      }
      bubble_valets_staging: {
        Row: {
          bubble_created_date: string | null
          bubble_id: string
          bubble_modified_date: string | null
          certifications: Json | null
          email: string | null
          employee_id: string | null
          first_name: string | null
          hire_date: string | null
          hourly_rate: number | null
          id: string
          imported_at: string | null
          last_name: string | null
          location: string | null
          migration_session_id: string | null
          phone: string | null
          processed: boolean | null
          raw_data: Json
          status: string | null
          validation_errors: Json | null
        }
        Insert: {
          bubble_created_date?: string | null
          bubble_id: string
          bubble_modified_date?: string | null
          certifications?: Json | null
          email?: string | null
          employee_id?: string | null
          first_name?: string | null
          hire_date?: string | null
          hourly_rate?: number | null
          id?: string
          imported_at?: string | null
          last_name?: string | null
          location?: string | null
          migration_session_id?: string | null
          phone?: string | null
          processed?: boolean | null
          raw_data: Json
          status?: string | null
          validation_errors?: Json | null
        }
        Update: {
          bubble_created_date?: string | null
          bubble_id?: string
          bubble_modified_date?: string | null
          certifications?: Json | null
          email?: string | null
          employee_id?: string | null
          first_name?: string | null
          hire_date?: string | null
          hourly_rate?: number | null
          id?: string
          imported_at?: string | null
          last_name?: string | null
          location?: string | null
          migration_session_id?: string | null
          phone?: string | null
          processed?: boolean | null
          raw_data?: Json
          status?: string | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      business_rules: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string | null
          id: string
          is_active: boolean | null
          priority: number | null
          rule_category: string
          rule_name: string
        }
        Insert: {
          actions: Json
          conditions: Json
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          rule_category: string
          rule_name: string
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          rule_category?: string
          rule_name?: string
        }
        Relationships: []
      }
      capability_types: {
        Row: {
          code: string
          color: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          permissions: string[] | null
        }
        Insert: {
          code: string
          color?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          permissions?: string[] | null
        }
        Update: {
          code?: string
          color?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          permissions?: string[] | null
        }
        Relationships: []
      }
      cash_flow_forecast: {
        Row: {
          accuracy_score: number | null
          actual_inflow: number | null
          actual_outflow: number | null
          confidence: number
          created_at: string | null
          cumulative_cash_flow: number | null
          date: string
          expected_inflow: number
          expected_net_flow: number | null
          expected_outflow: number
          forecast_type: string | null
          id: string
          model_version: string | null
          training_data_end_date: string | null
          updated_at: string | null
        }
        Insert: {
          accuracy_score?: number | null
          actual_inflow?: number | null
          actual_outflow?: number | null
          confidence: number
          created_at?: string | null
          cumulative_cash_flow?: number | null
          date: string
          expected_inflow: number
          expected_net_flow?: number | null
          expected_outflow: number
          forecast_type?: string | null
          id?: string
          model_version?: string | null
          training_data_end_date?: string | null
          updated_at?: string | null
        }
        Update: {
          accuracy_score?: number | null
          actual_inflow?: number | null
          actual_outflow?: number | null
          confidence?: number
          created_at?: string | null
          cumulative_cash_flow?: number | null
          date?: string
          expected_inflow?: number
          expected_net_flow?: number | null
          expected_outflow?: number
          forecast_type?: string | null
          id?: string
          model_version?: string | null
          training_data_end_date?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          assignment_id: string | null
          check_in_type: string
          created_at: string | null
          distance_from_target: number | null
          id: string
          is_geofence_valid: boolean | null
          location: Json
          notes: string | null
          photo_url: string | null
          timestamp: string | null
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          check_in_type: string
          created_at?: string | null
          distance_from_target?: number | null
          id?: string
          is_geofence_valid?: boolean | null
          location: Json
          notes?: string | null
          photo_url?: string | null
          timestamp?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          check_in_type?: string
          created_at?: string | null
          distance_from_target?: number | null
          id?: string
          is_geofence_valid?: boolean | null
          location?: Json
          notes?: string | null
          photo_url?: string | null
          timestamp?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "check_ins_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          assignment_id: string | null
          bubble_id: string | null
          client_id: string | null
          created_at: string | null
          deductible_amount: number | null
          description: string | null
          documents: string[] | null
          estimated_damage: number | null
          id: string
          incident_date: string | null
          incident_type: string | null
          insurance_claim_number: string | null
          photos: string[] | null
          resolution: string | null
          resolved_at: string | null
          severity: Database["public"]["Enums"]["claim_severity"] | null
          status: string | null
          updated_at: string | null
          valet_id: string | null
          witness_statements: Json | null
        }
        Insert: {
          assignment_id?: string | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          deductible_amount?: number | null
          description?: string | null
          documents?: string[] | null
          estimated_damage?: number | null
          id?: string
          incident_date?: string | null
          incident_type?: string | null
          insurance_claim_number?: string | null
          photos?: string[] | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["claim_severity"] | null
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
          witness_statements?: Json | null
        }
        Update: {
          assignment_id?: string | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          deductible_amount?: number | null
          description?: string | null
          documents?: string[] | null
          estimated_damage?: number | null
          id?: string
          incident_date?: string | null
          incident_type?: string | null
          insurance_claim_number?: string | null
          photos?: string[] | null
          resolution?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["claim_severity"] | null
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
          witness_statements?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "claims_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_instances: {
        Row: {
          capabilities: Json | null
          id: string
          last_seen: string | null
          status: string | null
          type: string | null
        }
        Insert: {
          capabilities?: Json | null
          id: string
          last_seen?: string | null
          status?: string | null
          type?: string | null
        }
        Update: {
          capabilities?: Json | null
          id?: string
          last_seen?: string | null
          status?: string | null
          type?: string | null
        }
        Relationships: []
      }
      claude_tasks: {
        Row: {
          claimed_by: string | null
          created_at: string | null
          description: string
          id: string
          status: string | null
        }
        Insert: {
          claimed_by?: string | null
          created_at?: string | null
          description: string
          id?: string
          status?: string | null
        }
        Update: {
          claimed_by?: string | null
          created_at?: string | null
          description?: string
          id?: string
          status?: string | null
        }
        Relationships: []
      }
      client_contacts: {
        Row: {
          client_id: string
          contact_type: string
          created_at: string | null
          department: string | null
          email: string | null
          id: string
          is_primary: boolean | null
          name: string
          notes: string | null
          phone: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          client_id: string
          contact_type: string
          created_at?: string | null
          department?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          name: string
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string
          contact_type?: string
          created_at?: string | null
          department?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          name?: string
          notes?: string | null
          phone?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_shift_blocks: {
        Row: {
          block_code: string | null
          bubble_id: string | null
          bubble_shift_id: string | null
          client_id: string
          created_at: string | null
          day_of_week: number | null
          description: string | null
          end_time: string
          id: string
          is_recurring: boolean | null
          max_valets: number | null
          metadata: Json | null
          min_valets: number | null
          name: string
          priority: number | null
          product_id: string | null
          recurrence_pattern: Json | null
          required_positions: string[] | null
          service_agreement_id: string | null
          service_category: string | null
          service_container: string | null
          start_time: string
          status: string | null
          updated_at: string | null
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          block_code?: string | null
          bubble_id?: string | null
          bubble_shift_id?: string | null
          client_id: string
          created_at?: string | null
          day_of_week?: number | null
          description?: string | null
          end_time: string
          id?: string
          is_recurring?: boolean | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name: string
          priority?: number | null
          product_id?: string | null
          recurrence_pattern?: Json | null
          required_positions?: string[] | null
          service_agreement_id?: string | null
          service_category?: string | null
          service_container?: string | null
          start_time: string
          status?: string | null
          updated_at?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          block_code?: string | null
          bubble_id?: string | null
          bubble_shift_id?: string | null
          client_id?: string
          created_at?: string | null
          day_of_week?: number | null
          description?: string | null
          end_time?: string
          id?: string
          is_recurring?: boolean | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name?: string
          priority?: number | null
          product_id?: string | null
          recurrence_pattern?: Json | null
          required_positions?: string[] | null
          service_agreement_id?: string | null
          service_category?: string | null
          service_container?: string | null
          start_time?: string
          status?: string | null
          updated_at?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_shift_blocks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_shift_blocks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_shift_blocks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_shift_blocks_service_agreement_id_fkey"
            columns: ["service_agreement_id"]
            isOneToOne: false
            referencedRelation: "service_agreements"
            referencedColumns: ["id"]
          },
        ]
      }
      client_shifts: {
        Row: {
          bubble_id: string | null
          client_id: string
          client_name: string | null
          created_at: string | null
          created_by: string | null
          day_of_week: string[] | null
          "End Date/Time": string | null
          firestore_client_id: string | null
          id: string
          is_active: boolean | null
          is_recurring: boolean | null
          location_name: string | null
          notes: string | null
          Product: string
          service_type: string | null
          standardProductName: string | null
          "Start Date/Time": string | null
          updated_at: string | null
          valet_count: number | null
        }
        Insert: {
          bubble_id?: string | null
          client_id: string
          client_name?: string | null
          created_at?: string | null
          created_by?: string | null
          day_of_week?: string[] | null
          "End Date/Time"?: string | null
          firestore_client_id?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          location_name?: string | null
          notes?: string | null
          Product: string
          service_type?: string | null
          standardProductName?: string | null
          "Start Date/Time"?: string | null
          updated_at?: string | null
          valet_count?: number | null
        }
        Update: {
          bubble_id?: string | null
          client_id?: string
          client_name?: string | null
          created_at?: string | null
          created_by?: string | null
          day_of_week?: string[] | null
          "End Date/Time"?: string | null
          firestore_client_id?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          location_name?: string | null
          notes?: string | null
          Product?: string
          service_type?: string | null
          standardProductName?: string | null
          "Start Date/Time"?: string | null
          updated_at?: string | null
          valet_count?: number | null
        }
        Relationships: []
      }
      client_valet_products: {
        Row: {
          active: boolean | null
          client_id: string | null
          created_at: string | null
          id: string
          product_id: string | null
          rate: number | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          active?: boolean | null
          client_id?: string | null
          created_at?: string | null
          id?: string
          product_id?: string | null
          rate?: number | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          active?: boolean | null
          client_id?: string | null
          created_at?: string | null
          id?: string
          product_id?: string | null
          rate?: number | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_valet_products_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_valet_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_valet_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_valet_products_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          active: boolean | null
          address: string | null
          agent_confidence: number | null
          agent_decisions: Json | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_notes: Json | null
          agent_priority: number | null
          attributes: Json | null
          auto_approve_trades: boolean | null
          automation_level: string | null
          billing_address: string | null
          billing_cycle: string | null
          bubble_id: string | null
          city: string | null
          clean_id: string | null
          client_type: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          default_rates: Json | null
          display_name: string | null
          event_history: Json | null
          id: string
          last_event_at: string | null
          location: Json | null
          name: string
          organization_name: string | null
          payment_terms: number | null
          primary_contact_email: string | null
          primary_contact_name: string | null
          primary_contact_phone: string | null
          priority: number | null
          requires_human_review: boolean | null
          service_types: string[] | null
          slug: string
          state: string | null
          status: string | null
          type: string | null
          updated_at: string | null
          webhook_url: string | null
          zip: string | null
        }
        Insert: {
          active?: boolean | null
          address?: string | null
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          agent_priority?: number | null
          attributes?: Json | null
          auto_approve_trades?: boolean | null
          automation_level?: string | null
          billing_address?: string | null
          billing_cycle?: string | null
          bubble_id?: string | null
          city?: string | null
          clean_id?: string | null
          client_type?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          default_rates?: Json | null
          display_name?: string | null
          event_history?: Json | null
          id?: string
          last_event_at?: string | null
          location?: Json | null
          name: string
          organization_name?: string | null
          payment_terms?: number | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          priority?: number | null
          requires_human_review?: boolean | null
          service_types?: string[] | null
          slug: string
          state?: string | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          webhook_url?: string | null
          zip?: string | null
        }
        Update: {
          active?: boolean | null
          address?: string | null
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          agent_priority?: number | null
          attributes?: Json | null
          auto_approve_trades?: boolean | null
          automation_level?: string | null
          billing_address?: string | null
          billing_cycle?: string | null
          bubble_id?: string | null
          city?: string | null
          clean_id?: string | null
          client_type?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          default_rates?: Json | null
          display_name?: string | null
          event_history?: Json | null
          id?: string
          last_event_at?: string | null
          location?: Json | null
          name?: string
          organization_name?: string | null
          payment_terms?: number | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          priority?: number | null
          requires_human_review?: boolean | null
          service_types?: string[] | null
          slug?: string
          state?: string | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          webhook_url?: string | null
          zip?: string | null
        }
        Relationships: []
      }
      communications: {
        Row: {
          ai_generated: boolean | null
          body: string | null
          created_at: string | null
          delivered_at: string | null
          from_id: string | null
          from_type: string
          id: number
          message_type: string
          read_at: string | null
          sent_at: string | null
          subject: string | null
          to_id: string | null
          to_type: string
        }
        Insert: {
          ai_generated?: boolean | null
          body?: string | null
          created_at?: string | null
          delivered_at?: string | null
          from_id?: string | null
          from_type: string
          id?: never
          message_type: string
          read_at?: string | null
          sent_at?: string | null
          subject?: string | null
          to_id?: string | null
          to_type: string
        }
        Update: {
          ai_generated?: boolean | null
          body?: string | null
          created_at?: string | null
          delivered_at?: string | null
          from_id?: string | null
          from_type?: string
          id?: never
          message_type?: string
          read_at?: string | null
          sent_at?: string | null
          subject?: string | null
          to_id?: string | null
          to_type?: string
        }
        Relationships: []
      }
      configuration_audit_log: {
        Row: {
          change_reason: string | null
          change_type: string
          changed_by: string | null
          created_at: string | null
          id: string
          new_values: Json | null
          old_values: Json | null
          record_id: string
          table_name: string
        }
        Insert: {
          change_reason?: string | null
          change_type: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          change_reason?: string | null
          change_type?: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      context_maps: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      contracts: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          ai_recommendations: Json | null
          ai_reviewed: boolean | null
          ai_risk_score: number | null
          auto_renew: boolean | null
          clean_id: string | null
          contract_number: string | null
          contract_text: string | null
          contract_type: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          document_url: string | null
          effective_date: string
          expiration_date: string | null
          id: string
          metadata: Json | null
          party_id: string | null
          party_type: string | null
          priority: number | null
          signature_data: Json | null
          signature_required: boolean | null
          signed_date: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          ai_recommendations?: Json | null
          ai_reviewed?: boolean | null
          ai_risk_score?: number | null
          auto_renew?: boolean | null
          clean_id?: string | null
          contract_number?: string | null
          contract_text?: string | null
          contract_type?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          document_url?: string | null
          effective_date: string
          expiration_date?: string | null
          id?: string
          metadata?: Json | null
          party_id?: string | null
          party_type?: string | null
          priority?: number | null
          signature_data?: Json | null
          signature_required?: boolean | null
          signed_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          ai_recommendations?: Json | null
          ai_reviewed?: boolean | null
          ai_risk_score?: number | null
          auto_renew?: boolean | null
          clean_id?: string | null
          contract_number?: string | null
          contract_text?: string | null
          contract_type?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          document_url?: string | null
          effective_date?: string
          expiration_date?: string | null
          id?: string
          metadata?: Json | null
          party_id?: string | null
          party_type?: string | null
          priority?: number | null
          signature_data?: Json | null
          signature_required?: boolean | null
          signed_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      crm: {
        Row: {
          agent_confidence: number | null
          agent_decisions: Json | null
          agent_metadata: Json | null
          agent_notes: Json | null
          automation_level: string | null
          clean_id: string | null
          client_id: string | null
          contact_name: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          event_history: Json | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          interaction_date: string
          interaction_type: string | null
          last_event_at: string | null
          metadata: Json | null
          next_steps: string | null
          notes: string | null
          opportunity_value: number | null
          outcome: string | null
          priority: number | null
          probability_percent: number | null
          requires_human_review: boolean | null
          status: string | null
          subject: string | null
          updated_at: string | null
          webhook_url: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          automation_level?: string | null
          clean_id?: string | null
          client_id?: string | null
          contact_name?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          event_history?: Json | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          interaction_date: string
          interaction_type?: string | null
          last_event_at?: string | null
          metadata?: Json | null
          next_steps?: string | null
          notes?: string | null
          opportunity_value?: number | null
          outcome?: string | null
          priority?: number | null
          probability_percent?: number | null
          requires_human_review?: boolean | null
          status?: string | null
          subject?: string | null
          updated_at?: string | null
          webhook_url?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          automation_level?: string | null
          clean_id?: string | null
          client_id?: string | null
          contact_name?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          event_history?: Json | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          interaction_date?: string
          interaction_type?: string | null
          last_event_at?: string | null
          metadata?: Json | null
          next_steps?: string | null
          notes?: string | null
          opportunity_value?: number | null
          outcome?: string | null
          priority?: number | null
          probability_percent?: number | null
          requires_human_review?: boolean | null
          status?: string | null
          subject?: string | null
          updated_at?: string | null
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      deductions: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          amount: number | null
          created_at: string | null
          deduction_type: string | null
          description: string | null
          id: string
          is_recurring: boolean | null
          recurring_frequency: string | null
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          amount?: number | null
          created_at?: string | null
          deduction_type?: string | null
          description?: string | null
          id?: string
          is_recurring?: boolean | null
          recurring_frequency?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          amount?: number | null
          created_at?: string | null
          deduction_type?: string | null
          description?: string | null
          id?: string
          is_recurring?: boolean | null
          recurring_frequency?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deductions_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      earnings: {
        Row: {
          amount: number
          assignment_id: string | null
          created_at: string | null
          earning_date: string
          earning_type: string | null
          hours: number | null
          id: string
          metadata: Json | null
          payout_id: string | null
          payroll_id: string | null
          rate: number | null
          status: string | null
          valet_id: string
        }
        Insert: {
          amount: number
          assignment_id?: string | null
          created_at?: string | null
          earning_date: string
          earning_type?: string | null
          hours?: number | null
          id?: string
          metadata?: Json | null
          payout_id?: string | null
          payroll_id?: string | null
          rate?: number | null
          status?: string | null
          valet_id: string
        }
        Update: {
          amount?: number
          assignment_id?: string | null
          created_at?: string | null
          earning_date?: string
          earning_type?: string | null
          hours?: number | null
          id?: string
          metadata?: Json | null
          payout_id?: string | null
          payroll_id?: string | null
          rate?: number | null
          status?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "earnings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "earnings_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "earnings_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "payouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "earnings_payroll_id_fkey"
            columns: ["payroll_id"]
            isOneToOne: false
            referencedRelation: "payrolls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "earnings_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_pickups: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          contact_info: Json | null
          created_at: string | null
          emergency_type: string
          id: string
          notes: string | null
          original_assignment_id: string | null
          replacement_valet_id: string | null
          reported_at: string | null
          resolved_at: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          contact_info?: Json | null
          created_at?: string | null
          emergency_type: string
          id?: string
          notes?: string | null
          original_assignment_id?: string | null
          replacement_valet_id?: string | null
          reported_at?: string | null
          resolved_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          contact_info?: Json | null
          created_at?: string | null
          emergency_type?: string
          id?: string
          notes?: string | null
          original_assignment_id?: string | null
          replacement_valet_id?: string | null
          reported_at?: string | null
          resolved_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "emergency_pickups_original_assignment_id_fkey"
            columns: ["original_assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "emergency_pickups_original_assignment_id_fkey"
            columns: ["original_assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "emergency_pickups_replacement_valet_id_fkey"
            columns: ["replacement_valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          agent_metadata: Json | null
          assigned_date: string | null
          assigned_to: string | null
          clean_id: string | null
          condition: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          equipment_name: string
          equipment_status: string | null
          equipment_type: string | null
          id: string
          last_maintenance_date: string | null
          location_id: string | null
          metadata: Json | null
          next_maintenance_date: string | null
          priority: number | null
          purchase_date: string | null
          purchase_price: number | null
          replacement_cost: number | null
          serial_number: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          assigned_date?: string | null
          assigned_to?: string | null
          clean_id?: string | null
          condition?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          equipment_name: string
          equipment_status?: string | null
          equipment_type?: string | null
          id?: string
          last_maintenance_date?: string | null
          location_id?: string | null
          metadata?: Json | null
          next_maintenance_date?: string | null
          priority?: number | null
          purchase_date?: string | null
          purchase_price?: number | null
          replacement_cost?: number | null
          serial_number?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          assigned_date?: string | null
          assigned_to?: string | null
          clean_id?: string | null
          condition?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          equipment_name?: string
          equipment_status?: string | null
          equipment_type?: string | null
          id?: string
          last_maintenance_date?: string | null
          location_id?: string | null
          metadata?: Json | null
          next_maintenance_date?: string | null
          priority?: number | null
          purchase_date?: string | null
          purchase_price?: number | null
          replacement_cost?: number | null
          serial_number?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipment_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          component: string | null
          created_at: string | null
          environment: string | null
          error_code: string | null
          error_message: string
          error_type: string | null
          file_path: string | null
          function_name: string | null
          id: string
          line_number: number | null
          metadata: Json | null
          request_id: string | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          session_id: string | null
          severity: string
          stack_trace: string | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          component?: string | null
          created_at?: string | null
          environment?: string | null
          error_code?: string | null
          error_message: string
          error_type?: string | null
          file_path?: string | null
          function_name?: string | null
          id?: string
          line_number?: number | null
          metadata?: Json | null
          request_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          severity: string
          stack_trace?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          component?: string | null
          created_at?: string | null
          environment?: string | null
          error_code?: string | null
          error_message?: string
          error_type?: string | null
          file_path?: string | null
          function_name?: string | null
          id?: string
          line_number?: number | null
          metadata?: Json | null
          request_id?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string | null
          severity?: string
          stack_trace?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_logs_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "error_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          assigned_valets: string[] | null
          breakdown_time: string | null
          bubble_id: string | null
          client_id: string | null
          created_at: string | null
          deposit_amount: number | null
          end_time: string | null
          event_date: string
          event_type: string | null
          final_price: number | null
          id: string
          lead_valet_id: string | null
          metadata: Json | null
          name: string
          quoted_price: number | null
          setup_time: string | null
          special_instructions: string | null
          start_time: string | null
          status: string | null
          updated_at: string | null
          valets_needed: number | null
          venue_name: string | null
        }
        Insert: {
          address?: string | null
          assigned_valets?: string[] | null
          breakdown_time?: string | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          deposit_amount?: number | null
          end_time?: string | null
          event_date: string
          event_type?: string | null
          final_price?: number | null
          id?: string
          lead_valet_id?: string | null
          metadata?: Json | null
          name: string
          quoted_price?: number | null
          setup_time?: string | null
          special_instructions?: string | null
          start_time?: string | null
          status?: string | null
          updated_at?: string | null
          valets_needed?: number | null
          venue_name?: string | null
        }
        Update: {
          address?: string | null
          assigned_valets?: string[] | null
          breakdown_time?: string | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          deposit_amount?: number | null
          end_time?: string | null
          event_date?: string
          event_type?: string | null
          final_price?: number | null
          id?: string
          lead_valet_id?: string | null
          metadata?: Json | null
          name?: string
          quoted_price?: number | null
          setup_time?: string | null
          special_instructions?: string | null
          start_time?: string | null
          status?: string | null
          updated_at?: string | null
          valets_needed?: number | null
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_lead_valet_id_fkey"
            columns: ["lead_valet_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categorization: {
        Row: {
          alternative_categories: Json | null
          confidence: number
          created_at: string | null
          final_category: string | null
          id: string
          model_version: string | null
          needs_review: boolean | null
          original_description: string
          reviewed: boolean | null
          reviewed_at: string | null
          reviewed_by: string | null
          suggested_category: string
          timestamp: string | null
          transaction_id: string
          user_feedback: string | null
        }
        Insert: {
          alternative_categories?: Json | null
          confidence: number
          created_at?: string | null
          final_category?: string | null
          id?: string
          model_version?: string | null
          needs_review?: boolean | null
          original_description: string
          reviewed?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          suggested_category: string
          timestamp?: string | null
          transaction_id: string
          user_feedback?: string | null
        }
        Update: {
          alternative_categories?: Json | null
          confidence?: number
          created_at?: string | null
          final_category?: string | null
          id?: string
          model_version?: string | null
          needs_review?: boolean | null
          original_description?: string
          reviewed?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          suggested_category?: string
          timestamp?: string | null
          transaction_id?: string
          user_feedback?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_categorization_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      finance: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_notes: string | null
          agent_priority: number | null
          agent_webhook_url: string | null
          approved_at: string | null
          approved_by: string | null
          assignment_id: string | null
          base_xp: number | null
          client_id: string | null
          client_rate: number
          client_total: number | null
          created_at: string | null
          hours_worked: number | null
          id: string
          payment_method: string | null
          payment_status: string | null
          platform_fee: number | null
          processed_at: string | null
          requires_approval: boolean | null
          service_id: string | null
          total_xp: number | null
          updated_at: string | null
          valet_id: string | null
          valet_rate: number
          valet_total: number | null
          vehicle_xp: number | null
          vehicles_parked: number | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: string | null
          agent_priority?: number | null
          agent_webhook_url?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assignment_id?: string | null
          base_xp?: number | null
          client_id?: string | null
          client_rate: number
          client_total?: number | null
          created_at?: string | null
          hours_worked?: number | null
          id?: string
          payment_method?: string | null
          payment_status?: string | null
          platform_fee?: number | null
          processed_at?: string | null
          requires_approval?: boolean | null
          service_id?: string | null
          total_xp?: number | null
          updated_at?: string | null
          valet_id?: string | null
          valet_rate: number
          valet_total?: number | null
          vehicle_xp?: number | null
          vehicles_parked?: number | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: string | null
          agent_priority?: number | null
          agent_webhook_url?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assignment_id?: string | null
          base_xp?: number | null
          client_id?: string | null
          client_rate?: number
          client_total?: number | null
          created_at?: string | null
          hours_worked?: number | null
          id?: string
          payment_method?: string | null
          payment_status?: string | null
          platform_fee?: number | null
          processed_at?: string | null
          requires_approval?: boolean | null
          service_id?: string | null
          total_xp?: number | null
          updated_at?: string | null
          valet_id?: string | null
          valet_rate?: number
          valet_total?: number | null
          vehicle_xp?: number | null
          vehicles_parked?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_adjustments: {
        Row: {
          adjustment_type: string
          amount: number
          approved_by: string | null
          created_at: string | null
          id: string
          reason: string
          weekly_performance_id: string
        }
        Insert: {
          adjustment_type: string
          amount: number
          approved_by?: string | null
          created_at?: string | null
          id?: string
          reason: string
          weekly_performance_id: string
        }
        Update: {
          adjustment_type?: string
          amount?: number
          approved_by?: string | null
          created_at?: string | null
          id?: string
          reason?: string
          weekly_performance_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_adjustments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_adjustments_weekly_performance_id_fkey"
            columns: ["weekly_performance_id"]
            isOneToOne: false
            referencedRelation: "weekly_performance"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_alerts: {
        Row: {
          acknowledged: boolean | null
          acknowledged_at: string | null
          acknowledged_by: string | null
          created_at: string | null
          data: Json | null
          id: string
          message: string
          severity: string
          source: string | null
          timestamp: string | null
          type: string
          user_id: string | null
        }
        Insert: {
          acknowledged?: boolean | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string | null
          data?: Json | null
          id?: string
          message: string
          severity: string
          source?: string | null
          timestamp?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          acknowledged?: boolean | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string | null
          data?: Json | null
          id?: string
          message?: string
          severity?: string
          source?: string | null
          timestamp?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      financial_metrics: {
        Row: {
          cash_inflow: number | null
          cash_outflow: number | null
          created_at: string | null
          date: string
          id: string
          labor_costs: number | null
          labor_ratio: number | null
          metadata: Json | null
          net_cash_flow: number | null
          net_profit: number | null
          period_type: string | null
          profit_margin: number | null
          total_expenses: number | null
          total_revenue: number | null
          updated_at: string | null
        }
        Insert: {
          cash_inflow?: number | null
          cash_outflow?: number | null
          created_at?: string | null
          date: string
          id?: string
          labor_costs?: number | null
          labor_ratio?: number | null
          metadata?: Json | null
          net_cash_flow?: number | null
          net_profit?: number | null
          period_type?: string | null
          profit_margin?: number | null
          total_expenses?: number | null
          total_revenue?: number | null
          updated_at?: string | null
        }
        Update: {
          cash_inflow?: number | null
          cash_outflow?: number | null
          created_at?: string | null
          date?: string
          id?: string
          labor_costs?: number | null
          labor_ratio?: number | null
          metadata?: Json | null
          net_cash_flow?: number | null
          net_profit?: number | null
          period_type?: string | null
          profit_margin?: number | null
          total_expenses?: number | null
          total_revenue?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      financial_transactions: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          amount: number
          approved_at: string | null
          approved_by: string | null
          assignment_id: string | null
          bank_transaction_id: string | null
          category: string | null
          client_id: string | null
          created_at: string | null
          created_by: string | null
          description: string
          id: string
          qbo_id: string | null
          reconciled: boolean | null
          reconciled_at: string | null
          status: string | null
          transaction_date: string
          type: string
          updated_at: string | null
          valet_id: string | null
          vendor: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          assignment_id?: string | null
          bank_transaction_id?: string | null
          category?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description: string
          id?: string
          qbo_id?: string | null
          reconciled?: boolean | null
          reconciled_at?: string | null
          status?: string | null
          transaction_date: string
          type: string
          updated_at?: string | null
          valet_id?: string | null
          vendor?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          assignment_id?: string | null
          bank_transaction_id?: string | null
          category?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string
          id?: string
          qbo_id?: string | null
          reconciled?: boolean | null
          reconciled_at?: string | null
          status?: string | null
          transaction_date?: string
          type?: string
          updated_at?: string | null
          valet_id?: string | null
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "financial_transactions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      garage_access: {
        Row: {
          access_level: string
          expires_at: string | null
          garage_id: string
          granted_at: string | null
          granted_by: string | null
          id: string
          user_id: string | null
        }
        Insert: {
          access_level?: string
          expires_at?: string | null
          garage_id: string
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          user_id?: string | null
        }
        Update: {
          access_level?: string
          expires_at?: string | null
          garage_id?: string
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      gseat_ticket_history: {
        Row: {
          action: string
          created_at: string | null
          created_offline: boolean | null
          device_info: Json | null
          gseat_ticket_id: string
          id: string
          location_info: Json | null
          new_status: string | null
          new_values: Json | null
          notes: string | null
          old_status: string | null
          old_values: Json | null
          performed_at: string | null
          performed_by: string | null
          performed_by_name: string | null
          synced_at: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          created_offline?: boolean | null
          device_info?: Json | null
          gseat_ticket_id: string
          id?: string
          location_info?: Json | null
          new_status?: string | null
          new_values?: Json | null
          notes?: string | null
          old_status?: string | null
          old_values?: Json | null
          performed_at?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          synced_at?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          created_offline?: boolean | null
          device_info?: Json | null
          gseat_ticket_id?: string
          id?: string
          location_info?: Json | null
          new_status?: string | null
          new_values?: Json | null
          notes?: string | null
          old_status?: string | null
          old_values?: Json | null
          performed_at?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gseat_ticket_history_gseat_ticket_id_fkey"
            columns: ["gseat_ticket_id"]
            isOneToOne: false
            referencedRelation: "gseat_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      gseat_ticket_payments: {
        Row: {
          agent_id: string | null
          agent_metadata: Json | null
          amount: number
          card_brand: string | null
          card_last_four: string | null
          completed_at: string | null
          created_at: string | null
          failed_at: string | null
          failure_reason: string | null
          gseat_ticket_id: string
          id: string
          initiated_at: string | null
          payment_method: string
          payment_status: string | null
          processed_at: string | null
          processed_offline: boolean | null
          retry_count: number | null
          square_location_id: string | null
          square_order_id: string | null
          square_payment_id: string | null
          square_receipt_url: string | null
          suggested_tip_amounts: number[] | null
          sync_attempts: number | null
          sync_status: string | null
          tip_amount: number | null
          tip_method: string | null
          tip_percentage: number | null
          tip_processed_separately: boolean | null
          total_amount: number | null
          updated_at: string | null
        }
        Insert: {
          agent_id?: string | null
          agent_metadata?: Json | null
          amount: number
          card_brand?: string | null
          card_last_four?: string | null
          completed_at?: string | null
          created_at?: string | null
          failed_at?: string | null
          failure_reason?: string | null
          gseat_ticket_id: string
          id?: string
          initiated_at?: string | null
          payment_method: string
          payment_status?: string | null
          processed_at?: string | null
          processed_offline?: boolean | null
          retry_count?: number | null
          square_location_id?: string | null
          square_order_id?: string | null
          square_payment_id?: string | null
          square_receipt_url?: string | null
          suggested_tip_amounts?: number[] | null
          sync_attempts?: number | null
          sync_status?: string | null
          tip_amount?: number | null
          tip_method?: string | null
          tip_percentage?: number | null
          tip_processed_separately?: boolean | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Update: {
          agent_id?: string | null
          agent_metadata?: Json | null
          amount?: number
          card_brand?: string | null
          card_last_four?: string | null
          completed_at?: string | null
          created_at?: string | null
          failed_at?: string | null
          failure_reason?: string | null
          gseat_ticket_id?: string
          id?: string
          initiated_at?: string | null
          payment_method?: string
          payment_status?: string | null
          processed_at?: string | null
          processed_offline?: boolean | null
          retry_count?: number | null
          square_location_id?: string | null
          square_order_id?: string | null
          square_payment_id?: string | null
          square_receipt_url?: string | null
          suggested_tip_amounts?: number[] | null
          sync_attempts?: number | null
          sync_status?: string | null
          tip_amount?: number | null
          tip_method?: string | null
          tip_percentage?: number | null
          tip_processed_separately?: boolean | null
          total_amount?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gseat_ticket_payments_gseat_ticket_id_fkey"
            columns: ["gseat_ticket_id"]
            isOneToOne: false
            referencedRelation: "gseat_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      gseat_ticket_photos: {
        Row: {
          ai_analysis_results: Json | null
          ai_analyzed: boolean | null
          ai_confidence: number | null
          ai_detected_damage: boolean | null
          ai_detected_objects: string[] | null
          created_at: string | null
          description: string | null
          file_format: string | null
          file_size: number | null
          gps_location: unknown | null
          gseat_ticket_id: string
          id: string
          is_evidence: boolean | null
          is_uploaded: boolean | null
          latitude: number | null
          local_photo_path: string | null
          longitude: number | null
          notes: string | null
          photo_type: string
          photo_url: string
          resolution: string | null
          synced_at: string | null
          taken_at: string | null
          taken_by: string | null
          taken_by_name: string | null
          upload_attempts: number | null
          upload_error: string | null
        }
        Insert: {
          ai_analysis_results?: Json | null
          ai_analyzed?: boolean | null
          ai_confidence?: number | null
          ai_detected_damage?: boolean | null
          ai_detected_objects?: string[] | null
          created_at?: string | null
          description?: string | null
          file_format?: string | null
          file_size?: number | null
          gps_location?: unknown | null
          gseat_ticket_id: string
          id?: string
          is_evidence?: boolean | null
          is_uploaded?: boolean | null
          latitude?: number | null
          local_photo_path?: string | null
          longitude?: number | null
          notes?: string | null
          photo_type?: string
          photo_url: string
          resolution?: string | null
          synced_at?: string | null
          taken_at?: string | null
          taken_by?: string | null
          taken_by_name?: string | null
          upload_attempts?: number | null
          upload_error?: string | null
        }
        Update: {
          ai_analysis_results?: Json | null
          ai_analyzed?: boolean | null
          ai_confidence?: number | null
          ai_detected_damage?: boolean | null
          ai_detected_objects?: string[] | null
          created_at?: string | null
          description?: string | null
          file_format?: string | null
          file_size?: number | null
          gps_location?: unknown | null
          gseat_ticket_id?: string
          id?: string
          is_evidence?: boolean | null
          is_uploaded?: boolean | null
          latitude?: number | null
          local_photo_path?: string | null
          longitude?: number | null
          notes?: string | null
          photo_type?: string
          photo_url?: string
          resolution?: string | null
          synced_at?: string | null
          taken_at?: string | null
          taken_by?: string | null
          taken_by_name?: string | null
          upload_attempts?: number | null
          upload_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gseat_ticket_photos_gseat_ticket_id_fkey"
            columns: ["gseat_ticket_id"]
            isOneToOne: false
            referencedRelation: "gseat_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      gseat_tickets: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_notes: string | null
          agent_priority: number | null
          agent_webhook_url: string | null
          client_id: string | null
          color: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          damage_reported: boolean | null
          delivered_time: string | null
          device_id: string | null
          gps_coordinates: unknown | null
          has_valuables: boolean | null
          id: string
          incident_reported: boolean | null
          intake_latitude: number | null
          intake_longitude: number | null
          intake_time: string | null
          is_created_offline: boolean | null
          is_high_priority: boolean | null
          is_oversize: boolean | null
          is_vip: boolean | null
          key_identifier: string | null
          key_location: string | null
          key_type: string | null
          last_sync_at: string | null
          license_plate: string
          local_id: string | null
          location_id: string | null
          make: string | null
          model: string | null
          park_duration_minutes: number | null
          parked_time: string | null
          parking_level: string | null
          parking_spot: string | null
          parking_zone: string | null
          payment_method: string | null
          payment_status: string | null
          qr_code: string | null
          rate_amount: number | null
          ready_time: string | null
          requested_time: string | null
          requires_manager: boolean | null
          retrieval_latitude: number | null
          retrieval_longitude: number | null
          room_number: string | null
          service_id: string | null
          special_requests: string | null
          square_payment_id: string | null
          state: string | null
          status: string | null
          substatus: string | null
          sync_attempts: number | null
          sync_errors: string | null
          sync_status: string | null
          ticket_number: string
          tip_amount: number | null
          total_amount: number | null
          total_duration_minutes: number | null
          updated_at: string | null
          valet_id: string | null
          vehicle_notes: string | null
          vehicle_type: string | null
          year: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: string | null
          agent_priority?: number | null
          agent_webhook_url?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          damage_reported?: boolean | null
          delivered_time?: string | null
          device_id?: string | null
          gps_coordinates?: unknown | null
          has_valuables?: boolean | null
          id?: string
          incident_reported?: boolean | null
          intake_latitude?: number | null
          intake_longitude?: number | null
          intake_time?: string | null
          is_created_offline?: boolean | null
          is_high_priority?: boolean | null
          is_oversize?: boolean | null
          is_vip?: boolean | null
          key_identifier?: string | null
          key_location?: string | null
          key_type?: string | null
          last_sync_at?: string | null
          license_plate: string
          local_id?: string | null
          location_id?: string | null
          make?: string | null
          model?: string | null
          park_duration_minutes?: number | null
          parked_time?: string | null
          parking_level?: string | null
          parking_spot?: string | null
          parking_zone?: string | null
          payment_method?: string | null
          payment_status?: string | null
          qr_code?: string | null
          rate_amount?: number | null
          ready_time?: string | null
          requested_time?: string | null
          requires_manager?: boolean | null
          retrieval_latitude?: number | null
          retrieval_longitude?: number | null
          room_number?: string | null
          service_id?: string | null
          special_requests?: string | null
          square_payment_id?: string | null
          state?: string | null
          status?: string | null
          substatus?: string | null
          sync_attempts?: number | null
          sync_errors?: string | null
          sync_status?: string | null
          ticket_number: string
          tip_amount?: number | null
          total_amount?: number | null
          total_duration_minutes?: number | null
          updated_at?: string | null
          valet_id?: string | null
          vehicle_notes?: string | null
          vehicle_type?: string | null
          year?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_notes?: string | null
          agent_priority?: number | null
          agent_webhook_url?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          damage_reported?: boolean | null
          delivered_time?: string | null
          device_id?: string | null
          gps_coordinates?: unknown | null
          has_valuables?: boolean | null
          id?: string
          incident_reported?: boolean | null
          intake_latitude?: number | null
          intake_longitude?: number | null
          intake_time?: string | null
          is_created_offline?: boolean | null
          is_high_priority?: boolean | null
          is_oversize?: boolean | null
          is_vip?: boolean | null
          key_identifier?: string | null
          key_location?: string | null
          key_type?: string | null
          last_sync_at?: string | null
          license_plate?: string
          local_id?: string | null
          location_id?: string | null
          make?: string | null
          model?: string | null
          park_duration_minutes?: number | null
          parked_time?: string | null
          parking_level?: string | null
          parking_spot?: string | null
          parking_zone?: string | null
          payment_method?: string | null
          payment_status?: string | null
          qr_code?: string | null
          rate_amount?: number | null
          ready_time?: string | null
          requested_time?: string | null
          requires_manager?: boolean | null
          retrieval_latitude?: number | null
          retrieval_longitude?: number | null
          room_number?: string | null
          service_id?: string | null
          special_requests?: string | null
          square_payment_id?: string | null
          state?: string | null
          status?: string | null
          substatus?: string | null
          sync_attempts?: number | null
          sync_errors?: string | null
          sync_status?: string | null
          ticket_number?: string
          tip_amount?: number | null
          total_amount?: number | null
          total_duration_minutes?: number | null
          updated_at?: string | null
          valet_id?: string | null
          vehicle_notes?: string | null
          vehicle_type?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gseat_tickets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gseat_tickets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gseat_tickets_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance: {
        Row: {
          agent_metadata: Json | null
          carrier_name: string
          clean_id: string | null
          coi_document_url: string | null
          coi_expiration: string | null
          coi_on_file: boolean | null
          coi_required: boolean | null
          coverage_amount: number | null
          coverage_end: string
          coverage_start: string
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          deductible: number | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          policy_number: string
          policy_type: string | null
          priority: number | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          carrier_name: string
          clean_id?: string | null
          coi_document_url?: string | null
          coi_expiration?: string | null
          coi_on_file?: boolean | null
          coi_required?: boolean | null
          coverage_amount?: number | null
          coverage_end: string
          coverage_start: string
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          deductible?: number | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          policy_number: string
          policy_type?: string | null
          priority?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          carrier_name?: string
          clean_id?: string | null
          coi_document_url?: string | null
          coi_expiration?: string | null
          coi_on_file?: boolean | null
          coi_required?: boolean | null
          coverage_amount?: number | null
          coverage_end?: string
          coverage_start?: string
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          deductible?: number | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          policy_number?: string
          policy_type?: string | null
          priority?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          amount: number | null
          assignment_id: string | null
          created_at: string | null
          date: string | null
          description: string | null
          id: string
          invoice_id: string | null
          quantity: number | null
          rate: number | null
        }
        Insert: {
          amount?: number | null
          assignment_id?: string | null
          created_at?: string | null
          date?: string | null
          description?: string | null
          id?: string
          invoice_id?: string | null
          quantity?: number | null
          rate?: number | null
        }
        Update: {
          amount?: number | null
          assignment_id?: string | null
          created_at?: string | null
          date?: string | null
          description?: string | null
          id?: string
          invoice_id?: string | null
          quantity?: number | null
          rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          bubble_id: string | null
          client_id: string
          created_at: string | null
          discount_amount: number | null
          due_date: string | null
          id: string
          invoice_date: string
          invoice_number: string
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          quickbooks_invoice_id: string | null
          sent_at: string | null
          service_end_date: string | null
          service_start_date: string | null
          square_invoice_id: string | null
          status: string | null
          subtotal: number | null
          tax_amount: number | null
          total_amount: number | null
          updated_at: string | null
          viewed_at: string | null
          week_number: number | null
          year: number | null
        }
        Insert: {
          bubble_id?: string | null
          client_id: string
          created_at?: string | null
          discount_amount?: number | null
          due_date?: string | null
          id?: string
          invoice_date: string
          invoice_number: string
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          quickbooks_invoice_id?: string | null
          sent_at?: string | null
          service_end_date?: string | null
          service_start_date?: string | null
          square_invoice_id?: string | null
          status?: string | null
          subtotal?: number | null
          tax_amount?: number | null
          total_amount?: number | null
          updated_at?: string | null
          viewed_at?: string | null
          week_number?: number | null
          year?: number | null
        }
        Update: {
          bubble_id?: string | null
          client_id?: string
          created_at?: string | null
          discount_amount?: number | null
          due_date?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          quickbooks_invoice_id?: string | null
          sent_at?: string | null
          service_end_date?: string | null
          service_start_date?: string | null
          square_invoice_id?: string | null
          status?: string | null
          subtotal?: number | null
          tax_amount?: number | null
          total_amount?: number | null
          updated_at?: string | null
          viewed_at?: string | null
          week_number?: number | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      jack: {
        Row: {
          agent_confidence: number | null
          agent_metadata: Json | null
          clean_id: string | null
          context_data: Json | null
          context_type: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          feedback: string | null
          helpful: boolean | null
          id: string
          metadata: Json | null
          priority: number | null
          query: string
          response: string | null
          status: string | null
          suggestions: Json | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_metadata?: Json | null
          clean_id?: string | null
          context_data?: Json | null
          context_type?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          feedback?: string | null
          helpful?: boolean | null
          id?: string
          metadata?: Json | null
          priority?: number | null
          query: string
          response?: string | null
          status?: string | null
          suggestions?: Json | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_metadata?: Json | null
          clean_id?: string | null
          context_data?: Json | null
          context_type?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          feedback?: string | null
          helpful?: boolean | null
          id?: string
          metadata?: Json | null
          priority?: number | null
          query?: string
          response?: string | null
          status?: string | null
          suggestions?: Json | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jack_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base: {
        Row: {
          content: string
          created_at: string | null
          embedding: string | null
          id: number
          metadata: Json | null
          source: string | null
          tags: string[] | null
          title: string
          type: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          embedding?: string | null
          id?: number
          metadata?: Json | null
          source?: string | null
          tags?: string[] | null
          title: string
          type?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          embedding?: string | null
          id?: number
          metadata?: Json | null
          source?: string | null
          tags?: string[] | null
          title?: string
          type?: string | null
        }
        Relationships: []
      }
      knowledge_documents: {
        Row: {
          announce_to_discord: boolean | null
          collection_type: string | null
          content: string
          created_at: string | null
          embedding_model: string | null
          firestore_id: string | null
          id: string
          last_embedded_at: string | null
          optimized_at: string | null
          optimized_by: string | null
          pinecone_vector_id: string | null
          search_content: string | null
          search_vector: unknown | null
          source: string
          tags: string[] | null
          title: string
          updated_at: string | null
        }
        Insert: {
          announce_to_discord?: boolean | null
          collection_type?: string | null
          content: string
          created_at?: string | null
          embedding_model?: string | null
          firestore_id?: string | null
          id?: string
          last_embedded_at?: string | null
          optimized_at?: string | null
          optimized_by?: string | null
          pinecone_vector_id?: string | null
          search_content?: string | null
          search_vector?: unknown | null
          source: string
          tags?: string[] | null
          title: string
          updated_at?: string | null
        }
        Update: {
          announce_to_discord?: boolean | null
          collection_type?: string | null
          content?: string
          created_at?: string | null
          embedding_model?: string | null
          firestore_id?: string | null
          id?: string
          last_embedded_at?: string | null
          optimized_at?: string | null
          optimized_by?: string | null
          pinecone_vector_id?: string | null
          search_content?: string | null
          search_vector?: unknown | null
          source?: string
          tags?: string[] | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      knowledgebase: {
        Row: {
          article_slug: string
          article_title: string
          category: string
          content: string
          created_at: string | null
          created_by: string | null
          id: number
          published: boolean | null
          tags: string[] | null
          updated_at: string | null
          views: number | null
        }
        Insert: {
          article_slug: string
          article_title: string
          category: string
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: never
          published?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
          views?: number | null
        }
        Update: {
          article_slug?: string
          article_title?: string
          category?: string
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: never
          published?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
          views?: number | null
        }
        Relationships: []
      }
      kot_members: {
        Row: {
          active: boolean | null
          assigned_at: string | null
          assigned_by: string | null
          created_at: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          id: string
          permissions: Json | null
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          active?: boolean | null
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          permissions?: Json | null
          role: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          active?: boolean | null
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          permissions?: Json | null
          role?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      leaderboards: {
        Row: {
          created_at: string | null
          id: number
          last_calculated: string | null
          leaderboard_type: string
          period_end: string
          period_start: string
          period_type: string
          rankings: Json
        }
        Insert: {
          created_at?: string | null
          id?: never
          last_calculated?: string | null
          leaderboard_type: string
          period_end: string
          period_start: string
          period_type: string
          rankings: Json
        }
        Update: {
          created_at?: string | null
          id?: never
          last_calculated?: string | null
          leaderboard_type?: string
          period_end?: string
          period_start?: string
          period_type?: string
          rankings?: Json
        }
        Relationships: []
      }
      locations: {
        Row: {
          access_codes: Json | null
          agent_confidence: number | null
          agent_decisions: Json | null
          agent_metadata: Json | null
          agent_notes: Json | null
          automation_level: string | null
          city: string
          clean_id: string | null
          client_id: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          event_history: Json | null
          id: string
          key_storage_location: string | null
          last_event_at: string | null
          last_processed_by: string | null
          last_processed_by_type: string | null
          latitude: number | null
          location_name: string
          location_type: string | null
          longitude: number | null
          metadata: Json | null
          operating_hours: Json | null
          parking_capacity: number | null
          priority: number | null
          requires_human_review: boolean | null
          special_instructions: string | null
          state: string
          status: string | null
          street_address: string
          updated_at: string | null
          valet_stand_location: string | null
          webhook_url: string | null
          zip_code: string
        }
        Insert: {
          access_codes?: Json | null
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          automation_level?: string | null
          city: string
          clean_id?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          event_history?: Json | null
          id?: string
          key_storage_location?: string | null
          last_event_at?: string | null
          last_processed_by?: string | null
          last_processed_by_type?: string | null
          latitude?: number | null
          location_name: string
          location_type?: string | null
          longitude?: number | null
          metadata?: Json | null
          operating_hours?: Json | null
          parking_capacity?: number | null
          priority?: number | null
          requires_human_review?: boolean | null
          special_instructions?: string | null
          state: string
          status?: string | null
          street_address: string
          updated_at?: string | null
          valet_stand_location?: string | null
          webhook_url?: string | null
          zip_code: string
        }
        Update: {
          access_codes?: Json | null
          agent_confidence?: number | null
          agent_decisions?: Json | null
          agent_metadata?: Json | null
          agent_notes?: Json | null
          automation_level?: string | null
          city?: string
          clean_id?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          event_history?: Json | null
          id?: string
          key_storage_location?: string | null
          last_event_at?: string | null
          last_processed_by?: string | null
          last_processed_by_type?: string | null
          latitude?: number | null
          location_name?: string
          location_type?: string | null
          longitude?: number | null
          metadata?: Json | null
          operating_hours?: Json | null
          parking_capacity?: number | null
          priority?: number | null
          requires_human_review?: boolean | null
          special_instructions?: string | null
          state?: string
          status?: string | null
          street_address?: string
          updated_at?: string | null
          valet_stand_location?: string | null
          webhook_url?: string | null
          zip_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      matrix_events: {
        Row: {
          created_at: string | null
          id: string
          message: string | null
          metadata: Json | null
          timestamp: string | null
          type: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          timestamp?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          timestamp?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      merchandise: {
        Row: {
          agent_metadata: Json | null
          amount_paid: number | null
          clean_id: string | null
          color: string | null
          cost: number
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          id: string
          issued_date: string | null
          item_name: string
          item_type: string | null
          metadata: Json | null
          order_date: string | null
          order_status: string | null
          payment_plan_amount: number | null
          priority: number | null
          received_date: string | null
          size: string | null
          sku: string | null
          status: string | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          amount_paid?: number | null
          clean_id?: string | null
          color?: string | null
          cost: number
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          issued_date?: string | null
          item_name: string
          item_type?: string | null
          metadata?: Json | null
          order_date?: string | null
          order_status?: string | null
          payment_plan_amount?: number | null
          priority?: number | null
          received_date?: string | null
          size?: string | null
          sku?: string | null
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          amount_paid?: number | null
          clean_id?: string | null
          color?: string | null
          cost?: number
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          issued_date?: string | null
          item_name?: string
          item_type?: string | null
          metadata?: Json | null
          order_date?: string | null
          order_status?: string | null
          payment_plan_amount?: number | null
          priority?: number | null
          received_date?: string | null
          size?: string | null
          sku?: string | null
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merchandise_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_control: {
        Row: {
          completed_at: string | null
          config: Json | null
          created_at: string | null
          errors: Json | null
          estimated_completion: string | null
          failed_records: number | null
          id: string
          migration_type: string
          processed_records: number | null
          session_id: string
          source_system: string
          started_at: string | null
          status: string
          successful_records: number | null
          summary: Json | null
          total_records: number | null
          updated_at: string | null
        }
        Insert: {
          completed_at?: string | null
          config?: Json | null
          created_at?: string | null
          errors?: Json | null
          estimated_completion?: string | null
          failed_records?: number | null
          id?: string
          migration_type: string
          processed_records?: number | null
          session_id?: string
          source_system: string
          started_at?: string | null
          status?: string
          successful_records?: number | null
          summary?: Json | null
          total_records?: number | null
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          config?: Json | null
          created_at?: string | null
          errors?: Json | null
          estimated_completion?: string | null
          failed_records?: number | null
          id?: string
          migration_type?: string
          processed_records?: number | null
          session_id?: string
          source_system?: string
          started_at?: string | null
          status?: string
          successful_records?: number | null
          summary?: Json | null
          total_records?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      migration_progress: {
        Row: {
          created_at: string | null
          details: Json | null
          id: string
          instance: string
          progress: number | null
          status: string | null
          task: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          details?: Json | null
          id?: string
          instance: string
          progress?: number | null
          status?: string | null
          task: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          details?: Json | null
          id?: string
          instance?: string
          progress?: number | null
          status?: string | null
          task?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      migration_status: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_log: Json | null
          failed_records: number | null
          id: string
          metadata: Json | null
          processed_records: number | null
          source_system: string
          started_at: string | null
          status: string | null
          table_name: string | null
          total_records: number | null
          updated_at: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_log?: Json | null
          failed_records?: number | null
          id?: string
          metadata?: Json | null
          processed_records?: number | null
          source_system: string
          started_at?: string | null
          status?: string | null
          table_name?: string | null
          total_records?: number | null
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_log?: Json | null
          failed_records?: number | null
          id?: string
          metadata?: Json | null
          processed_records?: number | null
          source_system?: string
          started_at?: string | null
          status?: string | null
          table_name?: string | null
          total_records?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      migrations: {
        Row: {
          created_at: string | null
          error_message: string | null
          executed_at: string | null
          id: string
          name: string
          success: boolean | null
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          executed_at?: string | null
          id?: string
          name: string
          success?: boolean | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          executed_at?: string | null
          id?: string
          name?: string
          success?: boolean | null
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          created_at: string | null
          delivery_methods: string[] | null
          id: string
          is_enabled: boolean | null
          notification_type: string
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          delivery_methods?: string[] | null
          id?: string
          is_enabled?: boolean | null
          notification_type: string
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          delivery_methods?: string[] | null
          id?: string
          is_enabled?: boolean | null
          notification_type?: string
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      onboarding: {
        Row: {
          completion_date: string | null
          created_at: string | null
          current_step: string | null
          documents_required: string[] | null
          id: number
          onboarding_status: string
          start_date: string
          steps_completed: string[] | null
          training_modules_completed: string[] | null
          valet_id: string | null
        }
        Insert: {
          completion_date?: string | null
          created_at?: string | null
          current_step?: string | null
          documents_required?: string[] | null
          id?: never
          onboarding_status: string
          start_date: string
          steps_completed?: string[] | null
          training_modules_completed?: string[] | null
          valet_id?: string | null
        }
        Update: {
          completion_date?: string | null
          created_at?: string | null
          current_step?: string | null
          documents_required?: string[] | null
          id?: never
          onboarding_status?: string
          start_date?: string
          steps_completed?: string[] | null
          training_modules_completed?: string[] | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      oobeo_backup: {
        Row: {
          created_by: string | null
          customer_data: Json | null
          customer_id: string | null
          id: string
          imported_at: string | null
          metadata: Json | null
          processed: boolean | null
          ticket_data: Json
          ticket_id: string | null
        }
        Insert: {
          created_by?: string | null
          customer_data?: Json | null
          customer_id?: string | null
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          processed?: boolean | null
          ticket_data: Json
          ticket_id?: string | null
        }
        Update: {
          created_by?: string | null
          customer_data?: Json | null
          customer_id?: string | null
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          processed?: boolean | null
          ticket_data?: Json
          ticket_id?: string | null
        }
        Relationships: []
      }
      oobeo_customers_backup: {
        Row: {
          backup_timestamp: string | null
          customer_name: string | null
          email: string | null
          id: number
          oobeo_customer_id: string
          phone: string | null
          raw_data: Json
          registration_date: string | null
        }
        Insert: {
          backup_timestamp?: string | null
          customer_name?: string | null
          email?: string | null
          id?: number
          oobeo_customer_id: string
          phone?: string | null
          raw_data: Json
          registration_date?: string | null
        }
        Update: {
          backup_timestamp?: string | null
          customer_name?: string | null
          email?: string | null
          id?: number
          oobeo_customer_id?: string
          phone?: string | null
          raw_data?: Json
          registration_date?: string | null
        }
        Relationships: []
      }
      oobeo_customers_staging: {
        Row: {
          address: Json | null
          customer_name: string | null
          email: string | null
          id: string
          imported_at: string | null
          migration_session_id: string | null
          oobeo_id: string
          phone: string | null
          processed: boolean | null
          raw_data: Json
          usage_stats: Json | null
          validation_errors: Json | null
          vehicles: Json | null
        }
        Insert: {
          address?: Json | null
          customer_name?: string | null
          email?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          oobeo_id: string
          phone?: string | null
          processed?: boolean | null
          raw_data: Json
          usage_stats?: Json | null
          validation_errors?: Json | null
          vehicles?: Json | null
        }
        Update: {
          address?: Json | null
          customer_name?: string | null
          email?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          oobeo_id?: string
          phone?: string | null
          processed?: boolean | null
          raw_data?: Json
          usage_stats?: Json | null
          validation_errors?: Json | null
          vehicles?: Json | null
        }
        Relationships: []
      }
      oobeo_tickets_backup: {
        Row: {
          amount: number | null
          backup_timestamp: string | null
          customer_id: string | null
          id: number
          location: string | null
          oobeo_ticket_id: string
          raw_data: Json
          status: string | null
          ticket_date: string | null
          vehicle_info: string | null
        }
        Insert: {
          amount?: number | null
          backup_timestamp?: string | null
          customer_id?: string | null
          id?: number
          location?: string | null
          oobeo_ticket_id: string
          raw_data: Json
          status?: string | null
          ticket_date?: string | null
          vehicle_info?: string | null
        }
        Update: {
          amount?: number | null
          backup_timestamp?: string | null
          customer_id?: string | null
          id?: number
          location?: string | null
          oobeo_ticket_id?: string
          raw_data?: Json
          status?: string | null
          ticket_date?: string | null
          vehicle_info?: string | null
        }
        Relationships: []
      }
      oobeo_tickets_staging: {
        Row: {
          customer_email: string | null
          customer_name: string | null
          customer_signature: string | null
          id: string
          imported_at: string | null
          license_plate: string | null
          location: string | null
          migration_session_id: string | null
          oobeo_id: string
          payment_status: string | null
          processed: boolean | null
          raw_data: Json
          service_date: string | null
          services_performed: Json | null
          ticket_number: string | null
          total_amount: number | null
          valet_signature: string | null
          validation_errors: Json | null
          vehicle_make: string | null
          vehicle_model: string | null
          vehicle_year: number | null
        }
        Insert: {
          customer_email?: string | null
          customer_name?: string | null
          customer_signature?: string | null
          id?: string
          imported_at?: string | null
          license_plate?: string | null
          location?: string | null
          migration_session_id?: string | null
          oobeo_id: string
          payment_status?: string | null
          processed?: boolean | null
          raw_data: Json
          service_date?: string | null
          services_performed?: Json | null
          ticket_number?: string | null
          total_amount?: number | null
          valet_signature?: string | null
          validation_errors?: Json | null
          vehicle_make?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
        }
        Update: {
          customer_email?: string | null
          customer_name?: string | null
          customer_signature?: string | null
          id?: string
          imported_at?: string | null
          license_plate?: string | null
          location?: string | null
          migration_session_id?: string | null
          oobeo_id?: string
          payment_status?: string | null
          processed?: boolean | null
          raw_data?: Json
          service_date?: string | null
          services_performed?: Json | null
          ticket_number?: string | null
          total_amount?: number | null
          valet_signature?: string | null
          validation_errors?: Json | null
          vehicle_make?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
        }
        Relationships: []
      }
      oobeo_vehicles_backup: {
        Row: {
          backup_timestamp: string | null
          color: string | null
          customer_id: string | null
          id: number
          license_plate: string | null
          make: string | null
          model: string | null
          oobeo_vehicle_id: string
          raw_data: Json
          year: number | null
        }
        Insert: {
          backup_timestamp?: string | null
          color?: string | null
          customer_id?: string | null
          id?: number
          license_plate?: string | null
          make?: string | null
          model?: string | null
          oobeo_vehicle_id: string
          raw_data: Json
          year?: number | null
        }
        Update: {
          backup_timestamp?: string | null
          color?: string | null
          customer_id?: string | null
          id?: number
          license_plate?: string | null
          make?: string | null
          model?: string | null
          oobeo_vehicle_id?: string
          raw_data?: Json
          year?: number | null
        }
        Relationships: []
      }
      opus_updates: {
        Row: {
          data: Json
          event_type: string
          id: string
          instance_id: string | null
          timestamp: string | null
        }
        Insert: {
          data: Json
          event_type: string
          id?: string
          instance_id?: string | null
          timestamp?: string | null
        }
        Update: {
          data?: Json
          event_type?: string
          id?: string
          instance_id?: string | null
          timestamp?: string | null
        }
        Relationships: []
      }
      parkology: {
        Row: {
          category: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: number
          learning_objectives: string[] | null
          module_code: string
          module_name: string
          passing_score: number | null
          prerequisites: string[] | null
          xp_reward: number | null
        }
        Insert: {
          category: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: never
          learning_objectives?: string[] | null
          module_code: string
          module_name: string
          passing_score?: number | null
          prerequisites?: string[] | null
          xp_reward?: number | null
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: never
          learning_objectives?: string[] | null
          module_code?: string
          module_name?: string
          passing_score?: number | null
          prerequisites?: string[] | null
          xp_reward?: number | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          account_type: string | null
          bank_name: string | null
          brand: string | null
          client_id: string
          created_at: string | null
          dots_payment_token: string | null
          exp_month: number | null
          exp_year: number | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          last_four: string | null
          metadata: Json | null
          nickname: string | null
          routing_number_last_four: string | null
          square_customer_id: string | null
          stripe_payment_method_id: string | null
          type: string
          updated_at: string | null
        }
        Insert: {
          account_type?: string | null
          bank_name?: string | null
          brand?: string | null
          client_id: string
          created_at?: string | null
          dots_payment_token?: string | null
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          last_four?: string | null
          metadata?: Json | null
          nickname?: string | null
          routing_number_last_four?: string | null
          square_customer_id?: string | null
          stripe_payment_method_id?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          account_type?: string | null
          bank_name?: string | null
          brand?: string | null
          client_id?: string
          created_at?: string | null
          dots_payment_token?: string | null
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          last_four?: string | null
          metadata?: Json | null
          nickname?: string | null
          routing_number_last_four?: string | null
          square_customer_id?: string | null
          stripe_payment_method_id?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          agent_metadata: Json | null
          clean_id: string | null
          client_id: string | null
          confirmation_number: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          id: string
          invoice_id: string | null
          is_refunded: boolean | null
          metadata: Json | null
          net_amount: number | null
          notes: string | null
          payment_amount: number
          payment_date: string
          payment_method: string | null
          payment_method_id: string | null
          payment_status: string | null
          priority: number | null
          processing_fee: number | null
          processor: string | null
          refund_amount: number | null
          refund_date: string | null
          refund_reason: string | null
          status: string | null
          transaction_id: string | null
          updated_at: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          clean_id?: string | null
          client_id?: string | null
          confirmation_number?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          invoice_id?: string | null
          is_refunded?: boolean | null
          metadata?: Json | null
          net_amount?: number | null
          notes?: string | null
          payment_amount: number
          payment_date: string
          payment_method?: string | null
          payment_method_id?: string | null
          payment_status?: string | null
          priority?: number | null
          processing_fee?: number | null
          processor?: string | null
          refund_amount?: number | null
          refund_date?: string | null
          refund_reason?: string | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          clean_id?: string | null
          client_id?: string | null
          confirmation_number?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          invoice_id?: string | null
          is_refunded?: boolean | null
          metadata?: Json | null
          net_amount?: number | null
          notes?: string | null
          payment_amount?: number
          payment_date?: string
          payment_method?: string | null
          payment_method_id?: string | null
          payment_status?: string | null
          priority?: number | null
          processing_fee?: number | null
          processor?: string | null
          refund_amount?: number | null
          refund_date?: string | null
          refund_reason?: string | null
          status?: string | null
          transaction_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_items: {
        Row: {
          amount: number | null
          assignment_id: string | null
          created_at: string | null
          date: string | null
          hours: number | null
          id: string
          payout_id: string | null
          rate: number | null
        }
        Insert: {
          amount?: number | null
          assignment_id?: string | null
          created_at?: string | null
          date?: string | null
          hours?: number | null
          id?: string
          payout_id?: string | null
          rate?: number | null
        }
        Update: {
          amount?: number | null
          assignment_id?: string | null
          created_at?: string | null
          date?: string | null
          hours?: number | null
          id?: string
          payout_id?: string | null
          rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payout_items_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          _bubble_user_id: string | null
          approved_at: string | null
          approved_by: string | null
          assignment_ids: string[] | null
          assignments_count: number | null
          base_earnings: number | null
          bonuses: number | null
          completed_at: string | null
          created_at: string | null
          deductions: number | null
          dwolla_transfer_id: string | null
          early_payout_fee: number | null
          gross_amount: number | null
          hours_worked: number | null
          id: string
          is_early_payout: boolean | null
          net_amount: number | null
          notes: string | null
          payment_date: string | null
          payment_method: string | null
          payment_processor_id: string | null
          payment_reference: string | null
          payout_date: string | null
          payout_number: string | null
          payroll_id: string | null
          period_end: string | null
          period_start: string | null
          processed_at: string | null
          status: string | null
          tips: number | null
          updated_at: string | null
          valet_id: string
        }
        Insert: {
          _bubble_user_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assignment_ids?: string[] | null
          assignments_count?: number | null
          base_earnings?: number | null
          bonuses?: number | null
          completed_at?: string | null
          created_at?: string | null
          deductions?: number | null
          dwolla_transfer_id?: string | null
          early_payout_fee?: number | null
          gross_amount?: number | null
          hours_worked?: number | null
          id?: string
          is_early_payout?: boolean | null
          net_amount?: number | null
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          payment_processor_id?: string | null
          payment_reference?: string | null
          payout_date?: string | null
          payout_number?: string | null
          payroll_id?: string | null
          period_end?: string | null
          period_start?: string | null
          processed_at?: string | null
          status?: string | null
          tips?: number | null
          updated_at?: string | null
          valet_id: string
        }
        Update: {
          _bubble_user_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assignment_ids?: string[] | null
          assignments_count?: number | null
          base_earnings?: number | null
          bonuses?: number | null
          completed_at?: string | null
          created_at?: string | null
          deductions?: number | null
          dwolla_transfer_id?: string | null
          early_payout_fee?: number | null
          gross_amount?: number | null
          hours_worked?: number | null
          id?: string
          is_early_payout?: boolean | null
          net_amount?: number | null
          notes?: string | null
          payment_date?: string | null
          payment_method?: string | null
          payment_processor_id?: string | null
          payment_reference?: string | null
          payout_date?: string | null
          payout_number?: string | null
          payroll_id?: string | null
          period_end?: string | null
          period_start?: string | null
          processed_at?: string | null
          status?: string | null
          tips?: number | null
          updated_at?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_payroll_id_fkey"
            columns: ["payroll_id"]
            isOneToOne: false
            referencedRelation: "payrolls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      payrolls: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          pay_date: string
          payroll_number: string | null
          period_end: string
          period_start: string
          processed_at: string | null
          processed_by: string | null
          status: string | null
          total_deductions: number | null
          total_gross: number | null
          total_net: number | null
          updated_at: string | null
          valet_count: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          pay_date: string
          payroll_number?: string | null
          period_end: string
          period_start: string
          processed_at?: string | null
          processed_by?: string | null
          status?: string | null
          total_deductions?: number | null
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string | null
          valet_count?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          pay_date?: string
          payroll_number?: string | null
          period_end?: string
          period_start?: string
          processed_at?: string | null
          processed_by?: string | null
          status?: string | null
          total_deductions?: number | null
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string | null
          valet_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payrolls_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          agent_confidence: number | null
          agent_metadata: Json | null
          ai_analyzed: boolean | null
          ai_description: string | null
          ai_tags: string[] | null
          clean_id: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          id: string
          location: Json | null
          metadata: Json | null
          photo_type: string | null
          photo_url: string
          priority: number | null
          source_id: string | null
          source_type: string | null
          status: string | null
          tags: string[] | null
          taken_at: string | null
          taken_by: string | null
          thumbnail_url: string | null
          updated_at: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_metadata?: Json | null
          ai_analyzed?: boolean | null
          ai_description?: string | null
          ai_tags?: string[] | null
          clean_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          location?: Json | null
          metadata?: Json | null
          photo_type?: string | null
          photo_url: string
          priority?: number | null
          source_id?: string | null
          source_type?: string | null
          status?: string | null
          tags?: string[] | null
          taken_at?: string | null
          taken_by?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_metadata?: Json | null
          ai_analyzed?: boolean | null
          ai_description?: string | null
          ai_tags?: string[] | null
          clean_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          id?: string
          location?: Json | null
          metadata?: Json | null
          photo_type?: string | null
          photo_url?: string
          priority?: number | null
          source_id?: string | null
          source_type?: string | null
          status?: string | null
          tags?: string[] | null
          taken_at?: string | null
          taken_by?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      platform_activities: {
        Row: {
          action: string
          agent_confidence: number | null
          agent_id: string | null
          agent_type: string | null
          assignment_id: string | null
          business_impact: Json | null
          category: string | null
          changes: Json | null
          client_id: string | null
          component: string | null
          context: string | null
          created_at: string | null
          data: Json | null
          entity_id: string | null
          entity_name: string | null
          entity_type: string
          id: string
          ip_address: unknown | null
          message: string | null
          metadata: Json | null
          new_values: Json | null
          old_values: Json | null
          payment_id: string | null
          request_id: string | null
          session_id: string | null
          severity: string | null
          source: string | null
          tags: string[] | null
          timestamp: string | null
          user_agent: string | null
          user_id: string | null
          user_name: string | null
          user_role: string | null
          valet_id: string | null
        }
        Insert: {
          action: string
          agent_confidence?: number | null
          agent_id?: string | null
          agent_type?: string | null
          assignment_id?: string | null
          business_impact?: Json | null
          category?: string | null
          changes?: Json | null
          client_id?: string | null
          component?: string | null
          context?: string | null
          created_at?: string | null
          data?: Json | null
          entity_id?: string | null
          entity_name?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown | null
          message?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          payment_id?: string | null
          request_id?: string | null
          session_id?: string | null
          severity?: string | null
          source?: string | null
          tags?: string[] | null
          timestamp?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_role?: string | null
          valet_id?: string | null
        }
        Update: {
          action?: string
          agent_confidence?: number | null
          agent_id?: string | null
          agent_type?: string | null
          assignment_id?: string | null
          business_impact?: Json | null
          category?: string | null
          changes?: Json | null
          client_id?: string | null
          component?: string | null
          context?: string | null
          created_at?: string | null
          data?: Json | null
          entity_id?: string | null
          entity_name?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown | null
          message?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          payment_id?: string | null
          request_id?: string | null
          session_id?: string | null
          severity?: string | null
          source?: string | null
          tags?: string[] | null
          timestamp?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_role?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_activities_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "platform_activities_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_activities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_activities_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_activities_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admin: {
        Row: {
          config_data: Json | null
          config_name: string
          created_at: string | null
          environment: string
          feature_flags: Json | null
          id: number
          rate_limits: Json | null
          updated_at: string | null
        }
        Insert: {
          config_data?: Json | null
          config_name: string
          created_at?: string | null
          environment: string
          feature_flags?: Json | null
          id?: never
          rate_limits?: Json | null
          updated_at?: string | null
        }
        Update: {
          config_data?: Json | null
          config_name?: string
          created_at?: string | null
          environment?: string
          feature_flags?: Json | null
          id?: never
          rate_limits?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      platform_configurations: {
        Row: {
          approved_by: string | null
          category: string
          created_at: string | null
          created_by: string | null
          data_type: string
          description: string | null
          id: string
          is_active: boolean | null
          requires_approval: boolean | null
          rule_key: string
          rule_name: string
          rule_value: Json
          updated_at: string | null
          version: number | null
        }
        Insert: {
          approved_by?: string | null
          category: string
          created_at?: string | null
          created_by?: string | null
          data_type: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          requires_approval?: boolean | null
          rule_key: string
          rule_name: string
          rule_value: Json
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          approved_by?: string | null
          category?: string
          created_at?: string | null
          created_by?: string | null
          data_type?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          requires_approval?: boolean | null
          rule_key?: string
          rule_name?: string
          rule_value?: Json
          updated_at?: string | null
          version?: number | null
        }
        Relationships: []
      }
      policies: {
        Row: {
          acknowledgments: Json | null
          agent_metadata: Json | null
          applies_to: string[] | null
          category: string | null
          clean_id: string | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          effective_date: string
          exceptions: Json | null
          id: string
          metadata: Json | null
          policy_code: string | null
          policy_name: string
          policy_text: string
          priority: number | null
          requires_acknowledgment: boolean | null
          status: string | null
          summary: string | null
          supersedes_policy_id: string | null
          updated_at: string | null
          version_number: string | null
        }
        Insert: {
          acknowledgments?: Json | null
          agent_metadata?: Json | null
          applies_to?: string[] | null
          category?: string | null
          clean_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          effective_date: string
          exceptions?: Json | null
          id?: string
          metadata?: Json | null
          policy_code?: string | null
          policy_name: string
          policy_text: string
          priority?: number | null
          requires_acknowledgment?: boolean | null
          status?: string | null
          summary?: string | null
          supersedes_policy_id?: string | null
          updated_at?: string | null
          version_number?: string | null
        }
        Update: {
          acknowledgments?: Json | null
          agent_metadata?: Json | null
          applies_to?: string[] | null
          category?: string | null
          clean_id?: string | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          effective_date?: string
          exceptions?: Json | null
          id?: string
          metadata?: Json | null
          policy_code?: string | null
          policy_name?: string
          policy_text?: string
          priority?: number | null
          requires_acknowledgment?: boolean | null
          status?: string | null
          summary?: string | null
          supersedes_policy_id?: string | null
          updated_at?: string | null
          version_number?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          advance_booking_hours: number | null
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          agent_webhook: string | null
          attributes: Json | null
          auto_approve: boolean | null
          base_pay_rate: number | null
          bubble_id: string | null
          cancellation_hours: number | null
          charge_rate: number | null
          charge_type: string | null
          client_id: string | null
          client_rate: number | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          max_valets: number | null
          metadata: Json | null
          min_valets: number | null
          name: string
          pay_type: string | null
          position_type: string
          power_score_override: boolean | null
          product_type: string | null
          requires_certification: string[] | null
          requires_gps: boolean | null
          requires_photo: boolean | null
          sales_percentage: number | null
          service_category: string | null
          skill_requirements: Json | null
          tags: string[] | null
          updated_at: string | null
          valet_rate: number | null
          xp_multiplier: number | null
        }
        Insert: {
          advance_booking_hours?: number | null
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          attributes?: Json | null
          auto_approve?: boolean | null
          base_pay_rate?: number | null
          bubble_id?: string | null
          cancellation_hours?: number | null
          charge_rate?: number | null
          charge_type?: string | null
          client_id?: string | null
          client_rate?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name: string
          pay_type?: string | null
          position_type: string
          power_score_override?: boolean | null
          product_type?: string | null
          requires_certification?: string[] | null
          requires_gps?: boolean | null
          requires_photo?: boolean | null
          sales_percentage?: number | null
          service_category?: string | null
          skill_requirements?: Json | null
          tags?: string[] | null
          updated_at?: string | null
          valet_rate?: number | null
          xp_multiplier?: number | null
        }
        Update: {
          advance_booking_hours?: number | null
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          attributes?: Json | null
          auto_approve?: boolean | null
          base_pay_rate?: number | null
          bubble_id?: string | null
          cancellation_hours?: number | null
          charge_rate?: number | null
          charge_type?: string | null
          client_id?: string | null
          client_rate?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name?: string
          pay_type?: string | null
          position_type?: string
          power_score_override?: boolean | null
          product_type?: string | null
          requires_certification?: string[] | null
          requires_gps?: boolean | null
          requires_photo?: boolean | null
          sales_percentage?: number | null
          service_category?: string | null
          skill_requirements?: Json | null
          tags?: string[] | null
          updated_at?: string | null
          valet_rate?: number | null
          xp_multiplier?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      push_notifications: {
        Row: {
          created_at: string | null
          data: Json | null
          failed_reason: string | null
          id: string
          max_retries: number | null
          message: string
          priority: string | null
          retry_count: number | null
          sent_at: string | null
          status: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          data?: Json | null
          failed_reason?: string | null
          id?: string
          max_retries?: number | null
          message: string
          priority?: string | null
          retry_count?: number | null
          sent_at?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          data?: Json | null
          failed_reason?: string | null
          id?: string
          max_retries?: number | null
          message?: string
          priority?: string | null
          retry_count?: number | null
          sent_at?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      qbo_auth_tokens: {
        Row: {
          access_token: string
          created_at: string | null
          expires_at: string
          id: string
          is_active: boolean | null
          realm_id: string
          refresh_token: string
          scope: string | null
          token_type: string | null
          updated_at: string | null
        }
        Insert: {
          access_token: string
          created_at?: string | null
          expires_at: string
          id?: string
          is_active?: boolean | null
          realm_id: string
          refresh_token: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          realm_id?: string
          refresh_token?: string
          scope?: string | null
          token_type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      qbo_connections: {
        Row: {
          base_url: string
          company_name: string
          connected_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          is_sandbox: boolean | null
          last_sync: string | null
          realm_id: string
          sync_status: string | null
          updated_at: string | null
        }
        Insert: {
          base_url: string
          company_name: string
          connected_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          is_sandbox?: boolean | null
          last_sync?: string | null
          realm_id: string
          sync_status?: string | null
          updated_at?: string | null
        }
        Update: {
          base_url?: string
          company_name?: string
          connected_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          is_sandbox?: boolean | null
          last_sync?: string | null
          realm_id?: string
          sync_status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      qbo_customers: {
        Row: {
          active: boolean | null
          balance: number | null
          billing_address: Json | null
          company_name: string | null
          created_at: string | null
          credit_limit: number | null
          currency_code: string | null
          email: string | null
          id: string
          name: string
          payment_terms: string | null
          phone: string | null
          qbo_created_time: string | null
          qbo_id: string
          qbo_last_updated_time: string | null
          realm_id: string
          shipping_address: Json | null
          sync_token: string | null
          tax_exempt: boolean | null
          updated_at: string | null
        }
        Insert: {
          active?: boolean | null
          balance?: number | null
          billing_address?: Json | null
          company_name?: string | null
          created_at?: string | null
          credit_limit?: number | null
          currency_code?: string | null
          email?: string | null
          id?: string
          name: string
          payment_terms?: string | null
          phone?: string | null
          qbo_created_time?: string | null
          qbo_id: string
          qbo_last_updated_time?: string | null
          realm_id: string
          shipping_address?: Json | null
          sync_token?: string | null
          tax_exempt?: boolean | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          balance?: number | null
          billing_address?: Json | null
          company_name?: string | null
          created_at?: string | null
          credit_limit?: number | null
          currency_code?: string | null
          email?: string | null
          id?: string
          name?: string
          payment_terms?: string | null
          phone?: string | null
          qbo_created_time?: string | null
          qbo_id?: string
          qbo_last_updated_time?: string | null
          realm_id?: string
          shipping_address?: Json | null
          sync_token?: string | null
          tax_exempt?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      qbo_invoices: {
        Row: {
          allow_online_ach_payment: boolean | null
          allow_online_credit_card_payment: boolean | null
          balance: number | null
          billing_address: Json | null
          class_ref: string | null
          created_at: string | null
          currency_code: string | null
          customer_memo: string | null
          customer_ref_id: string
          department_ref: string | null
          deposit: number | null
          doc_number: string | null
          due_date: string | null
          email_status: string | null
          email_status_qbo: string | null
          exchange_rate: number | null
          id: string
          invoice_date: string
          print_status: string | null
          private_note: string | null
          qbo_created_time: string | null
          qbo_id: string
          qbo_last_updated_time: string | null
          realm_id: string
          ship_date: string | null
          shipping_address: Json | null
          subtotal: number | null
          sync_token: string | null
          tax_amount: number | null
          total_amount: number | null
          tracking_num: string | null
          updated_at: string | null
        }
        Insert: {
          allow_online_ach_payment?: boolean | null
          allow_online_credit_card_payment?: boolean | null
          balance?: number | null
          billing_address?: Json | null
          class_ref?: string | null
          created_at?: string | null
          currency_code?: string | null
          customer_memo?: string | null
          customer_ref_id: string
          department_ref?: string | null
          deposit?: number | null
          doc_number?: string | null
          due_date?: string | null
          email_status?: string | null
          email_status_qbo?: string | null
          exchange_rate?: number | null
          id?: string
          invoice_date: string
          print_status?: string | null
          private_note?: string | null
          qbo_created_time?: string | null
          qbo_id: string
          qbo_last_updated_time?: string | null
          realm_id: string
          ship_date?: string | null
          shipping_address?: Json | null
          subtotal?: number | null
          sync_token?: string | null
          tax_amount?: number | null
          total_amount?: number | null
          tracking_num?: string | null
          updated_at?: string | null
        }
        Update: {
          allow_online_ach_payment?: boolean | null
          allow_online_credit_card_payment?: boolean | null
          balance?: number | null
          billing_address?: Json | null
          class_ref?: string | null
          created_at?: string | null
          currency_code?: string | null
          customer_memo?: string | null
          customer_ref_id?: string
          department_ref?: string | null
          deposit?: number | null
          doc_number?: string | null
          due_date?: string | null
          email_status?: string | null
          email_status_qbo?: string | null
          exchange_rate?: number | null
          id?: string
          invoice_date?: string
          print_status?: string | null
          private_note?: string | null
          qbo_created_time?: string | null
          qbo_id?: string
          qbo_last_updated_time?: string | null
          realm_id?: string
          ship_date?: string | null
          shipping_address?: Json | null
          subtotal?: number | null
          sync_token?: string | null
          tax_amount?: number | null
          total_amount?: number | null
          tracking_num?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      qbo_payments: {
        Row: {
          created_at: string | null
          currency_code: string | null
          customer_ref_id: string
          deposit_to_account_ref: string | null
          exchange_rate: number | null
          id: string
          payment_date: string
          payment_method_ref: string | null
          payment_ref_num: string | null
          private_note: string | null
          process_payment: boolean | null
          qbo_created_time: string | null
          qbo_id: string
          qbo_last_updated_time: string | null
          realm_id: string
          sync_token: string | null
          total_amount: number
          unapplied_amount: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          currency_code?: string | null
          customer_ref_id: string
          deposit_to_account_ref?: string | null
          exchange_rate?: number | null
          id?: string
          payment_date: string
          payment_method_ref?: string | null
          payment_ref_num?: string | null
          private_note?: string | null
          process_payment?: boolean | null
          qbo_created_time?: string | null
          qbo_id: string
          qbo_last_updated_time?: string | null
          realm_id: string
          sync_token?: string | null
          total_amount: number
          unapplied_amount?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          currency_code?: string | null
          customer_ref_id?: string
          deposit_to_account_ref?: string | null
          exchange_rate?: number | null
          id?: string
          payment_date?: string
          payment_method_ref?: string | null
          payment_ref_num?: string | null
          private_note?: string | null
          process_payment?: boolean | null
          qbo_created_time?: string | null
          qbo_id?: string
          qbo_last_updated_time?: string | null
          realm_id?: string
          sync_token?: string | null
          total_amount?: number
          unapplied_amount?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      qbo_sync_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          duration_seconds: number | null
          entity_id: string | null
          entity_type: string
          error_message: string | null
          id: string
          realm_id: string
          records_created: number | null
          records_failed: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          sync_status: string
          sync_type: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          entity_id?: string | null
          entity_type: string
          error_message?: string | null
          id?: string
          realm_id: string
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          sync_status: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          entity_id?: string | null
          entity_type?: string
          error_message?: string | null
          id?: string
          realm_id?: string
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          sync_status?: string
          sync_type?: string
        }
        Relationships: []
      }
      quickbooks_1099_backup: {
        Row: {
          backup_timestamp: string | null
          form_type: string | null
          id: number
          qb_vendor_id: string
          raw_data: Json
          tax_year: number | null
          total_1099_amount: number | null
          vendor_name: string | null
        }
        Insert: {
          backup_timestamp?: string | null
          form_type?: string | null
          id?: number
          qb_vendor_id: string
          raw_data: Json
          tax_year?: number | null
          total_1099_amount?: number | null
          vendor_name?: string | null
        }
        Update: {
          backup_timestamp?: string | null
          form_type?: string | null
          id?: number
          qb_vendor_id?: string
          raw_data?: Json
          tax_year?: number | null
          total_1099_amount?: number | null
          vendor_name?: string | null
        }
        Relationships: []
      }
      quickbooks_backup: {
        Row: {
          created_by: string | null
          data: Json
          entity_type: string
          id: string
          imported_at: string | null
          metadata: Json | null
          processed: boolean | null
          qb_id: string | null
          qb_sync_token: string | null
        }
        Insert: {
          created_by?: string | null
          data: Json
          entity_type: string
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          processed?: boolean | null
          qb_id?: string | null
          qb_sync_token?: string | null
        }
        Update: {
          created_by?: string | null
          data?: Json
          entity_type?: string
          id?: string
          imported_at?: string | null
          metadata?: Json | null
          processed?: boolean | null
          qb_id?: string | null
          qb_sync_token?: string | null
        }
        Relationships: []
      }
      quickbooks_customers_staging: {
        Row: {
          balance: number | null
          billing_address: Json | null
          company_name: string | null
          contact_name: string | null
          created_date: string | null
          credit_limit: number | null
          email: string | null
          id: string
          imported_at: string | null
          migration_session_id: string | null
          modified_date: string | null
          payment_terms: string | null
          phone: string | null
          processed: boolean | null
          quickbooks_id: string
          raw_data: Json
          shipping_address: Json | null
          validation_errors: Json | null
        }
        Insert: {
          balance?: number | null
          billing_address?: Json | null
          company_name?: string | null
          contact_name?: string | null
          created_date?: string | null
          credit_limit?: number | null
          email?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          payment_terms?: string | null
          phone?: string | null
          processed?: boolean | null
          quickbooks_id: string
          raw_data: Json
          shipping_address?: Json | null
          validation_errors?: Json | null
        }
        Update: {
          balance?: number | null
          billing_address?: Json | null
          company_name?: string | null
          contact_name?: string | null
          created_date?: string | null
          credit_limit?: number | null
          email?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          modified_date?: string | null
          payment_terms?: string | null
          phone?: string | null
          processed?: boolean | null
          quickbooks_id?: string
          raw_data?: Json
          shipping_address?: Json | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      quickbooks_invoices_backup: {
        Row: {
          backup_timestamp: string | null
          balance: number | null
          customer_ref: string | null
          due_date: string | null
          id: number
          invoice_number: string | null
          qb_invoice_id: string
          raw_data: Json
          status: string | null
          total_amount: number | null
          txn_date: string | null
        }
        Insert: {
          backup_timestamp?: string | null
          balance?: number | null
          customer_ref?: string | null
          due_date?: string | null
          id?: number
          invoice_number?: string | null
          qb_invoice_id: string
          raw_data: Json
          status?: string | null
          total_amount?: number | null
          txn_date?: string | null
        }
        Update: {
          backup_timestamp?: string | null
          balance?: number | null
          customer_ref?: string | null
          due_date?: string | null
          id?: number
          invoice_number?: string | null
          qb_invoice_id?: string
          raw_data?: Json
          status?: string | null
          total_amount?: number | null
          txn_date?: string | null
        }
        Relationships: []
      }
      quickbooks_invoices_staging: {
        Row: {
          balance_due: number | null
          customer_quickbooks_id: string | null
          due_date: string | null
          id: string
          imported_at: string | null
          invoice_date: string | null
          invoice_number: string | null
          line_items: Json | null
          migration_session_id: string | null
          paid_amount: number | null
          processed: boolean | null
          quickbooks_id: string
          raw_data: Json
          status: string | null
          total_amount: number | null
          validation_errors: Json | null
        }
        Insert: {
          balance_due?: number | null
          customer_quickbooks_id?: string | null
          due_date?: string | null
          id?: string
          imported_at?: string | null
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: Json | null
          migration_session_id?: string | null
          paid_amount?: number | null
          processed?: boolean | null
          quickbooks_id: string
          raw_data: Json
          status?: string | null
          total_amount?: number | null
          validation_errors?: Json | null
        }
        Update: {
          balance_due?: number | null
          customer_quickbooks_id?: string | null
          due_date?: string | null
          id?: string
          imported_at?: string | null
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: Json | null
          migration_session_id?: string | null
          paid_amount?: number | null
          processed?: boolean | null
          quickbooks_id?: string
          raw_data?: Json
          status?: string | null
          total_amount?: number | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      quickbooks_payments_backup: {
        Row: {
          backup_timestamp: string | null
          customer_ref: string | null
          deposit_account: string | null
          id: number
          payment_amount: number | null
          payment_date: string | null
          payment_method: string | null
          qb_payment_id: string
          raw_data: Json
        }
        Insert: {
          backup_timestamp?: string | null
          customer_ref?: string | null
          deposit_account?: string | null
          id?: number
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          qb_payment_id: string
          raw_data: Json
        }
        Update: {
          backup_timestamp?: string | null
          customer_ref?: string | null
          deposit_account?: string | null
          id?: number
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          qb_payment_id?: string
          raw_data?: Json
        }
        Relationships: []
      }
      quickbooks_payments_staging: {
        Row: {
          amount: number | null
          applied_to_invoices: Json | null
          customer_quickbooks_id: string | null
          id: string
          imported_at: string | null
          migration_session_id: string | null
          payment_date: string | null
          payment_method: string | null
          processed: boolean | null
          quickbooks_id: string
          raw_data: Json
          reference_number: string | null
          validation_errors: Json | null
        }
        Insert: {
          amount?: number | null
          applied_to_invoices?: Json | null
          customer_quickbooks_id?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          payment_date?: string | null
          payment_method?: string | null
          processed?: boolean | null
          quickbooks_id: string
          raw_data: Json
          reference_number?: string | null
          validation_errors?: Json | null
        }
        Update: {
          amount?: number | null
          applied_to_invoices?: Json | null
          customer_quickbooks_id?: string | null
          id?: string
          imported_at?: string | null
          migration_session_id?: string | null
          payment_date?: string | null
          payment_method?: string | null
          processed?: boolean | null
          quickbooks_id?: string
          raw_data?: Json
          reference_number?: string | null
          validation_errors?: Json | null
        }
        Relationships: []
      }
      rag_docs: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      rag_documents: {
        Row: {
          content: string | null
          created_at: string | null
          embedding_id: string | null
          id: string
          indexed_at: string | null
          metadata: Json | null
          source: string | null
          type: string | null
          updated_at: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          embedding_id?: string | null
          id: string
          indexed_at?: string | null
          metadata?: Json | null
          source?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string | null
          embedding_id?: string | null
          id?: string
          indexed_at?: string | null
          metadata?: Json | null
          source?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      rag_embeddings: {
        Row: {
          created_at: string | null
          document_id: string | null
          embedding: string | null
          id: string
          metadata: Json | null
        }
        Insert: {
          created_at?: string | null
          document_id?: string | null
          embedding?: string | null
          id: string
          metadata?: Json | null
        }
        Update: {
          created_at?: string | null
          document_id?: string | null
          embedding?: string | null
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "rag_embeddings_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "rag_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      ratings: {
        Row: {
          appearance_rating: number | null
          assignment_id: string | null
          bubble_id: string | null
          client_id: string | null
          communication_rating: number | null
          created_at: string | null
          customer_comment: string | null
          id: string
          manager_notes: string | null
          metadata: Json | null
          overall_rating: number
          power_score_impact: number | null
          professionalism_rating: number | null
          punctuality_rating: number | null
          responded_at: string | null
          updated_at: string | null
          valet_id: string | null
          valet_response: string | null
          verification_method: string | null
          verified: boolean | null
          xp_awarded: number | null
        }
        Insert: {
          appearance_rating?: number | null
          assignment_id?: string | null
          bubble_id?: string | null
          client_id?: string | null
          communication_rating?: number | null
          created_at?: string | null
          customer_comment?: string | null
          id?: string
          manager_notes?: string | null
          metadata?: Json | null
          overall_rating: number
          power_score_impact?: number | null
          professionalism_rating?: number | null
          punctuality_rating?: number | null
          responded_at?: string | null
          updated_at?: string | null
          valet_id?: string | null
          valet_response?: string | null
          verification_method?: string | null
          verified?: boolean | null
          xp_awarded?: number | null
        }
        Update: {
          appearance_rating?: number | null
          assignment_id?: string | null
          bubble_id?: string | null
          client_id?: string | null
          communication_rating?: number | null
          created_at?: string | null
          customer_comment?: string | null
          id?: string
          manager_notes?: string | null
          metadata?: Json | null
          overall_rating?: number
          power_score_impact?: number | null
          professionalism_rating?: number | null
          punctuality_rating?: number | null
          responded_at?: string | null
          updated_at?: string | null
          valet_id?: string | null
          valet_response?: string | null
          verification_method?: string | null
          verified?: boolean | null
          xp_awarded?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ratings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_assignments: {
        Row: {
          created_at: string | null
          day_of_week: number
          end_date: string | null
          end_time: string
          id: string
          location_id: string | null
          product_id: string | null
          service_id: string | null
          start_date: string
          start_time: string
        }
        Insert: {
          created_at?: string | null
          day_of_week: number
          end_date?: string | null
          end_time: string
          id?: string
          location_id?: string | null
          product_id?: string | null
          service_id?: string | null
          start_date: string
          start_time: string
        }
        Update: {
          created_at?: string | null
          day_of_week?: number
          end_date?: string | null
          end_time?: string
          id?: string
          location_id?: string | null
          product_id?: string | null
          service_id?: string | null
          start_date?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_assignments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_assignments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_assignments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_assignment_positions: {
        Row: {
          created_at: string | null
          created_by: string | null
          custom_hourly_rate: number | null
          end_date: string | null
          id: string
          is_primary: boolean | null
          notes: string | null
          position_id: string
          roster_assignment_id: string
          start_date: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          custom_hourly_rate?: number | null
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          position_id: string
          roster_assignment_id: string
          start_date?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          custom_hourly_rate?: number | null
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          position_id?: string
          roster_assignment_id?: string
          start_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_assignment_positions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "roster_positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_assignment_positions_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "active_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_assignment_positions_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_assignment_positions_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_with_positions"
            referencedColumns: ["roster_assignment_id"]
          },
        ]
      }
      roster_assignments: {
        Row: {
          client_id: string
          created_at: string | null
          created_by: string | null
          custom_hourly_rate: number | null
          end_date: string | null
          id: string
          notes: string | null
          position_id: string | null
          start_date: string
          status: string | null
          updated_at: string | null
          valet_id: string
        }
        Insert: {
          client_id: string
          created_at?: string | null
          created_by?: string | null
          custom_hourly_rate?: number | null
          end_date?: string | null
          id?: string
          notes?: string | null
          position_id?: string | null
          start_date?: string
          status?: string | null
          updated_at?: string | null
          valet_id: string
        }
        Update: {
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          custom_hourly_rate?: number | null
          end_date?: string | null
          id?: string
          notes?: string | null
          position_id?: string | null
          start_date?: string
          status?: string | null
          updated_at?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roster_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "roster_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_capabilities: {
        Row: {
          capability_type: string
          created_at: string | null
          expires_date: string | null
          granted_by: string | null
          granted_date: string
          id: string
          notes: string | null
          roster_assignment_id: string
          status: string | null
        }
        Insert: {
          capability_type: string
          created_at?: string | null
          expires_date?: string | null
          granted_by?: string | null
          granted_date?: string
          id?: string
          notes?: string | null
          roster_assignment_id: string
          status?: string | null
        }
        Update: {
          capability_type?: string
          created_at?: string | null
          expires_date?: string | null
          granted_by?: string | null
          granted_date?: string
          id?: string
          notes?: string | null
          roster_assignment_id?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_capabilities_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "active_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_capabilities_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_capabilities_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_with_positions"
            referencedColumns: ["roster_assignment_id"]
          },
        ]
      }
      roster_history: {
        Row: {
          action: string
          changed_at: string | null
          changed_by: string | null
          id: string
          ip_address: unknown | null
          new_value: Json | null
          old_value: Json | null
          reason: string | null
          roster_assignment_id: string | null
        }
        Insert: {
          action: string
          changed_at?: string | null
          changed_by?: string | null
          id?: string
          ip_address?: unknown | null
          new_value?: Json | null
          old_value?: Json | null
          reason?: string | null
          roster_assignment_id?: string | null
        }
        Update: {
          action?: string
          changed_at?: string | null
          changed_by?: string | null
          id?: string
          ip_address?: unknown | null
          new_value?: Json | null
          old_value?: Json | null
          reason?: string | null
          roster_assignment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_history_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "active_roster_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_history_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_history_roster_assignment_id_fkey"
            columns: ["roster_assignment_id"]
            isOneToOne: false
            referencedRelation: "roster_with_positions"
            referencedColumns: ["roster_assignment_id"]
          },
        ]
      }
      roster_positions: {
        Row: {
          base_hourly_rate: number | null
          code: string
          color: string | null
          created_at: string | null
          hierarchy_rank: number
          icon: string | null
          id: string
          name: string
          permissions: string[] | null
          updated_at: string | null
          xp_bonus: number | null
        }
        Insert: {
          base_hourly_rate?: number | null
          code: string
          color?: string | null
          created_at?: string | null
          hierarchy_rank: number
          icon?: string | null
          id?: string
          name: string
          permissions?: string[] | null
          updated_at?: string | null
          xp_bonus?: number | null
        }
        Update: {
          base_hourly_rate?: number | null
          code?: string
          color?: string | null
          created_at?: string | null
          hierarchy_rank?: number
          icon?: string | null
          id?: string
          name?: string
          permissions?: string[] | null
          updated_at?: string | null
          xp_bonus?: number | null
        }
        Relationships: []
      }
      rosters: {
        Row: {
          active: boolean | null
          bubble_id: string | null
          client_id: string | null
          created_at: string | null
          end_date: string | null
          id: string
          product_id: string | null
          start_date: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          active?: boolean | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          product_id?: string | null
          start_date?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          active?: boolean | null
          bubble_id?: string | null
          client_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          product_id?: string | null
          start_date?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rosters_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rosters_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rosters_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rosters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_transactions: {
        Row: {
          cash_amount: number | null
          client_id: string
          created_at: string | null
          credit_amount: number | null
          data_source: string | null
          gseat_transaction_id: string | null
          id: string
          last_sync_at: string | null
          migrated_from: string | null
          service_type: string | null
          square_data: Json | null
          synced_to_weekly: boolean | null
          tip_amount: number | null
          total_amount: number | null
          transaction_date: string
          transaction_timestamp: string | null
          transaction_type: string | null
          weekly_performance_id: string | null
        }
        Insert: {
          cash_amount?: number | null
          client_id: string
          created_at?: string | null
          credit_amount?: number | null
          data_source?: string | null
          gseat_transaction_id?: string | null
          id?: string
          last_sync_at?: string | null
          migrated_from?: string | null
          service_type?: string | null
          square_data?: Json | null
          synced_to_weekly?: boolean | null
          tip_amount?: number | null
          total_amount?: number | null
          transaction_date: string
          transaction_timestamp?: string | null
          transaction_type?: string | null
          weekly_performance_id?: string | null
        }
        Update: {
          cash_amount?: number | null
          client_id?: string
          created_at?: string | null
          credit_amount?: number | null
          data_source?: string | null
          gseat_transaction_id?: string | null
          id?: string
          last_sync_at?: string | null
          migrated_from?: string | null
          service_type?: string | null
          square_data?: Json | null
          synced_to_weekly?: boolean | null
          tip_amount?: number | null
          total_amount?: number | null
          transaction_date?: string
          transaction_timestamp?: string | null
          transaction_type?: string | null
          weekly_performance_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_transactions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_transactions_weekly_performance_id_fkey"
            columns: ["weekly_performance_id"]
            isOneToOne: false
            referencedRelation: "weekly_performance"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_events: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          assignment_id: string | null
          created_at: string | null
          description: string | null
          end_time: string
          event_type: string
          id: string
          location: Json | null
          start_time: string
          status: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          created_at?: string | null
          description?: string | null
          end_time: string
          event_type: string
          id?: string
          location?: Json | null
          start_time: string
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          created_at?: string | null
          description?: string | null
          end_time?: string
          event_type?: string
          id?: string
          location?: Json | null
          start_time?: string
          status?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_events_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "scheduled_events_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduler: {
        Row: {
          agent_metadata: Json | null
          assigned_hours: number | null
          assignment_ids: string[] | null
          availability_end: string | null
          availability_start: string | null
          blocked_times: Json | null
          clean_id: string | null
          conflict_details: Json | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          has_conflicts: boolean | null
          id: string
          is_available: boolean | null
          metadata: Json | null
          preferred_locations: string[] | null
          priority: number | null
          schedule_date: string
          status: string | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          agent_metadata?: Json | null
          assigned_hours?: number | null
          assignment_ids?: string[] | null
          availability_end?: string | null
          availability_start?: string | null
          blocked_times?: Json | null
          clean_id?: string | null
          conflict_details?: Json | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          has_conflicts?: boolean | null
          id?: string
          is_available?: boolean | null
          metadata?: Json | null
          preferred_locations?: string[] | null
          priority?: number | null
          schedule_date: string
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          agent_metadata?: Json | null
          assigned_hours?: number | null
          assignment_ids?: string[] | null
          availability_end?: string | null
          availability_start?: string | null
          blocked_times?: Json | null
          clean_id?: string | null
          conflict_details?: Json | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          has_conflicts?: boolean | null
          id?: string
          is_available?: boolean | null
          metadata?: Json | null
          preferred_locations?: string[] | null
          priority?: number | null
          schedule_date?: string
          status?: string | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduler_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      scoring_formulas: {
        Row: {
          created_at: string | null
          formula_config: Json
          formula_name: string
          formula_type: string
          id: string
          is_active: boolean | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          formula_config: Json
          formula_name: string
          formula_type: string
          id?: string
          is_active?: boolean | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          formula_config?: Json
          formula_name?: string
          formula_type?: string
          id?: string
          is_active?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      service_agreements: {
        Row: {
          agreement_number: string | null
          billing_model: string | null
          client_id: string
          created_at: string | null
          created_by: string | null
          custom_terms: Json | null
          description: string | null
          end_date: string | null
          id: string
          metadata: Json | null
          monthly_value: number | null
          name: string
          service_requirements: Json | null
          start_date: string
          status: string | null
          updated_at: string | null
        }
        Insert: {
          agreement_number?: string | null
          billing_model?: string | null
          client_id: string
          created_at?: string | null
          created_by?: string | null
          custom_terms?: Json | null
          description?: string | null
          end_date?: string | null
          id?: string
          metadata?: Json | null
          monthly_value?: number | null
          name: string
          service_requirements?: Json | null
          start_date: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          agreement_number?: string | null
          billing_model?: string | null
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          custom_terms?: Json | null
          description?: string | null
          end_date?: string | null
          id?: string
          metadata?: Json | null
          monthly_value?: number | null
          name?: string
          service_requirements?: Json | null
          start_date?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_agreements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      service_categories: {
        Row: {
          category_type: string | null
          client_id: string | null
          color: string | null
          created_at: string | null
          default_duration_hours: number | null
          default_end_time: string | null
          default_start_time: string | null
          description: string | null
          display_order: number | null
          emoji: string | null
          id: string
          is_active: boolean | null
          is_custom: boolean | null
          name: string
          slug: string
          venue: string | null
        }
        Insert: {
          category_type?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string | null
          default_duration_hours?: number | null
          default_end_time?: string | null
          default_start_time?: string | null
          description?: string | null
          display_order?: number | null
          emoji?: string | null
          id?: string
          is_active?: boolean | null
          is_custom?: boolean | null
          name: string
          slug: string
          venue?: string | null
        }
        Update: {
          category_type?: string | null
          client_id?: string | null
          color?: string | null
          created_at?: string | null
          default_duration_hours?: number | null
          default_end_time?: string | null
          default_start_time?: string | null
          description?: string | null
          display_order?: number | null
          emoji?: string | null
          id?: string
          is_active?: boolean | null
          is_custom?: boolean | null
          name?: string
          slug?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_categories_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      service_containers: {
        Row: {
          client_id: string
          container_type: string | null
          created_at: string | null
          description: string | null
          id: string
          metadata: Json | null
          name: string
          service_week_id: string | null
          shift_block_ids: string[] | null
          updated_at: string | null
          week_number: number | null
          year: number | null
        }
        Insert: {
          client_id: string
          container_type?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          name: string
          service_week_id?: string | null
          shift_block_ids?: string[] | null
          updated_at?: string | null
          week_number?: number | null
          year?: number | null
        }
        Update: {
          client_id?: string
          container_type?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          name?: string
          service_week_id?: string | null
          shift_block_ids?: string[] | null
          updated_at?: string | null
          week_number?: number | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_containers_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      service_points: {
        Row: {
          base_points: number | null
          client_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          effective_date: string
          expiry_date: string | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          multiplier: number | null
          points_per_hour: number | null
          service_type: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          base_points?: number | null
          client_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          effective_date?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          multiplier?: number | null
          points_per_hour?: number | null
          service_type: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          base_points?: number | null
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          effective_date?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          multiplier?: number | null
          points_per_hour?: number | null
          service_type?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_points_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      service_weeks: {
        Row: {
          client_id: string | null
          created_at: string | null
          id: string
          invoice_ids: string[] | null
          metrics: Json | null
          notes: string | null
          service_ids: string[] | null
          status: string
          updated_at: string | null
          week_end_date: string
          week_number: number
          week_start_date: string
          year: number
        }
        Insert: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          invoice_ids?: string[] | null
          metrics?: Json | null
          notes?: string | null
          service_ids?: string[] | null
          status?: string
          updated_at?: string | null
          week_end_date: string
          week_number: number
          week_start_date: string
          year: number
        }
        Update: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          invoice_ids?: string[] | null
          metrics?: Json | null
          notes?: string | null
          service_ids?: string[] | null
          status?: string
          updated_at?: string | null
          week_end_date?: string
          week_number?: number
          week_start_date?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_weeks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          assignment_ids: string[] | null
          client_id: string | null
          created_at: string | null
          created_by: string | null
          end_time: string | null
          id: string
          metadata: Json | null
          notes: string | null
          product_id: string | null
          service_category: string | null
          service_date: string
          service_id: string
          service_type: string | null
          service_week_id: string | null
          start_time: string | null
          status: string | null
          total_client_charge: number | null
          total_hours: number | null
          total_valet_cost: number | null
          updated_at: string | null
          updated_by: string | null
          week_number: number | null
          year: number | null
        }
        Insert: {
          assignment_ids?: string[] | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          end_time?: string | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          product_id?: string | null
          service_category?: string | null
          service_date: string
          service_id: string
          service_type?: string | null
          service_week_id?: string | null
          start_time?: string | null
          status?: string | null
          total_client_charge?: number | null
          total_hours?: number | null
          total_valet_cost?: number | null
          updated_at?: string | null
          updated_by?: string | null
          week_number?: number | null
          year?: number | null
        }
        Update: {
          assignment_ids?: string[] | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          end_time?: string | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          product_id?: string | null
          service_category?: string | null
          service_date?: string
          service_id?: string
          service_type?: string | null
          service_week_id?: string | null
          start_time?: string | null
          status?: string | null
          total_client_charge?: number | null
          total_hours?: number | null
          total_valet_cost?: number | null
          updated_at?: string | null
          updated_by?: string | null
          week_number?: number | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "services_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_templates: {
        Row: {
          auto_publish: boolean | null
          base_rate: number | null
          client_id: string | null
          client_rate: number | null
          created_at: string | null
          created_from: string | null
          day_of_week: number | null
          end_time: string | null
          id: string
          is_active: boolean | null
          location_id: string | null
          max_valets: number | null
          metadata: Json | null
          min_valets: number | null
          name: string
          notes: string | null
          preferred_valets: string[] | null
          product_id: string | null
          recurring_days: string[] | null
          requirements: Json | null
          service_category_id: string | null
          start_time: string | null
          updated_at: string | null
        }
        Insert: {
          auto_publish?: boolean | null
          base_rate?: number | null
          client_id?: string | null
          client_rate?: number | null
          created_at?: string | null
          created_from?: string | null
          day_of_week?: number | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          location_id?: string | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name: string
          notes?: string | null
          preferred_valets?: string[] | null
          product_id?: string | null
          recurring_days?: string[] | null
          requirements?: Json | null
          service_category_id?: string | null
          start_time?: string | null
          updated_at?: string | null
        }
        Update: {
          auto_publish?: boolean | null
          base_rate?: number | null
          client_id?: string | null
          client_rate?: number | null
          created_at?: string | null
          created_from?: string | null
          day_of_week?: number | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          location_id?: string | null
          max_valets?: number | null
          metadata?: Json | null
          min_valets?: number | null
          name?: string
          notes?: string | null
          preferred_valets?: string[] | null
          product_id?: string | null
          recurring_days?: string[] | null
          requirements?: Json | null
          service_category_id?: string | null
          start_time?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shift_templates_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_templates_service_category_id_fkey"
            columns: ["service_category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      shuttle_assignments: {
        Row: {
          actual_dropoff_time: string | null
          actual_pickup_time: string | null
          assignment_date: string
          booking_id: string
          created_at: string
          driver_id: string | null
          estimated_duration: number | null
          id: string
          metadata: Json | null
          notes: string | null
          pickup_time: string
          status: string | null
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          actual_dropoff_time?: string | null
          actual_pickup_time?: string | null
          assignment_date: string
          booking_id: string
          created_at?: string
          driver_id?: string | null
          estimated_duration?: number | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          pickup_time: string
          status?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          actual_dropoff_time?: string | null
          actual_pickup_time?: string | null
          assignment_date?: string
          booking_id?: string
          created_at?: string
          driver_id?: string | null
          estimated_duration?: number | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          pickup_time?: string
          status?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shuttle_assignments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "shuttle_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shuttle_assignments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "shuttle_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shuttle_assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "shuttle_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      shuttle_bookings: {
        Row: {
          booking_number: string
          client_email: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          driver_assigned: string | null
          dropoff_location: string
          estimated_price: number | null
          final_price: number | null
          id: string
          luggage: string | null
          metadata: Json | null
          passengers: number
          payment_status: string | null
          pickup_date: string
          pickup_location: string
          pickup_time: string
          return_date: string | null
          return_time: string | null
          service_type: string | null
          special_requests: string | null
          status: string | null
          updated_at: string
          vehicle_assigned: string | null
        }
        Insert: {
          booking_number: string
          client_email?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          driver_assigned?: string | null
          dropoff_location: string
          estimated_price?: number | null
          final_price?: number | null
          id?: string
          luggage?: string | null
          metadata?: Json | null
          passengers?: number
          payment_status?: string | null
          pickup_date: string
          pickup_location: string
          pickup_time: string
          return_date?: string | null
          return_time?: string | null
          service_type?: string | null
          special_requests?: string | null
          status?: string | null
          updated_at?: string
          vehicle_assigned?: string | null
        }
        Update: {
          booking_number?: string
          client_email?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          driver_assigned?: string | null
          dropoff_location?: string
          estimated_price?: number | null
          final_price?: number | null
          id?: string
          luggage?: string | null
          metadata?: Json | null
          passengers?: number
          payment_status?: string | null
          pickup_date?: string
          pickup_location?: string
          pickup_time?: string
          return_date?: string | null
          return_time?: string | null
          service_type?: string | null
          special_requests?: string | null
          status?: string | null
          updated_at?: string
          vehicle_assigned?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_shuttle_bookings_driver"
            columns: ["driver_assigned"]
            isOneToOne: false
            referencedRelation: "shuttle_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_shuttle_bookings_vehicle"
            columns: ["vehicle_assigned"]
            isOneToOne: false
            referencedRelation: "shuttle_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      shuttle_drivers: {
        Row: {
          created_at: string
          current_vehicle: string | null
          email: string | null
          hire_date: string | null
          id: string
          license_class: string | null
          license_number: string | null
          location: string | null
          metadata: Json | null
          name: string
          phone: string | null
          rating: number | null
          status: string | null
          total_trips: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_vehicle?: string | null
          email?: string | null
          hire_date?: string | null
          id?: string
          license_class?: string | null
          license_number?: string | null
          location?: string | null
          metadata?: Json | null
          name: string
          phone?: string | null
          rating?: number | null
          status?: string | null
          total_trips?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_vehicle?: string | null
          email?: string | null
          hire_date?: string | null
          id?: string
          license_class?: string | null
          license_number?: string | null
          location?: string | null
          metadata?: Json | null
          name?: string
          phone?: string | null
          rating?: number | null
          status?: string | null
          total_trips?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_shuttle_drivers_vehicle"
            columns: ["current_vehicle"]
            isOneToOne: false
            referencedRelation: "shuttle_vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      shuttle_routes: {
        Row: {
          base_price: number | null
          created_at: string
          dropoff_location: string
          estimated_distance: number | null
          estimated_duration: number | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          pickup_location: string
          updated_at: string
        }
        Insert: {
          base_price?: number | null
          created_at?: string
          dropoff_location: string
          estimated_distance?: number | null
          estimated_duration?: number | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          pickup_location: string
          updated_at?: string
        }
        Update: {
          base_price?: number | null
          created_at?: string
          dropoff_location?: string
          estimated_distance?: number | null
          estimated_duration?: number | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          pickup_location?: string
          updated_at?: string
        }
        Relationships: []
      }
      shuttle_vehicles: {
        Row: {
          capacity: number
          created_at: string
          driver_assigned: string | null
          id: string
          last_service: string | null
          license_plate: string | null
          location: string | null
          make: string | null
          metadata: Json | null
          mileage: number | null
          model: string | null
          name: string
          next_service: string | null
          status: string | null
          type: string
          updated_at: string
          year: number | null
        }
        Insert: {
          capacity?: number
          created_at?: string
          driver_assigned?: string | null
          id?: string
          last_service?: string | null
          license_plate?: string | null
          location?: string | null
          make?: string | null
          metadata?: Json | null
          mileage?: number | null
          model?: string | null
          name: string
          next_service?: string | null
          status?: string | null
          type: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          capacity?: number
          created_at?: string
          driver_assigned?: string | null
          id?: string
          last_service?: string | null
          license_plate?: string | null
          location?: string | null
          make?: string | null
          metadata?: Json | null
          mileage?: number | null
          model?: string | null
          name?: string
          next_service?: string | null
          status?: string | null
          type?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_shuttle_vehicles_driver"
            columns: ["driver_assigned"]
            isOneToOne: false
            referencedRelation: "shuttle_drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      syntax_errors: {
        Row: {
          created_at: string | null
          error_message: string
          error_type: string
          file_path: string
          fixed_code: string | null
          group_id: string | null
          id: string
          line_number: number | null
          original_code: string | null
          resolution_notes: string | null
          resolved_at: string | null
          retry_count: number | null
          session_id: string
          status: string | null
        }
        Insert: {
          created_at?: string | null
          error_message: string
          error_type: string
          file_path: string
          fixed_code?: string | null
          group_id?: string | null
          id?: string
          line_number?: number | null
          original_code?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          retry_count?: number | null
          session_id: string
          status?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string
          error_type?: string
          file_path?: string
          fixed_code?: string | null
          group_id?: string | null
          id?: string
          line_number?: number | null
          original_code?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          retry_count?: number | null
          session_id?: string
          status?: string | null
        }
        Relationships: []
      }
      syntax_sessions: {
        Row: {
          ended_at: string | null
          id: string
          last_build_output: string | null
          metadata: Json | null
          resolved_errors: number | null
          started_at: string | null
          status: string | null
          total_errors: number | null
        }
        Insert: {
          ended_at?: string | null
          id: string
          last_build_output?: string | null
          metadata?: Json | null
          resolved_errors?: number | null
          started_at?: string | null
          status?: string | null
          total_errors?: number | null
        }
        Update: {
          ended_at?: string | null
          id?: string
          last_build_output?: string | null
          metadata?: Json | null
          resolved_errors?: number | null
          started_at?: string | null
          status?: string | null
          total_errors?: number | null
        }
        Relationships: []
      }
      system_docs: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      task_bucket: {
        Row: {
          assigned_to: string | null
          checklist: Json | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: number
          task_priority: number | null
          task_status: string
          task_title: string
          task_type: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          checklist?: Json | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: never
          task_priority?: number | null
          task_status: string
          task_title: string
          task_type: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          checklist?: Json | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: never
          task_priority?: number | null
          task_status?: string
          task_title?: string
          task_type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string | null
          description: string | null
          id: number
          requester_id: string
          requester_type: string
          subject: string
          ticket_number: string
          ticket_priority: string
          ticket_status: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string | null
          description?: string | null
          id?: never
          requester_id: string
          requester_type: string
          subject: string
          ticket_number: string
          ticket_priority: string
          ticket_status: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string | null
          description?: string | null
          id?: never
          requester_id?: string
          requester_type?: string
          subject?: string
          ticket_number?: string
          ticket_priority?: string
          ticket_status?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      training_assignments: {
        Row: {
          assignment_id: string
          compensation_earned: number | null
          created_at: string | null
          curriculum_completed: string[] | null
          follow_up_required: boolean | null
          id: string
          trainee_performance_score: number | null
          trainee_valet_id: string
          trainer_badge_slug: string
          trainer_notes: string | null
          trainer_valet_id: string
          training_focus: string[] | null
          training_objectives_met: boolean | null
          updated_at: string | null
        }
        Insert: {
          assignment_id: string
          compensation_earned?: number | null
          created_at?: string | null
          curriculum_completed?: string[] | null
          follow_up_required?: boolean | null
          id?: string
          trainee_performance_score?: number | null
          trainee_valet_id: string
          trainer_badge_slug: string
          trainer_notes?: string | null
          trainer_valet_id: string
          training_focus?: string[] | null
          training_objectives_met?: boolean | null
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string
          compensation_earned?: number | null
          created_at?: string | null
          curriculum_completed?: string[] | null
          follow_up_required?: boolean | null
          id?: string
          trainee_performance_score?: number | null
          trainee_valet_id?: string
          trainer_badge_slug?: string
          trainer_notes?: string | null
          trainer_valet_id?: string
          training_focus?: string[] | null
          training_objectives_met?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_assignments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "training_assignments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_assignments_trainee_valet_id_fkey"
            columns: ["trainee_valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_assignments_trainer_badge_slug_fkey"
            columns: ["trainer_badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "training_assignments_trainer_valet_id_fkey"
            columns: ["trainer_valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      training_compensation_config: {
        Row: {
          amount_usd: number
          badge_slug: string
          compensation_type: string
          created_at: string | null
          effective_date: string
          eligibility_criteria: Json | null
          expiration_date: string | null
          id: string
          is_active: boolean | null
          is_recurring: boolean | null
          updated_at: string | null
        }
        Insert: {
          amount_usd: number
          badge_slug: string
          compensation_type: string
          created_at?: string | null
          effective_date?: string
          eligibility_criteria?: Json | null
          expiration_date?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          updated_at?: string | null
        }
        Update: {
          amount_usd?: number
          badge_slug?: string
          compensation_type?: string
          created_at?: string | null
          effective_date?: string
          eligibility_criteria?: Json | null
          expiration_date?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_compensation_config_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["slug"]
          },
        ]
      }
      training_progression_requirements: {
        Row: {
          assessment_score_minimum: number | null
          badge_slug: string
          created_at: string | null
          field_hours_required: number | null
          id: string
          minimum_experience_months: number | null
          peer_reviews_required: number | null
          prerequisite_badge_slug: string | null
          training_sessions_required: number | null
          updated_at: string | null
        }
        Insert: {
          assessment_score_minimum?: number | null
          badge_slug: string
          created_at?: string | null
          field_hours_required?: number | null
          id?: string
          minimum_experience_months?: number | null
          peer_reviews_required?: number | null
          prerequisite_badge_slug?: string | null
          training_sessions_required?: number | null
          updated_at?: string | null
        }
        Update: {
          assessment_score_minimum?: number | null
          badge_slug?: string
          created_at?: string | null
          field_hours_required?: number | null
          id?: string
          minimum_experience_months?: number | null
          peer_reviews_required?: number | null
          prerequisite_badge_slug?: string | null
          training_sessions_required?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_progression_requirements_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "training_progression_requirements_prerequisite_badge_slug_fkey"
            columns: ["prerequisite_badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["slug"]
          },
        ]
      }
      transaction_anomalies: {
        Row: {
          actual_value: number | null
          confidence: number
          created_at: string | null
          detected_at: string | null
          deviation_score: number | null
          expected_value: number | null
          id: string
          message: string
          resolution: string | null
          reviewed: boolean | null
          reviewed_at: string | null
          reviewed_by: string | null
          transaction_id: string
          type: string
        }
        Insert: {
          actual_value?: number | null
          confidence: number
          created_at?: string | null
          detected_at?: string | null
          deviation_score?: number | null
          expected_value?: number | null
          id?: string
          message: string
          resolution?: string | null
          reviewed?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          transaction_id: string
          type: string
        }
        Update: {
          actual_value?: number | null
          confidence?: number
          created_at?: string | null
          detected_at?: string | null
          deviation_score?: number | null
          expected_value?: number | null
          id?: string
          message?: string
          resolution?: string | null
          reviewed?: boolean | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          transaction_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_anomalies_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          client_id: string | null
          created_at: string | null
          currency: string | null
          error_code: string | null
          error_message: string | null
          id: string
          invoice_id: string | null
          payment_id: string | null
          processed_at: string | null
          processor: string | null
          processor_response: Json | null
          processor_transaction_id: string | null
          status: string
          type: string
        }
        Insert: {
          amount: number
          client_id?: string | null
          created_at?: string | null
          currency?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          invoice_id?: string | null
          payment_id?: string | null
          processed_at?: string | null
          processor?: string | null
          processor_response?: Json | null
          processor_transaction_id?: string | null
          status: string
          type: string
        }
        Update: {
          amount?: number
          client_id?: string | null
          created_at?: string | null
          currency?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          invoice_id?: string | null
          payment_id?: string | null
          processed_at?: string | null
          processor?: string | null
          processor_response?: Json | null
          processor_transaction_id?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_type: string
          expires_at: string | null
          garage_access: string[] | null
          granted_at: string | null
          granted_by: string | null
          id: string
          metadata: Json | null
          status: string
          user_id: string | null
        }
        Insert: {
          badge_type: string
          expires_at?: string | null
          garage_access?: string[] | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          metadata?: Json | null
          status?: string
          user_id?: string | null
        }
        Update: {
          badge_type?: string
          expires_at?: string | null
          garage_access?: string[] | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          metadata?: Json | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          first_name: string | null
          id: string
          last_name: string | null
          phone: string | null
          role: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          role?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          role?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_push_tokens: {
        Row: {
          created_at: string | null
          device_id: string | null
          id: string
          is_active: boolean | null
          last_used_at: string | null
          platform: string | null
          token: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_id?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          platform?: string | null
          token: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          platform?: string | null
          token?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          active: boolean | null
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          bubble_id: string | null
          created_at: string | null
          email: string
          firebase_uid: string | null
          hire_date: string | null
          id: string
          is_active: boolean | null
          is_admin: boolean | null
          is_kot: boolean | null
          is_payroll_manager: boolean | null
          last_login_at: string | null
          name: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          updated_at: string | null
        }
        Insert: {
          active?: boolean | null
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          bubble_id?: string | null
          created_at?: string | null
          email: string
          firebase_uid?: string | null
          hire_date?: string | null
          id?: string
          is_active?: boolean | null
          is_admin?: boolean | null
          is_kot?: boolean | null
          is_payroll_manager?: boolean | null
          last_login_at?: string | null
          name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          bubble_id?: string | null
          created_at?: string | null
          email?: string
          firebase_uid?: string | null
          hire_date?: string | null
          id?: string
          is_active?: boolean | null
          is_admin?: boolean | null
          is_kot?: boolean | null
          is_payroll_manager?: boolean | null
          last_login_at?: string | null
          name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      valet_badges: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          assignment_id: string | null
          badge_id: string
          created_at: string | null
          earned_at: string | null
          earned_by: string | null
          id: string
          is_active: boolean | null
          notes: string | null
          progress_when_earned: Json | null
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          valet_id: string
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          badge_id: string
          created_at?: string | null
          earned_at?: string | null
          earned_by?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          progress_when_earned?: Json | null
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          valet_id: string
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          assignment_id?: string | null
          badge_id?: string
          created_at?: string | null
          earned_at?: string | null
          earned_by?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          progress_when_earned?: Json | null
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          valet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "valet_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_badges_earned_by_fkey"
            columns: ["earned_by"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_badges_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_badges_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_invoices: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          client_id: string | null
          created_at: string | null
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          line_items: Json | null
          payments: Json | null
          sent_at: string | null
          service_id: string | null
          status: string | null
          subtotal: number | null
          tax: number | null
          total_amount: number | null
          total_paid: number | null
          updated_at: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          client_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: Json | null
          payments?: Json | null
          sent_at?: string | null
          service_id?: string | null
          status?: string | null
          subtotal?: number | null
          tax?: number | null
          total_amount?: number | null
          total_paid?: number | null
          updated_at?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          client_id?: string | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          line_items?: Json | null
          payments?: Json | null
          sent_at?: string | null
          service_id?: string | null
          status?: string | null
          subtotal?: number | null
          tax?: number | null
          total_amount?: number | null
          total_paid?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valet_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_locations: {
        Row: {
          accuracy: number | null
          created_at: string | null
          heading: number | null
          id: string
          latitude: number
          location_name: string | null
          longitude: number
          speed: number | null
          status: string | null
          updated_at: string | null
          valet_id: string
        }
        Insert: {
          accuracy?: number | null
          created_at?: string | null
          heading?: number | null
          id?: string
          latitude: number
          location_name?: string | null
          longitude: number
          speed?: number | null
          status?: string | null
          updated_at?: string | null
          valet_id: string
        }
        Update: {
          accuracy?: number | null
          created_at?: string | null
          heading?: number | null
          id?: string
          latitude?: number
          location_name?: string | null
          longitude?: number
          speed?: number | null
          status?: string | null
          updated_at?: string | null
          valet_id?: string
        }
        Relationships: []
      }
      valet_ticket_history: {
        Row: {
          action: string
          agent_confidence: number | null
          agent_id: string | null
          ai_agent: string | null
          ai_assisted: boolean | null
          created_at: string | null
          id: string
          notes: string | null
          performed_by: string | null
          system_generated: boolean | null
          ticket_id: string
          timestamp: string
          visible_to_customer: boolean | null
          xp_awarded: number | null
        }
        Insert: {
          action: string
          agent_confidence?: number | null
          agent_id?: string | null
          ai_agent?: string | null
          ai_assisted?: boolean | null
          created_at?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          system_generated?: boolean | null
          ticket_id: string
          timestamp?: string
          visible_to_customer?: boolean | null
          xp_awarded?: number | null
        }
        Update: {
          action?: string
          agent_confidence?: number | null
          agent_id?: string | null
          ai_agent?: string | null
          ai_assisted?: boolean | null
          created_at?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          system_generated?: boolean | null
          ticket_id?: string
          timestamp?: string
          visible_to_customer?: boolean | null
          xp_awarded?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "valet_ticket_history_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_ticket_history_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "valet_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_ticket_payments: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          amount: number
          created_at: string | null
          id: string
          payment_type: string | null
          processor: string | null
          status: string | null
          ticket_id: string
          timestamp: string | null
          transaction_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount: number
          created_at?: string | null
          id?: string
          payment_type?: string | null
          processor?: string | null
          status?: string | null
          ticket_id: string
          timestamp?: string | null
          transaction_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount?: number
          created_at?: string | null
          id?: string
          payment_type?: string | null
          processor?: string | null
          status?: string | null
          ticket_id?: string
          timestamp?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valet_ticket_payments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "valet_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_ticket_photos: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          ai_damage_detected: boolean | null
          ai_processed: boolean | null
          created_at: string | null
          damage_details: string | null
          id: string
          local_path: string | null
          notes: string | null
          photo_type: string
          taken_by: string | null
          thumbnail: string | null
          ticket_id: string
          timestamp: string | null
          upload_status: string | null
          url: string
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          ai_damage_detected?: boolean | null
          ai_processed?: boolean | null
          created_at?: string | null
          damage_details?: string | null
          id?: string
          local_path?: string | null
          notes?: string | null
          photo_type: string
          taken_by?: string | null
          thumbnail?: string | null
          ticket_id: string
          timestamp?: string | null
          upload_status?: string | null
          url: string
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          ai_damage_detected?: boolean | null
          ai_processed?: boolean | null
          created_at?: string | null
          damage_details?: string | null
          id?: string
          local_path?: string | null
          notes?: string | null
          photo_type?: string
          taken_by?: string | null
          thumbnail?: string | null
          ticket_id?: string
          timestamp?: string | null
          upload_status?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "valet_ticket_photos_taken_by_fkey"
            columns: ["taken_by"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_ticket_photos_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "valet_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_tickets: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          agent_priority: number | null
          agent_webhook: string | null
          base_amount: number | null
          bubble_id: string | null
          cancelled_at: string | null
          checkout_date: string | null
          claim_id: string | null
          claim_notes: string | null
          claim_status: string | null
          claim_type: string | null
          client_id: string
          color: string | null
          color_hex: string | null
          completed_at: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          customer_preferences: string | null
          delivered_at: string | null
          delivered_by: string | null
          device_id: string | null
          gps_coordinates: unknown | null
          greeted_at: string | null
          greeter_id: string | null
          group_id: string | null
          has_claim: boolean | null
          has_special_instructions: boolean | null
          has_valuables: boolean | null
          id: string
          is_created_offline: boolean | null
          is_delayed: boolean | null
          is_high_priority: boolean | null
          is_oversize: boolean | null
          is_test_ticket: boolean | null
          is_vip: boolean | null
          key_identifier: string | null
          key_notes: string | null
          key_type: string | null
          last_synced_at: string | null
          license_plate: string | null
          local_id: string | null
          location_id: string | null
          make: string | null
          map_reference: string | null
          model: string | null
          parked_at: string | null
          parker_ids: string[] | null
          parking_duration: number | null
          parking_level: string | null
          parking_section: string | null
          parking_spot: string | null
          payment_method: string | null
          payment_status: string | null
          previous_visits: number | null
          rate_amount: number | null
          rate_id: string | null
          rate_type: string | null
          ready_at: string | null
          receipt_sent: boolean | null
          receipt_url: string | null
          request_to_ready_duration: number | null
          requested_at: string | null
          requires_manager: boolean | null
          retrieval_duration: number | null
          return_started_at: string | null
          returned_at: string | null
          returner_id: string | null
          room_number: string | null
          service_id: string | null
          special_instructions: string | null
          square_payment_id: string | null
          state: string | null
          status: string | null
          sync_errors: string | null
          sync_status: string | null
          tax_amount: number | null
          ticket_number: string
          tip_amount: number | null
          tip_type: string | null
          total_amount: number | null
          total_service_duration: number | null
          updated_at: string | null
          vehicle_notes: string | null
          vehicle_type: string | null
          year: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          base_amount?: number | null
          bubble_id?: string | null
          cancelled_at?: string | null
          checkout_date?: string | null
          claim_id?: string | null
          claim_notes?: string | null
          claim_status?: string | null
          claim_type?: string | null
          client_id: string
          color?: string | null
          color_hex?: string | null
          completed_at?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_preferences?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          device_id?: string | null
          gps_coordinates?: unknown | null
          greeted_at?: string | null
          greeter_id?: string | null
          group_id?: string | null
          has_claim?: boolean | null
          has_special_instructions?: boolean | null
          has_valuables?: boolean | null
          id?: string
          is_created_offline?: boolean | null
          is_delayed?: boolean | null
          is_high_priority?: boolean | null
          is_oversize?: boolean | null
          is_test_ticket?: boolean | null
          is_vip?: boolean | null
          key_identifier?: string | null
          key_notes?: string | null
          key_type?: string | null
          last_synced_at?: string | null
          license_plate?: string | null
          local_id?: string | null
          location_id?: string | null
          make?: string | null
          map_reference?: string | null
          model?: string | null
          parked_at?: string | null
          parker_ids?: string[] | null
          parking_duration?: number | null
          parking_level?: string | null
          parking_section?: string | null
          parking_spot?: string | null
          payment_method?: string | null
          payment_status?: string | null
          previous_visits?: number | null
          rate_amount?: number | null
          rate_id?: string | null
          rate_type?: string | null
          ready_at?: string | null
          receipt_sent?: boolean | null
          receipt_url?: string | null
          request_to_ready_duration?: number | null
          requested_at?: string | null
          requires_manager?: boolean | null
          retrieval_duration?: number | null
          return_started_at?: string | null
          returned_at?: string | null
          returner_id?: string | null
          room_number?: string | null
          service_id?: string | null
          special_instructions?: string | null
          square_payment_id?: string | null
          state?: string | null
          status?: string | null
          sync_errors?: string | null
          sync_status?: string | null
          tax_amount?: number | null
          ticket_number: string
          tip_amount?: number | null
          tip_type?: string | null
          total_amount?: number | null
          total_service_duration?: number | null
          updated_at?: string | null
          vehicle_notes?: string | null
          vehicle_type?: string | null
          year?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          agent_priority?: number | null
          agent_webhook?: string | null
          base_amount?: number | null
          bubble_id?: string | null
          cancelled_at?: string | null
          checkout_date?: string | null
          claim_id?: string | null
          claim_notes?: string | null
          claim_status?: string | null
          claim_type?: string | null
          client_id?: string
          color?: string | null
          color_hex?: string | null
          completed_at?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_preferences?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          device_id?: string | null
          gps_coordinates?: unknown | null
          greeted_at?: string | null
          greeter_id?: string | null
          group_id?: string | null
          has_claim?: boolean | null
          has_special_instructions?: boolean | null
          has_valuables?: boolean | null
          id?: string
          is_created_offline?: boolean | null
          is_delayed?: boolean | null
          is_high_priority?: boolean | null
          is_oversize?: boolean | null
          is_test_ticket?: boolean | null
          is_vip?: boolean | null
          key_identifier?: string | null
          key_notes?: string | null
          key_type?: string | null
          last_synced_at?: string | null
          license_plate?: string | null
          local_id?: string | null
          location_id?: string | null
          make?: string | null
          map_reference?: string | null
          model?: string | null
          parked_at?: string | null
          parker_ids?: string[] | null
          parking_duration?: number | null
          parking_level?: string | null
          parking_section?: string | null
          parking_spot?: string | null
          payment_method?: string | null
          payment_status?: string | null
          previous_visits?: number | null
          rate_amount?: number | null
          rate_id?: string | null
          rate_type?: string | null
          ready_at?: string | null
          receipt_sent?: boolean | null
          receipt_url?: string | null
          request_to_ready_duration?: number | null
          requested_at?: string | null
          requires_manager?: boolean | null
          retrieval_duration?: number | null
          return_started_at?: string | null
          returned_at?: string | null
          returner_id?: string | null
          room_number?: string | null
          service_id?: string | null
          special_instructions?: string | null
          square_payment_id?: string | null
          state?: string | null
          status?: string | null
          sync_errors?: string | null
          sync_status?: string | null
          tax_amount?: number | null
          ticket_number?: string
          tip_amount?: number | null
          tip_type?: string | null
          total_amount?: number | null
          total_service_duration?: number | null
          updated_at?: string | null
          vehicle_notes?: string | null
          vehicle_type?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valet_tickets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_delivered_by_fkey"
            columns: ["delivered_by"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_greeter_id_fkey"
            columns: ["greeter_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_rate_id_fkey"
            columns: ["rate_id"]
            isOneToOne: false
            referencedRelation: "product_rates_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_rate_id_fkey"
            columns: ["rate_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_tickets_returner_id_fkey"
            columns: ["returner_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      valet_xp_transactions: {
        Row: {
          assignment_id: string | null
          created_at: string | null
          description: string | null
          details: Json | null
          earned_at: string | null
          finance_id: string | null
          id: string
          valet_id: string
          vehicles_parked: number | null
          xp_earned: number
        }
        Insert: {
          assignment_id?: string | null
          created_at?: string | null
          description?: string | null
          details?: Json | null
          earned_at?: string | null
          finance_id?: string | null
          id?: string
          valet_id: string
          vehicles_parked?: number | null
          xp_earned: number
        }
        Update: {
          assignment_id?: string | null
          created_at?: string | null
          description?: string | null
          details?: Json | null
          earned_at?: string | null
          finance_id?: string | null
          id?: string
          valet_id?: string
          vehicles_parked?: number | null
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "valet_xp_transactions_finance_id_fkey"
            columns: ["finance_id"]
            isOneToOne: false
            referencedRelation: "finance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valet_xp_transactions_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      valets: {
        Row: {
          achievements: Json | null
          assignments_completed: number | null
          attributes: Json | null
          auto_approve_trades: boolean | null
          availability_status: string | null
          avatar_url: string | null
          badges: Json | null
          bank_account_id: string | null
          bio: string | null
          bubble_id: string | null
          certifications: Json | null
          created_at: string | null
          display_name: string | null
          early_cashout_enabled: boolean | null
          email: string | null
          first_name: string
          id: string
          is_active: boolean | null
          last_activity_date: string | null
          last_assignment_date: string | null
          last_name: string
          level: number | null
          phone: string | null
          power_score: number | null
          preferences: Json | null
          slug: string | null
          stats: Json | null
          total_xp: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          achievements?: Json | null
          assignments_completed?: number | null
          attributes?: Json | null
          auto_approve_trades?: boolean | null
          availability_status?: string | null
          avatar_url?: string | null
          badges?: Json | null
          bank_account_id?: string | null
          bio?: string | null
          bubble_id?: string | null
          certifications?: Json | null
          created_at?: string | null
          display_name?: string | null
          early_cashout_enabled?: boolean | null
          email?: string | null
          first_name: string
          id?: string
          is_active?: boolean | null
          last_activity_date?: string | null
          last_assignment_date?: string | null
          last_name: string
          level?: number | null
          phone?: string | null
          power_score?: number | null
          preferences?: Json | null
          slug?: string | null
          stats?: Json | null
          total_xp?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          achievements?: Json | null
          assignments_completed?: number | null
          attributes?: Json | null
          auto_approve_trades?: boolean | null
          availability_status?: string | null
          avatar_url?: string | null
          badges?: Json | null
          bank_account_id?: string | null
          bio?: string | null
          bubble_id?: string | null
          certifications?: Json | null
          created_at?: string | null
          display_name?: string | null
          early_cashout_enabled?: boolean | null
          email?: string | null
          first_name?: string
          id?: string
          is_active?: boolean | null
          last_activity_date?: string | null
          last_assignment_date?: string | null
          last_name?: string
          level?: number | null
          phone?: string | null
          power_score?: number | null
          preferences?: Json | null
          slug?: string | null
          stats?: Json | null
          total_xp?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      voice: {
        Row: {
          action_taken: string | null
          agent_metadata: Json | null
          audio_duration_seconds: number | null
          audio_url: string | null
          clean_id: string | null
          command_text: string | null
          confidence_score: number | null
          created_at: string | null
          created_by: string | null
          created_by_type: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          priority: number | null
          recognized_intent: string | null
          response_text: string | null
          status: string | null
          success: boolean | null
          updated_at: string | null
          valet_id: string | null
        }
        Insert: {
          action_taken?: string | null
          agent_metadata?: Json | null
          audio_duration_seconds?: number | null
          audio_url?: string | null
          clean_id?: string | null
          command_text?: string | null
          confidence_score?: number | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          priority?: number | null
          recognized_intent?: string | null
          response_text?: string | null
          status?: string | null
          success?: boolean | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Update: {
          action_taken?: string | null
          agent_metadata?: Json | null
          audio_duration_seconds?: number | null
          audio_url?: string | null
          clean_id?: string | null
          command_text?: string | null
          confidence_score?: number | null
          created_at?: string | null
          created_by?: string | null
          created_by_type?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          priority?: number | null
          recognized_intent?: string | null
          response_text?: string | null
          status?: string | null
          success?: boolean | null
          updated_at?: string | null
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          agent_confidence: number | null
          agent_id: string | null
          agent_metadata: Json | null
          amount: number
          balance_after: number | null
          created_at: string | null
          currency: string | null
          description: string | null
          id: string
          reference_id: string | null
          reference_type: string | null
          status: string | null
          transaction_type: string
          valet_id: string | null
        }
        Insert: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount: number
          balance_after?: number | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          status?: string | null
          transaction_type: string
          valet_id?: string | null
        }
        Update: {
          agent_confidence?: number | null
          agent_id?: string | null
          agent_metadata?: Json | null
          amount?: number
          balance_after?: number | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          status?: string | null
          transaction_type?: string
          valet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_valet_id_fkey"
            columns: ["valet_id"]
            isOneToOne: false
            referencedRelation: "valets"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_performance: {
        Row: {
          avg_valet_hourly: number | null
          client_id: string
          client_revenue: number
          created_at: string | null
          data_quality_score: number | null
          gross_profit: number | null
          hourly_rate: number | null
          id: string
          migrated_from: string[] | null
          payout_amount: number | null
          payout_date: string | null
          payout_status: string | null
          profit_margin: number | null
          source_system: string | null
          total_assignments: number
          total_hours: number
          updated_at: string | null
          valet_labor_cost: number
          vehicles_serviced: number | null
          week_end_date: string
          week_number: number
          week_start_date: string
          year: number
        }
        Insert: {
          avg_valet_hourly?: number | null
          client_id: string
          client_revenue?: number
          created_at?: string | null
          data_quality_score?: number | null
          gross_profit?: number | null
          hourly_rate?: number | null
          id?: string
          migrated_from?: string[] | null
          payout_amount?: number | null
          payout_date?: string | null
          payout_status?: string | null
          profit_margin?: number | null
          source_system?: string | null
          total_assignments?: number
          total_hours?: number
          updated_at?: string | null
          valet_labor_cost?: number
          vehicles_serviced?: number | null
          week_end_date: string
          week_number: number
          week_start_date: string
          year: number
        }
        Update: {
          avg_valet_hourly?: number | null
          client_id?: string
          client_revenue?: number
          created_at?: string | null
          data_quality_score?: number | null
          gross_profit?: number | null
          hourly_rate?: number | null
          id?: string
          migrated_from?: string[] | null
          payout_amount?: number | null
          payout_date?: string | null
          payout_status?: string | null
          profit_margin?: number | null
          source_system?: string | null
          total_assignments?: number
          total_hours?: number
          updated_at?: string | null
          valet_labor_cost?: number
          vehicles_serviced?: number | null
          week_end_date?: string
          week_number?: number
          week_start_date?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_performance_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      wrappers_fdw_stats: {
        Row: {
          bytes_in: number | null
          bytes_out: number | null
          create_times: number | null
          created_at: string
          fdw_name: string
          metadata: Json | null
          rows_in: number | null
          rows_out: number | null
          updated_at: string
        }
        Insert: {
          bytes_in?: number | null
          bytes_out?: number | null
          create_times?: number | null
          created_at?: string
          fdw_name: string
          metadata?: Json | null
          rows_in?: number | null
          rows_out?: number | null
          updated_at?: string
        }
        Update: {
          bytes_in?: number | null
          bytes_out?: number | null
          create_times?: number | null
          created_at?: string
          fdw_name?: string
          metadata?: Json | null
          rows_in?: number | null
          rows_out?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      xp_configurations: {
        Row: {
          action_type: string
          base_points: number
          created_at: string | null
          id: string
          is_active: boolean | null
          max_points_per_day: number | null
          multiplier_rules: Json | null
        }
        Insert: {
          action_type: string
          base_points: number
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_points_per_day?: number | null
          multiplier_rules?: Json | null
        }
        Update: {
          action_type?: string
          base_points?: number
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_points_per_day?: number | null
          multiplier_rules?: Json | null
        }
        Relationships: []
      }
      xp_transactions: {
        Row: {
          amount: number
          category: string | null
          created_at: string | null
          id: string
          reason: string | null
          timestamp: string | null
          user_id: string | null
        }
        Insert: {
          amount: number
          category?: string | null
          created_at?: string | null
          id?: string
          reason?: string | null
          timestamp?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string | null
          id?: string
          reason?: string | null
          timestamp?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      active_roster_view: {
        Row: {
          client_id: string | null
          created_at: string | null
          end_date: string | null
          hierarchy_rank: number | null
          hourly_rate: number | null
          id: string | null
          position_code: string | null
          position_color: string | null
          position_icon: string | null
          position_id: string | null
          position_name: string | null
          position_permissions: string[] | null
          start_date: string | null
          status: string | null
          updated_at: string | null
          valet_id: string | null
          xp_bonus: number | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "roster_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_activity_timeline: {
        Row: {
          action: string | null
          assignment_id: string | null
          changed_at: string | null
          changed_by_email: string | null
          client_name: string | null
          from_status: string | null
          id: string | null
          metadata: Json | null
          notes: string | null
          shift_date: string | null
          to_status: string | null
          valet_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_status_logs_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignment_conversations"
            referencedColumns: ["assignment_id"]
          },
          {
            foreignKeyName: "assignment_status_logs_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_conversations: {
        Row: {
          assignment_id: string | null
          assignment_status: string | null
          client_name: string | null
          last_message: string | null
          last_message_at: string | null
          last_message_author: string | null
          last_message_author_type: string | null
          last_message_urgent: boolean | null
          message_count: number | null
          priority: string | null
          shift_date: string | null
          thread_id: string | null
          thread_status: string | null
          thread_title: string | null
          topic: string | null
          unread_count: number | null
          valet_name: string | null
        }
        Relationships: []
      }
      bubble_import_status: {
        Row: {
          columns: number | null
          dataset_name: string | null
          first_import: string | null
          last_import: string | null
          record_count: number | null
          size: string | null
          status: string | null
          table_name: unknown | null
        }
        Relationships: []
      }
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown | null
          f_table_catalog: unknown | null
          f_table_name: unknown | null
          f_table_schema: unknown | null
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown | null
          f_table_catalog: string | null
          f_table_name: unknown | null
          f_table_schema: unknown | null
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown | null
          f_table_catalog?: string | null
          f_table_name?: unknown | null
          f_table_schema?: unknown | null
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown | null
          f_table_catalog?: string | null
          f_table_name?: unknown | null
          f_table_schema?: unknown | null
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
      product_rates_view: {
        Row: {
          base_pay_rate: number | null
          charge_rate: number | null
          charge_type: string | null
          client_id: string | null
          client_name: string | null
          client_rate: number | null
          id: string | null
          is_active: boolean | null
          name: string | null
          pay_type: string | null
          position_type: string | null
          valet_rate: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_with_positions: {
        Row: {
          client_id: string | null
          created_at: string | null
          max_hierarchy_rank: number | null
          positions: Json[] | null
          primary_position: Json | null
          roster_assignment_id: string | null
          roster_end_date: string | null
          roster_start_date: string | null
          status: string | null
          valet_id: string | null
        }
        Relationships: []
      }
      upcoming_shift_assignments: {
        Row: {
          auto_publish: boolean | null
          client_name: string | null
          end_time: string | null
          max_valets: number | null
          min_valets: number | null
          product_name: string | null
          recurring_days: string[] | null
          start_time: string | null
          template_id: string | null
          template_name: string | null
        }
        Relationships: []
      }
      valet_capabilities_view: {
        Row: {
          capability_icon: string | null
          capability_name: string | null
          capability_permissions: string[] | null
          capability_type: string | null
          client_id: string | null
          expires_date: string | null
          granted_date: string | null
          valet_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _postgis_scripts_pgsql_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_bestsrid: {
        Args: { "": unknown }
        Returns: number
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_covers: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_pointoutside: {
        Args: { "": unknown }
        Returns: unknown
      }
      _st_sortablehash: {
        Args: { geom: unknown }
        Returns: number
      }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      add_position_to_roster: {
        Args: {
          p_custom_hourly_rate?: number
          p_is_primary?: boolean
          p_position_code: string
          p_roster_assignment_id: string
        }
        Returns: string
      }
      addauth: {
        Args: { "": string }
        Returns: boolean
      }
      addgeometrycolumn: {
        Args:
          | {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
          | {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
          | {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
        Returns: string
      }
      airtable_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      airtable_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      airtable_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      archive_task: {
        Args: { archived_by_param?: string; task_id_param: string }
        Returns: boolean
      }
      auth0_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      auth0_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      auth0_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      big_query_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      big_query_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      big_query_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      binary_quantize: {
        Args: { "": string } | { "": unknown }
        Returns: unknown
      }
      box: {
        Args: { "": unknown } | { "": unknown }
        Returns: unknown
      }
      box2d: {
        Args: { "": unknown } | { "": unknown }
        Returns: unknown
      }
      box2d_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      box2d_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      box2df_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      box2df_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      box3d: {
        Args: { "": unknown } | { "": unknown }
        Returns: unknown
      }
      box3d_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      box3d_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      box3dtobox: {
        Args: { "": unknown }
        Returns: unknown
      }
      bytea: {
        Args: { "": unknown } | { "": unknown }
        Returns: string
      }
      calculate_dynamic_power_score: {
        Args: {
          performance_score?: number
          punctuality_score?: number
          reliability_score?: number
          satisfaction_score?: number
          valet_id: string
        }
        Returns: number
      }
      click_house_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      click_house_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      click_house_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      cognito_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      cognito_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      cognito_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      disablelongtransactions: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      dropgeometrycolumn: {
        Args:
          | {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
          | { column_name: string; schema_name: string; table_name: string }
          | { column_name: string; table_name: string }
        Returns: string
      }
      dropgeometrytable: {
        Args:
          | { catalog_name: string; schema_name: string; table_name: string }
          | { schema_name: string; table_name: string }
          | { table_name: string }
        Returns: string
      }
      duckdb_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      duckdb_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      duckdb_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      enablelongtransactions: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      equals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      exec_sql: {
        Args: { sql: string }
        Returns: undefined
      }
      firebase_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      firebase_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      firebase_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      geography: {
        Args: { "": string } | { "": unknown }
        Returns: unknown
      }
      geography_analyze: {
        Args: { "": unknown }
        Returns: boolean
      }
      geography_gist_compress: {
        Args: { "": unknown }
        Returns: unknown
      }
      geography_gist_decompress: {
        Args: { "": unknown }
        Returns: unknown
      }
      geography_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      geography_send: {
        Args: { "": unknown }
        Returns: string
      }
      geography_spgist_compress_nd: {
        Args: { "": unknown }
        Returns: unknown
      }
      geography_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      geography_typmod_out: {
        Args: { "": number }
        Returns: unknown
      }
      geometry: {
        Args:
          | { "": string }
          | { "": string }
          | { "": unknown }
          | { "": unknown }
          | { "": unknown }
          | { "": unknown }
          | { "": unknown }
          | { "": unknown }
        Returns: unknown
      }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_analyze: {
        Args: { "": unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gist_compress_2d: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_gist_compress_nd: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_gist_decompress_2d: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_gist_decompress_nd: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_gist_sortsupport_2d: {
        Args: { "": unknown }
        Returns: undefined
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_hash: {
        Args: { "": unknown }
        Returns: number
      }
      geometry_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_recv: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_send: {
        Args: { "": unknown }
        Returns: string
      }
      geometry_sortsupport: {
        Args: { "": unknown }
        Returns: undefined
      }
      geometry_spgist_compress_2d: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_spgist_compress_3d: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_spgist_compress_nd: {
        Args: { "": unknown }
        Returns: unknown
      }
      geometry_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      geometry_typmod_out: {
        Args: { "": number }
        Returns: unknown
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometrytype: {
        Args: { "": unknown } | { "": unknown }
        Returns: string
      }
      geomfromewkb: {
        Args: { "": string }
        Returns: unknown
      }
      geomfromewkt: {
        Args: { "": string }
        Returns: unknown
      }
      get_client_shift_blocks: {
        Args: { p_client_id: string; p_date?: string }
        Returns: {
          end_time: string
          id: string
          min_valets: number
          name: string
          product_id: string
          service_category: string
          start_time: string
        }[]
      }
      get_clients_with_primary_contacts: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          id: string
          name: string
          primary_contact: Json
          type: string
        }[]
      }
      get_config_value: {
        Args: { config_key: string }
        Returns: Json
      }
      get_proj4_from_srid: {
        Args: { "": number }
        Returns: string
      }
      get_user_role: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_valets_by_ids: {
        Args: { valet_ids: string[] }
        Returns: {
          achievements: Json
          assignments_completed: number
          attributes: Json
          auto_approve_trades: boolean
          availability_status: string
          avatar_url: string
          badges: Json
          bank_account_id: string
          bio: string
          bubble_id: string
          certifications: Json
          created_at: string
          display_name: string
          early_cashout_enabled: boolean
          email: string
          first_name: string
          id: string
          is_active: boolean
          last_activity_date: string
          last_assignment_date: string
          last_name: string
          level: number
          phone: string
          power_score: number
          preferences: Json
          slug: string
          stats: Json
          total_xp: number
          updated_at: string
          user_id: string
        }[]
      }
      get_xp_for_action: {
        Args: { action_type_param: string }
        Returns: number
      }
      gettransactionid: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      gidx_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      gidx_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      halfvec_avg: {
        Args: { "": number[] }
        Returns: unknown
      }
      halfvec_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      halfvec_send: {
        Args: { "": unknown }
        Returns: string
      }
      halfvec_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      has_badge: {
        Args: { badge_type_param: string }
        Returns: boolean
      }
      has_garage_access: {
        Args: { garage_id_param: string }
        Returns: boolean
      }
      hello_world_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      hello_world_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      hello_world_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      hnsw_bit_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnsw_halfvec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnsw_sparsevec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnswhandler: {
        Args: { "": unknown }
        Returns: unknown
      }
      iceberg_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      iceberg_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      iceberg_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      ivfflat_bit_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      ivfflat_halfvec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      ivfflathandler: {
        Args: { "": unknown }
        Returns: unknown
      }
      json: {
        Args: { "": unknown }
        Returns: Json
      }
      jsonb: {
        Args: { "": unknown }
        Returns: Json
      }
      l2_norm: {
        Args: { "": unknown } | { "": unknown }
        Returns: number
      }
      l2_normalize: {
        Args: { "": string } | { "": unknown } | { "": unknown }
        Returns: unknown
      }
      logflare_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      logflare_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      logflare_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      longtransactionsenabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      match_archon_code_examples: {
        Args: {
          filter?: Json
          match_count?: number
          query_embedding: string
          source_filter?: string
        }
        Returns: {
          chunk_number: number
          content: string
          id: number
          metadata: Json
          similarity: number
          source_id: string
          summary: string
          url: string
        }[]
      }
      match_archon_crawled_pages: {
        Args: {
          filter?: Json
          match_count?: number
          query_embedding: string
          source_filter?: string
        }
        Returns: {
          chunk_number: number
          content: string
          id: number
          metadata: Json
          similarity: number
          source_id: string
          url: string
        }[]
      }
      mssql_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      mssql_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      mssql_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      path: {
        Args: { "": unknown }
        Returns: unknown
      }
      pgis_asflatgeobuf_finalfn: {
        Args: { "": unknown }
        Returns: string
      }
      pgis_asgeobuf_finalfn: {
        Args: { "": unknown }
        Returns: string
      }
      pgis_asmvt_finalfn: {
        Args: { "": unknown }
        Returns: string
      }
      pgis_asmvt_serialfn: {
        Args: { "": unknown }
        Returns: string
      }
      pgis_geometry_clusterintersecting_finalfn: {
        Args: { "": unknown }
        Returns: unknown[]
      }
      pgis_geometry_clusterwithin_finalfn: {
        Args: { "": unknown }
        Returns: unknown[]
      }
      pgis_geometry_collect_finalfn: {
        Args: { "": unknown }
        Returns: unknown
      }
      pgis_geometry_makeline_finalfn: {
        Args: { "": unknown }
        Returns: unknown
      }
      pgis_geometry_polygonize_finalfn: {
        Args: { "": unknown }
        Returns: unknown
      }
      pgis_geometry_union_parallel_finalfn: {
        Args: { "": unknown }
        Returns: unknown
      }
      pgis_geometry_union_parallel_serialfn: {
        Args: { "": unknown }
        Returns: string
      }
      point: {
        Args: { "": unknown }
        Returns: unknown
      }
      polygon: {
        Args: { "": unknown }
        Returns: unknown
      }
      populate_geometry_columns: {
        Args:
          | { tbl_oid: unknown; use_typmod?: boolean }
          | { use_typmod?: boolean }
        Returns: number
      }
      postgis_addbbox: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_dropbbox: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_extensions_upgrade: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_full_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_geos_noop: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_geos_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_getbbox: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_hasbbox: {
        Args: { "": unknown }
        Returns: boolean
      }
      postgis_index_supportfn: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_lib_build_date: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_lib_revision: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_lib_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_libjson_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_liblwgeom_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_libprotobuf_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_libxml_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_noop: {
        Args: { "": unknown }
        Returns: unknown
      }
      postgis_proj_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_scripts_build_date: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_scripts_installed: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_scripts_released: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_svn_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_typmod_dims: {
        Args: { "": number }
        Returns: number
      }
      postgis_typmod_srid: {
        Args: { "": number }
        Returns: number
      }
      postgis_typmod_type: {
        Args: { "": number }
        Returns: string
      }
      postgis_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      postgis_wagyu_version: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      redis_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      redis_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      redis_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      s3_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      s3_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      s3_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      sparsevec_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      sparsevec_send: {
        Args: { "": unknown }
        Returns: string
      }
      sparsevec_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      spheroid_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      spheroid_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlength: {
        Args: { "": unknown }
        Returns: number
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dperimeter: {
        Args: { "": unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle: {
        Args:
          | { line1: unknown; line2: unknown }
          | { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
        Returns: number
      }
      st_area: {
        Args:
          | { "": string }
          | { "": unknown }
          | { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_area2d: {
        Args: { "": unknown }
        Returns: number
      }
      st_asbinary: {
        Args: { "": unknown } | { "": unknown }
        Returns: string
      }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkb: {
        Args: { "": unknown }
        Returns: string
      }
      st_asewkt: {
        Args: { "": string } | { "": unknown } | { "": unknown }
        Returns: string
      }
      st_asgeojson: {
        Args:
          | { "": string }
          | { geog: unknown; maxdecimaldigits?: number; options?: number }
          | { geom: unknown; maxdecimaldigits?: number; options?: number }
          | {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
        Returns: string
      }
      st_asgml: {
        Args:
          | { "": string }
          | {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
          | {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
          | {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
          | { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_ashexewkb: {
        Args: { "": unknown }
        Returns: string
      }
      st_askml: {
        Args:
          | { "": string }
          | { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
          | { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
        Returns: string
      }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: {
        Args: { format?: string; geom: unknown }
        Returns: string
      }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg: {
        Args:
          | { "": string }
          | { geog: unknown; maxdecimaldigits?: number; rel?: number }
          | { geom: unknown; maxdecimaldigits?: number; rel?: number }
        Returns: string
      }
      st_astext: {
        Args: { "": string } | { "": unknown } | { "": unknown }
        Returns: string
      }
      st_astwkb: {
        Args:
          | {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
          | {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
        Returns: string
      }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_boundary: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer: {
        Args:
          | { geom: unknown; options?: string; radius: number }
          | { geom: unknown; quadsegs: number; radius: number }
        Returns: unknown
      }
      st_buildarea: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_centroid: {
        Args: { "": string } | { "": unknown }
        Returns: unknown
      }
      st_cleangeometry: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_clusterintersecting: {
        Args: { "": unknown[] }
        Returns: unknown[]
      }
      st_collect: {
        Args: { "": unknown[] } | { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collectionextract: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_collectionhomogenize: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_convexhull: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_coorddim: {
        Args: { geometry: unknown }
        Returns: number
      }
      st_coveredby: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_covers: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_dimension: {
        Args: { "": unknown }
        Returns: number
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance: {
        Args:
          | { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
          | { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_distancesphere: {
        Args:
          | { geom1: unknown; geom2: unknown }
          | { geom1: unknown; geom2: unknown; radius: number }
        Returns: number
      }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dump: {
        Args: { "": unknown }
        Returns: Database["public"]["CompositeTypes"]["geometry_dump"][]
      }
      st_dumppoints: {
        Args: { "": unknown }
        Returns: Database["public"]["CompositeTypes"]["geometry_dump"][]
      }
      st_dumprings: {
        Args: { "": unknown }
        Returns: Database["public"]["CompositeTypes"]["geometry_dump"][]
      }
      st_dumpsegments: {
        Args: { "": unknown }
        Returns: Database["public"]["CompositeTypes"]["geometry_dump"][]
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_endpoint: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_envelope: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_equals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_expand: {
        Args:
          | { box: unknown; dx: number; dy: number }
          | { box: unknown; dx: number; dy: number; dz?: number }
          | { dm?: number; dx: number; dy: number; dz?: number; geom: unknown }
        Returns: unknown
      }
      st_exteriorring: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_flipcoordinates: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_force2d: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_force3d: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_forcecollection: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_forcecurve: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_forcepolygonccw: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_forcepolygoncw: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_forcerhr: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_forcesfs: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_generatepoints: {
        Args:
          | { area: unknown; npoints: number }
          | { area: unknown; npoints: number; seed: number }
        Returns: unknown
      }
      st_geogfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_geogfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_geographyfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_geohash: {
        Args:
          | { geog: unknown; maxchars?: number }
          | { geom: unknown; maxchars?: number }
        Returns: string
      }
      st_geomcollfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomcollfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_geometrytype: {
        Args: { "": unknown }
        Returns: string
      }
      st_geomfromewkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfromewkt: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfromgeojson: {
        Args: { "": Json } | { "": Json } | { "": string }
        Returns: unknown
      }
      st_geomfromgml: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfromkml: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfrommarc21: {
        Args: { marc21xml: string }
        Returns: unknown
      }
      st_geomfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfromtwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_geomfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_gmltosql: {
        Args: { "": string }
        Returns: unknown
      }
      st_hasarc: {
        Args: { geometry: unknown }
        Returns: boolean
      }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects: {
        Args:
          | { geog1: unknown; geog2: unknown }
          | { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_isclosed: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_iscollection: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_isempty: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_ispolygonccw: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_ispolygoncw: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_isring: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_issimple: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_isvalid: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
      }
      st_isvalidreason: {
        Args: { "": unknown }
        Returns: string
      }
      st_isvalidtrajectory: {
        Args: { "": unknown }
        Returns: boolean
      }
      st_length: {
        Args:
          | { "": string }
          | { "": unknown }
          | { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_length2d: {
        Args: { "": unknown }
        Returns: number
      }
      st_letters: {
        Args: { font?: Json; letters: string }
        Returns: unknown
      }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefrommultipoint: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_linefromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_linefromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linemerge: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_linestringfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_linetocurve: {
        Args: { geometry: unknown }
        Returns: unknown
      }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_m: {
        Args: { "": unknown }
        Returns: number
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { "": unknown[] } | { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makepolygon: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { "": unknown } | { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_maximuminscribedcircle: {
        Args: { "": unknown }
        Returns: Record<string, unknown>
      }
      st_memsize: {
        Args: { "": unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_minimumboundingradius: {
        Args: { "": unknown }
        Returns: Record<string, unknown>
      }
      st_minimumclearance: {
        Args: { "": unknown }
        Returns: number
      }
      st_minimumclearanceline: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_mlinefromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_mlinefromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_mpointfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_mpointfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_mpolyfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_mpolyfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_multi: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_multilinefromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_multilinestringfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_multipointfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_multipointfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_multipolyfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_multipolygonfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_ndims: {
        Args: { "": unknown }
        Returns: number
      }
      st_node: {
        Args: { g: unknown }
        Returns: unknown
      }
      st_normalize: {
        Args: { geom: unknown }
        Returns: unknown
      }
      st_npoints: {
        Args: { "": unknown }
        Returns: number
      }
      st_nrings: {
        Args: { "": unknown }
        Returns: number
      }
      st_numgeometries: {
        Args: { "": unknown }
        Returns: number
      }
      st_numinteriorring: {
        Args: { "": unknown }
        Returns: number
      }
      st_numinteriorrings: {
        Args: { "": unknown }
        Returns: number
      }
      st_numpatches: {
        Args: { "": unknown }
        Returns: number
      }
      st_numpoints: {
        Args: { "": unknown }
        Returns: number
      }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_orientedenvelope: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { "": unknown } | { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_perimeter2d: {
        Args: { "": unknown }
        Returns: number
      }
      st_pointfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_pointfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointonsurface: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_points: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_polyfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_polygonfromtext: {
        Args: { "": string }
        Returns: unknown
      }
      st_polygonfromwkb: {
        Args: { "": string }
        Returns: unknown
      }
      st_polygonize: {
        Args: { "": unknown[] }
        Returns: unknown
      }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: string
      }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_reverse: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid: {
        Args: { geog: unknown; srid: number } | { geom: unknown; srid: number }
        Returns: unknown
      }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shiftlongitude: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid: {
        Args: { geog: unknown } | { geom: unknown }
        Returns: number
      }
      st_startpoint: {
        Args: { "": unknown }
        Returns: unknown
      }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_summary: {
        Args: { "": unknown } | { "": unknown }
        Returns: string
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_transform: {
        Args:
          | { from_proj: string; geom: unknown; to_proj: string }
          | { from_proj: string; geom: unknown; to_srid: number }
          | { geom: unknown; to_proj: string }
        Returns: unknown
      }
      st_triangulatepolygon: {
        Args: { g1: unknown }
        Returns: unknown
      }
      st_union: {
        Args:
          | { "": unknown[] }
          | { geom1: unknown; geom2: unknown }
          | { geom1: unknown; geom2: unknown; gridsize: number }
        Returns: unknown
      }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_wkbtosql: {
        Args: { wkb: string }
        Returns: unknown
      }
      st_wkttosql: {
        Args: { "": string }
        Returns: unknown
      }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      st_x: {
        Args: { "": unknown }
        Returns: number
      }
      st_xmax: {
        Args: { "": unknown }
        Returns: number
      }
      st_xmin: {
        Args: { "": unknown }
        Returns: number
      }
      st_y: {
        Args: { "": unknown }
        Returns: number
      }
      st_ymax: {
        Args: { "": unknown }
        Returns: number
      }
      st_ymin: {
        Args: { "": unknown }
        Returns: number
      }
      st_z: {
        Args: { "": unknown }
        Returns: number
      }
      st_zmax: {
        Args: { "": unknown }
        Returns: number
      }
      st_zmflag: {
        Args: { "": unknown }
        Returns: number
      }
      st_zmin: {
        Args: { "": unknown }
        Returns: number
      }
      stripe_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      stripe_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      stripe_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
      text: {
        Args: { "": unknown }
        Returns: string
      }
      unlockrows: {
        Args: { "": string }
        Returns: number
      }
      update_assignment_foreign_keys: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      update_migration_progress: {
        Args: {
          p_failed: number
          p_processed: number
          p_session_id: string
          p_successful: number
        }
        Returns: undefined
      }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
      validate_email: {
        Args: { email_text: string }
        Returns: boolean
      }
      validate_phone: {
        Args: { phone_text: string }
        Returns: boolean
      }
      vector_avg: {
        Args: { "": number[] }
        Returns: string
      }
      vector_dims: {
        Args: { "": string } | { "": unknown }
        Returns: number
      }
      vector_norm: {
        Args: { "": string }
        Returns: number
      }
      vector_out: {
        Args: { "": string }
        Returns: unknown
      }
      vector_send: {
        Args: { "": string }
        Returns: string
      }
      vector_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      wasm_fdw_handler: {
        Args: Record<PropertyKey, never>
        Returns: unknown
      }
      wasm_fdw_meta: {
        Args: Record<PropertyKey, never>
        Returns: {
          author: string
          name: string
          version: string
          website: string
        }[]
      }
      wasm_fdw_validator: {
        Args: { catalog: unknown; options: string[] }
        Returns: undefined
      }
    }
    Enums: {
      claim_severity: "minor" | "moderate" | "major" | "critical"
      task_status: "todo" | "doing" | "review" | "done"
      user_role: "valet" | "kot" | "admin" | "council" | "client"
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown | null
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown | null
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      claim_severity: ["minor", "moderate", "major", "critical"],
      task_status: ["todo", "doing", "review", "done"],
      user_role: ["valet", "kot", "admin", "council", "client"],
    },
  },
} as const
