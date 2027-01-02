export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      ad_account_watch_incidents: {
        Row: {
          ad_account_id: string
          closed_at: string | null
          notified_at: string | null
          opened_at: string | null
          pending: string | null
          problem: string | null
          reminded_at: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          ad_account_id: string
          closed_at?: string | null
          notified_at?: string | null
          opened_at?: string | null
          pending?: string | null
          problem?: string | null
          reminded_at?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          ad_account_id?: string
          closed_at?: string | null
          notified_at?: string | null
          opened_at?: string | null
          pending?: string | null
          problem?: string | null
          reminded_at?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_account_watch_incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_account_watch_scopes: {
        Row: {
          agency_id: string
          created_at: string
          daytime_only: boolean
          enabled: boolean
          id: string
          recipient_user_id: string
          send_tenant_id: string
          tenant_id: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          daytime_only?: boolean
          enabled?: boolean
          id?: string
          recipient_user_id: string
          send_tenant_id: string
          tenant_id: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          daytime_only?: boolean
          enabled?: boolean
          id?: string
          recipient_user_id?: string
          send_tenant_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_account_watch_scopes_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_account_watch_scopes_send_tenant_id_fkey"
            columns: ["send_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_account_watch_scopes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agencies: {
        Row: {
          contact_name: string | null
          created_at: string
          email: string | null
          folder_link: string | null
          id: string
          is_default: boolean | null
          name: string
          notes: string | null
          phone: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["agency_status"]
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          folder_link?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          notes?: string | null
          phone?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["agency_status"]
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          folder_link?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          notes?: string | null
          phone?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["agency_status"]
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agencies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agency_tenant_access: {
        Row: {
          access_level: string | null
          accessing_tenant_id: string
          agency_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          source_tenant_id: string
        }
        Insert: {
          access_level?: string | null
          accessing_tenant_id: string
          agency_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          source_tenant_id: string
        }
        Update: {
          access_level?: string | null
          accessing_tenant_id?: string
          agency_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          source_tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_tenant_access_accessing_tenant_id_fkey"
            columns: ["accessing_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_tenant_access_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agency_tenant_access_source_tenant_id_fkey"
            columns: ["source_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_action_log: {
        Row: {
          action_details: Json
          action_type: string
          agent_id: string | null
          conversation_id: string | null
          cost_usd: number | null
          created_at: string
          duration_ms: number | null
          error_message: string | null
          id: string
          model: string | null
          observation: Json | null
          run_id: string | null
          status: string
          step_index: number | null
          step_kind: string | null
          tenant_id: string
          thought: string | null
          tokens_in: number | null
          tokens_out: number | null
          tool_calls: number | null
          user_id: string | null
        }
        Insert: {
          action_details?: Json
          action_type: string
          agent_id?: string | null
          conversation_id?: string | null
          cost_usd?: number | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          model?: string | null
          observation?: Json | null
          run_id?: string | null
          status?: string
          step_index?: number | null
          step_kind?: string | null
          tenant_id: string
          thought?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          tool_calls?: number | null
          user_id?: string | null
        }
        Update: {
          action_details?: Json
          action_type?: string
          agent_id?: string | null
          conversation_id?: string | null
          cost_usd?: number | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          model?: string | null
          observation?: Json | null
          run_id?: string | null
          status?: string
          step_index?: number | null
          step_kind?: string | null
          tenant_id?: string
          thought?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          tool_calls?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_action_log_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_action_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_approval_queue: {
        Row: {
          action_type: string
          agent_id: string | null
          approved_at: string | null
          approved_by: string | null
          context: Json | null
          created_at: string
          description: string | null
          executed_at: string | null
          execution_result: Json | null
          expires_at: string | null
          id: string
          proposed_changes: Json | null
          requested_by: string | null
          run_id: string | null
          status: string
          tenant_id: string
          title: string
          tool_input: Json | null
          tool_name: string | null
        }
        Insert: {
          action_type: string
          agent_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          context?: Json | null
          created_at?: string
          description?: string | null
          executed_at?: string | null
          execution_result?: Json | null
          expires_at?: string | null
          id?: string
          proposed_changes?: Json | null
          requested_by?: string | null
          run_id?: string | null
          status?: string
          tenant_id: string
          title: string
          tool_input?: Json | null
          tool_name?: string | null
        }
        Update: {
          action_type?: string
          agent_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          context?: Json | null
          created_at?: string
          description?: string | null
          executed_at?: string | null
          execution_result?: Json | null
          expires_at?: string | null
          id?: string
          proposed_changes?: Json | null
          requested_by?: string | null
          run_id?: string | null
          status?: string
          tenant_id?: string
          title?: string
          tool_input?: Json | null
          tool_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_approval_queue_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_approval_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_batch_reports: {
        Row: {
          batch_id: string
          sent_at: string
        }
        Insert: {
          batch_id: string
          sent_at?: string
        }
        Update: {
          batch_id?: string
          sent_at?: string
        }
        Relationships: []
      }
      agent_brain_routes: {
        Row: {
          active: boolean
          agent_id: string | null
          config: Json
          connection_id: string | null
          created_at: string
          id: string
          label: string
          provider: string | null
          route_type: string
          slug: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          agent_id?: string | null
          config?: Json
          connection_id?: string | null
          created_at?: string
          id?: string
          label: string
          provider?: string | null
          route_type?: string
          slug: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          agent_id?: string | null
          config?: Json
          connection_id?: string | null
          created_at?: string
          id?: string
          label?: string
          provider?: string | null
          route_type?: string
          slug?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      agent_channel_sessions: {
        Row: {
          brain_route_id: string | null
          conversation_id: string
          conversation_key: string | null
          created_at: string
          external_run_id: string | null
          external_session_id: string | null
          external_url: string | null
          id: string
          last_activity_at: string
          metadata: Json
          parliament_round: number | null
          parliament_run_id: string | null
          provider: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          brain_route_id?: string | null
          conversation_id: string
          conversation_key?: string | null
          created_at?: string
          external_run_id?: string | null
          external_session_id?: string | null
          external_url?: string | null
          id?: string
          last_activity_at?: string
          metadata?: Json
          parliament_round?: number | null
          parliament_run_id?: string | null
          provider: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          brain_route_id?: string | null
          conversation_id?: string
          conversation_key?: string | null
          created_at?: string
          external_run_id?: string | null
          external_session_id?: string | null
          external_url?: string | null
          id?: string
          last_activity_at?: string
          metadata?: Json
          parliament_round?: number | null
          parliament_run_id?: string | null
          provider?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_channel_sessions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_credentials: {
        Row: {
          created_at: string
          created_by: string | null
          credential_name: string
          credential_type: string
          encrypted_value: string
          id: string
          metadata: Json | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          credential_name: string
          credential_type: string
          encrypted_value: string
          id?: string
          metadata?: Json | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credential_name?: string
          credential_type?: string
          encrypted_value?: string
          id?: string
          metadata?: Json | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_credentials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_eval_runs: {
        Row: {
          agent_id: string
          avg_score: number | null
          completed_at: string | null
          eval_id: string
          id: string
          passed_cases: number
          results: Json | null
          started_at: string
          status: string
          tenant_id: string
          total_cases: number
        }
        Insert: {
          agent_id: string
          avg_score?: number | null
          completed_at?: string | null
          eval_id: string
          id?: string
          passed_cases?: number
          results?: Json | null
          started_at?: string
          status?: string
          tenant_id: string
          total_cases?: number
        }
        Update: {
          agent_id?: string
          avg_score?: number | null
          completed_at?: string | null
          eval_id?: string
          id?: string
          passed_cases?: number
          results?: Json | null
          started_at?: string
          status?: string
          tenant_id?: string
          total_cases?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_eval_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_eval_runs_eval_id_fkey"
            columns: ["eval_id"]
            isOneToOne: false
            referencedRelation: "agent_evals"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_evals: {
        Row: {
          agent_id: string
          created_at: string
          dataset: Json
          description: string | null
          id: string
          name: string
          pass_threshold: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          dataset?: Json
          description?: string | null
          id?: string
          name: string
          pass_threshold?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          dataset?: Json
          description?: string | null
          id?: string
          name?: string
          pass_threshold?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_evals_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_goals: {
        Row: {
          agent_id: string
          created_at: string
          description: string | null
          id: string
          metadata: Json
          priority: string
          status: string
          target_date: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          priority?: string
          status?: string
          target_date?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json
          priority?: string
          status?: string
          target_date?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_goals_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_knowledge_folders: {
        Row: {
          agent_id: string
          created_at: string
          icon: string | null
          id: string
          name: string
          parent_folder_id: string | null
          position: number
          tenant_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          parent_folder_id?: string | null
          position?: number
          tenant_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          parent_folder_id?: string | null
          position?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_knowledge_folders_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_knowledge_folders_parent_folder_id_fkey"
            columns: ["parent_folder_id"]
            isOneToOne: false
            referencedRelation: "agent_knowledge_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_knowledge_items: {
        Row: {
          agent_id: string
          content: string | null
          created_at: string
          embedding: string | null
          folder_id: string | null
          id: string
          kind: string
          tags: string[]
          tenant_id: string
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          agent_id: string
          content?: string | null
          created_at?: string
          embedding?: string | null
          folder_id?: string | null
          id?: string
          kind?: string
          tags?: string[]
          tenant_id: string
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          agent_id?: string
          content?: string | null
          created_at?: string
          embedding?: string | null
          folder_id?: string | null
          id?: string
          kind?: string
          tags?: string[]
          tenant_id?: string
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_knowledge_items_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_knowledge_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "agent_knowledge_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_mcp_connections: {
        Row: {
          agent_id: string | null
          auth_url: string | null
          available_tools: Json | null
          client_metadata: Json | null
          created_at: string
          id: string
          last_error: string | null
          name: string
          oauth_tokens: Json | null
          state: string
          tenant_id: string
          transport: string
          updated_at: string
          url: string
        }
        Insert: {
          agent_id?: string | null
          auth_url?: string | null
          available_tools?: Json | null
          client_metadata?: Json | null
          created_at?: string
          id?: string
          last_error?: string | null
          name: string
          oauth_tokens?: Json | null
          state?: string
          tenant_id: string
          transport?: string
          updated_at?: string
          url: string
        }
        Update: {
          agent_id?: string | null
          auth_url?: string | null
          available_tools?: Json | null
          client_metadata?: Json | null
          created_at?: string
          id?: string
          last_error?: string | null
          name?: string
          oauth_tokens?: Json | null
          state?: string
          tenant_id?: string
          transport?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_mcp_connections_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_memory: {
        Row: {
          agent_id: string
          category: string
          contact_phone: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          fts: unknown
          id: string
          importance: number
          memory_type: Database["public"]["Enums"]["agent_memory_layer"]
          metadata: Json
          path: string | null
          ref_date: string | null
          subcategory: string | null
          summary: string | null
          summary_embedding: string | null
          tenant_id: string
          title: string
          updated_at: string
          valid_until: string | null
        }
        Insert: {
          agent_id: string
          category?: string
          contact_phone?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          fts?: unknown
          id?: string
          importance?: number
          memory_type?: Database["public"]["Enums"]["agent_memory_layer"]
          metadata?: Json
          path?: string | null
          ref_date?: string | null
          subcategory?: string | null
          summary?: string | null
          summary_embedding?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          agent_id?: string
          category?: string
          contact_phone?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          fts?: unknown
          id?: string
          importance?: number
          memory_type?: Database["public"]["Enums"]["agent_memory_layer"]
          metadata?: Json
          path?: string | null
          ref_date?: string | null
          subcategory?: string | null
          summary?: string | null
          summary_embedding?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_memory_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_id: string
          completed_at: string | null
          context: Json
          conversation_id: string | null
          created_at: string
          current_step: number
          delegated_to_agent_id: string | null
          duration_ms: number | null
          error_message: string | null
          final_answer: string | null
          goal: string
          id: string
          max_steps: number
          model: string | null
          parent_run_id: string | null
          pending_approval_id: string | null
          replay_of_run_id: string | null
          started_at: string
          status: string
          tenant_id: string
          total_cost_usd: number
          total_tokens_in: number
          total_tokens_out: number
          trigger_source: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          agent_id: string
          completed_at?: string | null
          context?: Json
          conversation_id?: string | null
          created_at?: string
          current_step?: number
          delegated_to_agent_id?: string | null
          duration_ms?: number | null
          error_message?: string | null
          final_answer?: string | null
          goal: string
          id?: string
          max_steps?: number
          model?: string | null
          parent_run_id?: string | null
          pending_approval_id?: string | null
          replay_of_run_id?: string | null
          started_at?: string
          status?: string
          tenant_id: string
          total_cost_usd?: number
          total_tokens_in?: number
          total_tokens_out?: number
          trigger_source?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          agent_id?: string
          completed_at?: string | null
          context?: Json
          conversation_id?: string | null
          created_at?: string
          current_step?: number
          delegated_to_agent_id?: string | null
          duration_ms?: number | null
          error_message?: string | null
          final_answer?: string | null
          goal?: string
          id?: string
          max_steps?: number
          model?: string | null
          parent_run_id?: string | null
          pending_approval_id?: string | null
          replay_of_run_id?: string | null
          started_at?: string
          status?: string
          tenant_id?: string
          total_cost_usd?: number
          total_tokens_in?: number
          total_tokens_out?: number
          trigger_source?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_delegated_to_agent_id_fkey"
            columns: ["delegated_to_agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_parent_run_id_fkey"
            columns: ["parent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_replay_of_run_id_fkey"
            columns: ["replay_of_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_supervisors: {
        Row: {
          child_agent_id: string
          created_at: string
          enabled: boolean
          id: string
          priority: number
          routing_hint: string | null
          supervisor_agent_id: string
          tenant_id: string
        }
        Insert: {
          child_agent_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          priority?: number
          routing_hint?: string | null
          supervisor_agent_id: string
          tenant_id: string
        }
        Update: {
          child_agent_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          priority?: number
          routing_hint?: string | null
          supervisor_agent_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_supervisors_child_agent_id_fkey"
            columns: ["child_agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_supervisors_supervisor_agent_id_fkey"
            columns: ["supervisor_agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tasks: {
        Row: {
          agent_id: string
          batch_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          cron_expression: string | null
          description: string | null
          enabled: boolean | null
          engine_model: string | null
          goal_id: string | null
          id: string
          idempotency_key: string | null
          is_dangerous: boolean
          last_run: string | null
          next_run: string | null
          parallel_execution: boolean | null
          parallel_subtasks: Json | null
          priority: number
          queue_position: number | null
          recurring_dedupe_key: string | null
          result: Json | null
          run_count: number | null
          schedule_type: string | null
          scheduled_at: string | null
          started_at: string | null
          status: string
          task_mode: string | null
          task_skills: Json | null
          tenant_id: string
          timezone: string
          title: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          batch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          cron_expression?: string | null
          description?: string | null
          enabled?: boolean | null
          engine_model?: string | null
          goal_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_dangerous?: boolean
          last_run?: string | null
          next_run?: string | null
          parallel_execution?: boolean | null
          parallel_subtasks?: Json | null
          priority?: number
          queue_position?: number | null
          recurring_dedupe_key?: string | null
          result?: Json | null
          run_count?: number | null
          schedule_type?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          task_mode?: string | null
          task_skills?: Json | null
          tenant_id: string
          timezone?: string
          title: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          batch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          cron_expression?: string | null
          description?: string | null
          enabled?: boolean | null
          engine_model?: string | null
          goal_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_dangerous?: boolean
          last_run?: string | null
          next_run?: string | null
          parallel_execution?: boolean | null
          parallel_subtasks?: Json | null
          priority?: number
          queue_position?: number | null
          recurring_dedupe_key?: string | null
          result?: Json | null
          run_count?: number | null
          schedule_type?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          status?: string
          task_mode?: string | null
          task_skills?: Json | null
          tenant_id?: string
          timezone?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_tasks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tool_embeddings: {
        Row: {
          embedding: string
          sig: string
          tool_name: string
          updated_at: string
        }
        Insert: {
          embedding: string
          sig: string
          tool_name: string
          updated_at?: string
        }
        Update: {
          embedding?: string
          sig?: string
          tool_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      agent_tools: {
        Row: {
          category: string
          created_at: string
          description: string | null
          display_name: string
          enabled: boolean
          handler_kind: string
          handler_ref: string | null
          id: string
          input_schema: Json
          metadata: Json
          name: string
          requires_approval: boolean
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          display_name: string
          enabled?: boolean
          handler_kind?: string
          handler_ref?: string | null
          id?: string
          input_schema?: Json
          metadata?: Json
          name: string
          requires_approval?: boolean
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          display_name?: string
          enabled?: boolean
          handler_kind?: string
          handler_ref?: string | null
          id?: string
          input_schema?: Json
          metadata?: Json
          name?: string
          requires_approval?: boolean
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      agent_url_file_hosts: {
        Row: {
          added_for: string
          created_at: string
          host: string
        }
        Insert: {
          added_for: string
          created_at?: string
          host: string
        }
        Update: {
          added_for?: string
          created_at?: string
          host?: string
        }
        Relationships: []
      }
      agent_url_files: {
        Row: {
          bucket_id: string
          bucket_path: string | null
          created_at: string
          error: string | null
          expires_at: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          request_id: number | null
          requested_by: string | null
          source_url: string
          status: string
          tenant_id: string
          token_hash: string
          updated_at: string
        }
        Insert: {
          bucket_id?: string
          bucket_path?: string | null
          created_at?: string
          error?: string | null
          expires_at: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          request_id?: number | null
          requested_by?: string | null
          source_url: string
          status?: string
          tenant_id: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          bucket_id?: string
          bucket_path?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          request_id?: number | null
          requested_by?: string | null
          source_url?: string
          status?: string
          tenant_id?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_url_files_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_user_profiles: {
        Row: {
          agent_id: string | null
          contact_phone: string
          created_at: string
          display_name: string | null
          id: string
          last_interaction_at: string | null
          profile: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agent_id?: string | null
          contact_phone: string
          created_at?: string
          display_name?: string | null
          id?: string
          last_interaction_at?: string | null
          profile?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          contact_phone?: string
          created_at?: string
          display_name?: string | null
          id?: string
          last_interaction_at?: string | null
          profile?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_user_profiles_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      ahrefs_reports: {
        Row: {
          agency_id: string | null
          client_id: string | null
          comparison_data: Json | null
          created_at: string
          domain: string
          id: string
          metadata: Json | null
          received_at: string
          report_data: Json
          report_date: string | null
          report_type: string
          tenant_id: string | null
        }
        Insert: {
          agency_id?: string | null
          client_id?: string | null
          comparison_data?: Json | null
          created_at?: string
          domain: string
          id?: string
          metadata?: Json | null
          received_at?: string
          report_data?: Json
          report_date?: string | null
          report_type: string
          tenant_id?: string | null
        }
        Update: {
          agency_id?: string | null
          client_id?: string | null
          comparison_data?: Json | null
          created_at?: string
          domain?: string
          id?: string
          metadata?: Json | null
          received_at?: string
          report_data?: Json
          report_date?: string | null
          report_type?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ahrefs_reports_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ahrefs_reports_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ahrefs_reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_agents: {
        Row: {
          active: boolean | null
          active_modes: string[] | null
          active_skills: string[] | null
          allowed_tools: string[] | null
          brain_mode: string
          brain_route_id: string | null
          created_at: string | null
          description: string | null
          disabled_integrations: string[] | null
          disabled_skins: string[] | null
          disabled_tools: string[] | null
          engine: string
          id: string
          is_carmen: boolean
          language: string | null
          max_tool_rounds: number | null
          metadata: Json | null
          mood: string | null
          name: string
          personality: string | null
          response_length: string | null
          soul: string | null
          system_prompt: string | null
          talent: string | null
          tenant_id: string
          updated_at: string | null
          voice: string | null
          writing_style: string | null
        }
        Insert: {
          active?: boolean | null
          active_modes?: string[] | null
          active_skills?: string[] | null
          allowed_tools?: string[] | null
          brain_mode?: string
          brain_route_id?: string | null
          created_at?: string | null
          description?: string | null
          disabled_integrations?: string[] | null
          disabled_skins?: string[] | null
          disabled_tools?: string[] | null
          engine?: string
          id?: string
          is_carmen?: boolean
          language?: string | null
          max_tool_rounds?: number | null
          metadata?: Json | null
          mood?: string | null
          name: string
          personality?: string | null
          response_length?: string | null
          soul?: string | null
          system_prompt?: string | null
          talent?: string | null
          tenant_id: string
          updated_at?: string | null
          voice?: string | null
          writing_style?: string | null
        }
        Update: {
          active?: boolean | null
          active_modes?: string[] | null
          active_skills?: string[] | null
          allowed_tools?: string[] | null
          brain_mode?: string
          brain_route_id?: string | null
          created_at?: string | null
          description?: string | null
          disabled_integrations?: string[] | null
          disabled_skins?: string[] | null
          disabled_tools?: string[] | null
          engine?: string
          id?: string
          is_carmen?: boolean
          language?: string | null
          max_tool_rounds?: number | null
          metadata?: Json | null
          mood?: string | null
          name?: string
          personality?: string | null
          response_length?: string | null
          soul?: string | null
          system_prompt?: string | null
          talent?: string | null
          tenant_id?: string
          updated_at?: string | null
          voice?: string | null
          writing_style?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_agents_brain_route_id_fkey"
            columns: ["brain_route_id"]
            isOneToOne: false
            referencedRelation: "agent_brain_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_agents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversation_messages: {
        Row: {
          channel: string | null
          content: string
          conversation_id: string
          correlation_id: string | null
          created_at: string
          event_type: string
          external_message_id: string | null
          id: string
          idempotency_key: string | null
          metadata: Json
          role: string
          speaker: string | null
          tenant_id: string
        }
        Insert: {
          channel?: string | null
          content?: string
          conversation_id: string
          correlation_id?: string | null
          created_at?: string
          event_type?: string
          external_message_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          role: string
          speaker?: string | null
          tenant_id: string
        }
        Update: {
          channel?: string | null
          content?: string
          conversation_id?: string
          correlation_id?: string | null
          created_at?: string
          event_type?: string
          external_message_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json
          role?: string
          speaker?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          agent_id: string | null
          brain_route_id: string | null
          created_at: string
          id: string
          messages: Json
          routing_mode: string
          status: string
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          agent_id?: string | null
          brain_route_id?: string | null
          created_at?: string
          id?: string
          messages?: Json
          routing_mode?: string
          status?: string
          tenant_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          brain_route_id?: string | null
          created_at?: string
          id?: string
          messages?: Json
          routing_mode?: string
          status?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_brain_route_id_fkey"
            columns: ["brain_route_id"]
            isOneToOne: false
            referencedRelation: "agent_brain_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_brands: {
        Row: {
          brand_name: string
          competitor_names: string[]
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          keywords: string[]
          tenant_id: string
          updated_at: string
          url: string | null
        }
        Insert: {
          brand_name: string
          competitor_names?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          keywords?: string[]
          tenant_id: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          brand_name?: string
          competitor_names?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          keywords?: string[]
          tenant_id?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_brands_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_competitor_results: {
        Row: {
          brand_id: string
          competitor_name: string
          id: string
          is_mentioned: boolean
          platform: string
          position: number | null
          prompt_id: string
          scan_id: string | null
          scanned_at: string
          tenant_id: string
        }
        Insert: {
          brand_id: string
          competitor_name: string
          id?: string
          is_mentioned?: boolean
          platform: string
          position?: number | null
          prompt_id: string
          scan_id?: string | null
          scanned_at?: string
          tenant_id: string
        }
        Update: {
          brand_id?: string
          competitor_name?: string
          id?: string
          is_mentioned?: boolean
          platform?: string
          position?: number | null
          prompt_id?: string
          scan_id?: string | null
          scanned_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_competitor_results_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_competitor_results_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_prompts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_competitor_results_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_prompts: {
        Row: {
          brand_id: string
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          prompt: string
          tenant_id: string
        }
        Insert: {
          brand_id: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          prompt: string
          tenant_id: string
        }
        Update: {
          brand_id?: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          prompt?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_prompts_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_prompts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_results: {
        Row: {
          brand_id: string
          citations: string[] | null
          id: string
          is_mentioned: boolean
          platform: string
          position: number | null
          prompt_id: string
          response_snippet: string | null
          scan_id: string | null
          scanned_at: string
          sentiment: string | null
          tenant_id: string
        }
        Insert: {
          brand_id: string
          citations?: string[] | null
          id?: string
          is_mentioned?: boolean
          platform: string
          position?: number | null
          prompt_id: string
          response_snippet?: string | null
          scan_id?: string | null
          scanned_at?: string
          sentiment?: string | null
          tenant_id: string
        }
        Update: {
          brand_id?: string
          citations?: string[] | null
          id?: string
          is_mentioned?: boolean
          platform?: string
          position?: number | null
          prompt_id?: string
          response_snippet?: string | null
          scan_id?: string | null
          scanned_at?: string
          sentiment?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_results_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_results_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_prompts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_results_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_detection_scores: {
        Row: {
          brand_id: string
          chatgpt_score: number | null
          created_at: string
          gemini_score: number | null
          id: string
          mentioned_prompts: number
          perplexity_score: number | null
          score: number
          tenant_id: string
          total_prompts: number
          week_start: string
        }
        Insert: {
          brand_id: string
          chatgpt_score?: number | null
          created_at?: string
          gemini_score?: number | null
          id?: string
          mentioned_prompts?: number
          perplexity_score?: number | null
          score: number
          tenant_id: string
          total_prompts?: number
          week_start: string
        }
        Update: {
          brand_id?: string
          chatgpt_score?: number | null
          created_at?: string
          gemini_score?: number | null
          id?: string
          mentioned_prompts?: number
          perplexity_score?: number | null
          score?: number
          tenant_id?: string
          total_prompts?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_detection_scores_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "ai_detection_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_detection_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_memory: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          key: string
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          category?: string
          content: string
          created_at?: string
          id?: string
          key: string
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          key?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_memory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_skills: {
        Row: {
          allowed_tools: string[] | null
          constraints: string | null
          created_at: string
          created_by_agent: boolean
          description: string
          goal: string | null
          handoff_slugs: string[] | null
          id: string
          is_active: boolean
          last_used_at: string | null
          model: string | null
          name: string
          output_template: string | null
          scope: string
          search_vector: unknown
          slug: string | null
          steps: string
          success_rate: number | null
          system_prompt: string | null
          tenant_id: string | null
          trigger_phrases: string[] | null
          triggers: string[] | null
          updated_at: string
          usage_count: number
          user_id: string | null
          version: number
        }
        Insert: {
          allowed_tools?: string[] | null
          constraints?: string | null
          created_at?: string
          created_by_agent?: boolean
          description: string
          goal?: string | null
          handoff_slugs?: string[] | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          model?: string | null
          name: string
          output_template?: string | null
          scope?: string
          search_vector?: unknown
          slug?: string | null
          steps: string
          success_rate?: number | null
          system_prompt?: string | null
          tenant_id?: string | null
          trigger_phrases?: string[] | null
          triggers?: string[] | null
          updated_at?: string
          usage_count?: number
          user_id?: string | null
          version?: number
        }
        Update: {
          allowed_tools?: string[] | null
          constraints?: string | null
          created_at?: string
          created_by_agent?: boolean
          description?: string
          goal?: string | null
          handoff_slugs?: string[] | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          model?: string | null
          name?: string
          output_template?: string | null
          scope?: string
          search_vector?: unknown
          slug?: string | null
          steps?: string
          success_rate?: number | null
          system_prompt?: string | null
          tenant_id?: string | null
          trigger_phrases?: string[] | null
          triggers?: string[] | null
          updated_at?: string
          usage_count?: number
          user_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_skills_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_log: {
        Row: {
          cost_usd: number | null
          created_at: string
          id: string
          meta: Json
          model: string | null
          source: string
          tenant_id: string | null
          tokens_in: number | null
          tokens_out: number | null
        }
        Insert: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          meta?: Json
          model?: string | null
          source: string
          tenant_id?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          id?: string
          meta?: Json
          model?: string | null
          source?: string
          tenant_id?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
        }
        Relationships: []
      }
      aios_graph_edges: {
        Row: {
          confidence: string | null
          confidence_score: number | null
          edge_key: string
          relation: string
          source_file: string | null
          source_id: string
          source_location: string | null
          target_id: string
          version: string
          weight: number | null
        }
        Insert: {
          confidence?: string | null
          confidence_score?: number | null
          edge_key: string
          relation: string
          source_file?: string | null
          source_id: string
          source_location?: string | null
          target_id: string
          version: string
          weight?: number | null
        }
        Update: {
          confidence?: string | null
          confidence_score?: number | null
          edge_key?: string
          relation?: string
          source_file?: string | null
          source_id?: string
          source_location?: string | null
          target_id?: string
          version?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "aios_graph_edges_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "aios_graph_versions"
            referencedColumns: ["version"]
          },
          {
            foreignKeyName: "aios_graph_edges_version_source_id_fkey"
            columns: ["version", "source_id"]
            isOneToOne: false
            referencedRelation: "aios_graph_nodes"
            referencedColumns: ["version", "id"]
          },
          {
            foreignKeyName: "aios_graph_edges_version_target_id_fkey"
            columns: ["version", "target_id"]
            isOneToOne: false
            referencedRelation: "aios_graph_nodes"
            referencedColumns: ["version", "id"]
          },
        ]
      }
      aios_graph_nodes: {
        Row: {
          community: number | null
          community_name: string | null
          file_type: string | null
          id: string
          label: string
          search_document: unknown
          source_file: string | null
          source_location: string | null
          version: string
        }
        Insert: {
          community?: number | null
          community_name?: string | null
          file_type?: string | null
          id: string
          label: string
          search_document?: unknown
          source_file?: string | null
          source_location?: string | null
          version: string
        }
        Update: {
          community?: number | null
          community_name?: string | null
          file_type?: string | null
          id?: string
          label?: string
          search_document?: unknown
          source_file?: string | null
          source_location?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "aios_graph_nodes_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "aios_graph_versions"
            referencedColumns: ["version"]
          },
        ]
      }
      aios_graph_versions: {
        Row: {
          activated_at: string | null
          commit_sha: string | null
          created_at: string
          edge_count: number
          node_count: number
          status: string
          version: string
        }
        Insert: {
          activated_at?: string | null
          commit_sha?: string | null
          created_at?: string
          edge_count?: number
          node_count?: number
          status?: string
          version: string
        }
        Update: {
          activated_at?: string | null
          commit_sha?: string | null
          created_at?: string
          edge_count?: number
          node_count?: number
          status?: string
          version?: string
        }
        Relationships: []
      }
      automation_delayed_runs: {
        Row: {
          approved_at: string | null
          automation_id: string
          claimed_at: string | null
          created_at: string
          delay_step_id: string
          entity_id: string | null
          finished_at: string | null
          id: string
          outcome: string | null
          payload: Json
          reply_guard: Json | null
          resume_at: string
          status: string
          status_guard: Json | null
          tenant_id: string
          trigger_type: string | null
        }
        Insert: {
          approved_at?: string | null
          automation_id: string
          claimed_at?: string | null
          created_at?: string
          delay_step_id: string
          entity_id?: string | null
          finished_at?: string | null
          id?: string
          outcome?: string | null
          payload: Json
          reply_guard?: Json | null
          resume_at: string
          status?: string
          status_guard?: Json | null
          tenant_id: string
          trigger_type?: string | null
        }
        Update: {
          approved_at?: string | null
          automation_id?: string
          claimed_at?: string | null
          created_at?: string
          delay_step_id?: string
          entity_id?: string | null
          finished_at?: string | null
          id?: string
          outcome?: string | null
          payload?: Json
          reply_guard?: Json | null
          resume_at?: string
          status?: string
          status_guard?: Json | null
          tenant_id?: string
          trigger_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_delayed_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_delayed_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_executions: {
        Row: {
          actions_count: number
          automation_id: string | null
          depth: number
          entity_id: string | null
          error: string | null
          execution_id: string
          finished_at: string | null
          id: string
          started_at: string
          status: string
          tenant_id: string
          trigger_type: string | null
        }
        Insert: {
          actions_count?: number
          automation_id?: string | null
          depth?: number
          entity_id?: string | null
          error?: string | null
          execution_id: string
          finished_at?: string | null
          id?: string
          started_at?: string
          status?: string
          tenant_id: string
          trigger_type?: string | null
        }
        Update: {
          actions_count?: number
          automation_id?: string | null
          depth?: number
          entity_id?: string | null
          error?: string | null
          execution_id?: string
          finished_at?: string | null
          id?: string
          started_at?: string
          status?: string
          tenant_id?: string
          trigger_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_executions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_flow_steps: {
        Row: {
          action_type: string | null
          automation_id: string
          condition_branch: string | null
          configuration: Json
          created_at: string
          id: string
          label: string | null
          parent_step_id: string | null
          position_x: number
          position_y: number
          sort_order: number
          step_type: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action_type?: string | null
          automation_id: string
          condition_branch?: string | null
          configuration?: Json
          created_at?: string
          id?: string
          label?: string | null
          parent_step_id?: string | null
          position_x?: number
          position_y?: number
          sort_order?: number
          step_type?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action_type?: string | null
          automation_id?: string
          condition_branch?: string | null
          configuration?: Json
          created_at?: string
          id?: string
          label?: string | null
          parent_step_id?: string | null
          position_x?: number
          position_y?: number
          sort_order?: number
          step_type?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_flow_steps_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_flow_steps_parent_step_id_fkey"
            columns: ["parent_step_id"]
            isOneToOne: false
            referencedRelation: "automation_flow_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_flow_steps_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_logs: {
        Row: {
          automation_id: string
          error_message: string | null
          execution_time_ms: number | null
          id: string
          payload: Json | null
          response: Json | null
          success: boolean
          triggered_at: string | null
        }
        Insert: {
          automation_id: string
          error_message?: string | null
          execution_time_ms?: number | null
          id?: string
          payload?: Json | null
          response?: Json | null
          success: boolean
          triggered_at?: string | null
        }
        Update: {
          automation_id?: string
          error_message?: string | null
          execution_time_ms?: number | null
          id?: string
          payload?: Json | null
          response?: Json | null
          success?: boolean
          triggered_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_logs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_shared_tenants: {
        Row: {
          automation_id: string
          shared_at: string
          shared_by: string | null
          tenant_id: string
        }
        Insert: {
          automation_id: string
          shared_at?: string
          shared_by?: string | null
          tenant_id: string
        }
        Update: {
          automation_id?: string
          shared_at?: string
          shared_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_shared_tenants_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_shared_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          action_type: Database["public"]["Enums"]["automation_action"]
          active: boolean | null
          conditions: Json | null
          configuration: Json
          created_at: string | null
          description: string | null
          id: string
          is_flow: boolean
          name: string
          source_automation_id: string | null
          source_tenant_id: string | null
          tenant_id: string | null
          trigger_type: Database["public"]["Enums"]["automation_trigger"]
          updated_at: string | null
        }
        Insert: {
          action_type: Database["public"]["Enums"]["automation_action"]
          active?: boolean | null
          conditions?: Json | null
          configuration: Json
          created_at?: string | null
          description?: string | null
          id?: string
          is_flow?: boolean
          name: string
          source_automation_id?: string | null
          source_tenant_id?: string | null
          tenant_id?: string | null
          trigger_type: Database["public"]["Enums"]["automation_trigger"]
          updated_at?: string | null
        }
        Update: {
          action_type?: Database["public"]["Enums"]["automation_action"]
          active?: boolean | null
          conditions?: Json | null
          configuration?: Json
          created_at?: string | null
          description?: string | null
          id?: string
          is_flow?: boolean
          name?: string
          source_automation_id?: string | null
          source_tenant_id?: string | null
          tenant_id?: string | null
          trigger_type?: Database["public"]["Enums"]["automation_trigger"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_contacts: {
        Row: {
          blocked_at: string
          blocked_by_user_id: string | null
          client_id: string | null
          connection_user_id: string
          created_at: string
          group_id: string | null
          id: string
          lead_id: string | null
          sender_phone: string | null
          tenant_id: string
        }
        Insert: {
          blocked_at?: string
          blocked_by_user_id?: string | null
          client_id?: string | null
          connection_user_id: string
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tenant_id: string
        }
        Update: {
          blocked_at?: string
          blocked_by_user_id?: string | null
          client_id?: string | null
          connection_user_id?: string
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_contacts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_contacts_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_email_domains: {
        Row: {
          created_at: string
          created_by: string | null
          default_local: string
          domain: string
          from_name: string | null
          id: string
          is_default: boolean
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          default_local?: string
          domain: string
          from_name?: string | null
          id?: string
          is_default?: boolean
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          default_local?: string
          domain?: string
          from_name?: string | null
          id?: string
          is_default?: boolean
          tenant_id?: string
        }
        Relationships: []
      }
      broadcast_list_members: {
        Row: {
          added_via: string
          created_at: string
          custom_fields: Json
          email: string | null
          entity_id: string | null
          entity_type: string
          id: string
          list_id: string
          name: string | null
          phone: string | null
          tenant_id: string
        }
        Insert: {
          added_via?: string
          created_at?: string
          custom_fields?: Json
          email?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          list_id: string
          name?: string | null
          phone?: string | null
          tenant_id: string
        }
        Update: {
          added_via?: string
          created_at?: string
          custom_fields?: Json
          email?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          list_id?: string
          name?: string | null
          phone?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "broadcast_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_list_rules: {
        Row: {
          created_at: string
          created_by: string | null
          enabled: boolean
          filter: Json
          id: string
          list_id: string
          tenant_id: string
          trigger: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          filter?: Json
          id?: string
          list_id: string
          tenant_id: string
          trigger?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          filter?: Json
          id?: string
          list_id?: string
          tenant_id?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_list_rules_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "broadcast_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_lists: {
        Row: {
          auto_sync_enabled: boolean
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: string
          last_sync_error: string | null
          last_sync_error_at: string | null
          last_sync_status: string | null
          last_synced_at: string | null
          member_count: number
          name: string
          source: string
          source_config: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          auto_sync_enabled?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          last_sync_error?: string | null
          last_sync_error_at?: string | null
          last_sync_status?: string | null
          last_synced_at?: string | null
          member_count?: number
          name: string
          source?: string
          source_config?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          auto_sync_enabled?: boolean
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          last_sync_error?: string | null
          last_sync_error_at?: string | null
          last_sync_status?: string | null
          last_synced_at?: string | null
          member_count?: number
          name?: string
          source?: string
          source_config?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_opt_outs: {
        Row: {
          channel: string
          created_at: string
          email: string | null
          id: string
          phone: string | null
          reason: string | null
          source: string | null
          tenant_id: string
        }
        Insert: {
          channel?: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          reason?: string | null
          source?: string | null
          tenant_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          reason?: string | null
          source?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      broadcast_recipients: {
        Row: {
          attempts: number
          broadcast_id: string
          clicked_at: string | null
          contact_name: string | null
          created_at: string
          delivered_at: string | null
          email: string | null
          entity_id: string | null
          entity_type: string
          error: string | null
          group_chat_id: string | null
          id: string
          opened_at: string | null
          phone: string | null
          provider_message_id: string | null
          read_at: string | null
          sent_at: string | null
          status: string
          tenant_id: string
          updated_at: string
          vars: Json
        }
        Insert: {
          attempts?: number
          broadcast_id: string
          clicked_at?: string | null
          contact_name?: string | null
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          entity_id?: string | null
          entity_type: string
          error?: string | null
          group_chat_id?: string | null
          id?: string
          opened_at?: string | null
          phone?: string | null
          provider_message_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          vars?: Json
        }
        Update: {
          attempts?: number
          broadcast_id?: string
          clicked_at?: string | null
          contact_name?: string | null
          created_at?: string
          delivered_at?: string | null
          email?: string | null
          entity_id?: string | null
          entity_type?: string
          error?: string | null
          group_chat_id?: string | null
          id?: string
          opened_at?: string | null
          phone?: string | null
          provider_message_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          vars?: Json
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          attachments: Json
          audience_filter: Json
          automation_id: string | null
          automation_step_key: string | null
          body_html: string | null
          body_text: string | null
          channel: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          daily_cap: number
          from_email: string | null
          from_name: string | null
          html_mode: boolean
          id: string
          integration_id: string | null
          last_error: string | null
          line_daily_cap: number | null
          media_url: string | null
          name: string
          origin: string
          provider: string
          reply_to: string | null
          scheduled_at: string | null
          started_at: string | null
          stats: Json
          status: string
          subject: string | null
          template_id: string | null
          tenant_id: string
          throttle_max_seconds: number
          throttle_min_seconds: number
          timezone: string
          updated_at: string
        }
        Insert: {
          attachments?: Json
          audience_filter?: Json
          automation_id?: string | null
          automation_step_key?: string | null
          body_html?: string | null
          body_text?: string | null
          channel?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          daily_cap?: number
          from_email?: string | null
          from_name?: string | null
          html_mode?: boolean
          id?: string
          integration_id?: string | null
          last_error?: string | null
          line_daily_cap?: number | null
          media_url?: string | null
          name?: string
          origin?: string
          provider: string
          reply_to?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          stats?: Json
          status?: string
          subject?: string | null
          template_id?: string | null
          tenant_id: string
          throttle_max_seconds?: number
          throttle_min_seconds?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          attachments?: Json
          audience_filter?: Json
          automation_id?: string | null
          automation_step_key?: string | null
          body_html?: string | null
          body_text?: string | null
          channel?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          daily_cap?: number
          from_email?: string | null
          from_name?: string | null
          html_mode?: boolean
          id?: string
          integration_id?: string | null
          last_error?: string | null
          line_daily_cap?: number | null
          media_url?: string | null
          name?: string
          origin?: string
          provider?: string
          reply_to?: string | null
          scheduled_at?: string | null
          started_at?: string | null
          stats?: Json
          status?: string
          subject?: string | null
          template_id?: string | null
          tenant_id?: string
          throttle_max_seconds?: number
          throttle_min_seconds?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcasts_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcasts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_shares: {
        Row: {
          created_at: string | null
          id: string
          owner_user_id: string
          permission_level: string
          shared_with_user_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          owner_user_id: string
          permission_level?: string
          shared_with_user_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          owner_user_id?: string
          permission_level?: string
          shared_with_user_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendar_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_tokens: {
        Row: {
          access_token: string
          created_at: string | null
          expires_at: string
          google_email: string | null
          id: string
          last_sync_at: string | null
          needs_reconnect: boolean
          next_sync_token: string | null
          refresh_token: string
          sync_error: string | null
          sync_status: string | null
          updated_at: string | null
          user_id: string
          watch_channel_id: string | null
          watch_expires_at: string | null
          watch_resource_id: string | null
        }
        Insert: {
          access_token: string
          created_at?: string | null
          expires_at: string
          google_email?: string | null
          id?: string
          last_sync_at?: string | null
          needs_reconnect?: boolean
          next_sync_token?: string | null
          refresh_token: string
          sync_error?: string | null
          sync_status?: string | null
          updated_at?: string | null
          user_id: string
          watch_channel_id?: string | null
          watch_expires_at?: string | null
          watch_resource_id?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string | null
          expires_at?: string
          google_email?: string | null
          id?: string
          last_sync_at?: string | null
          needs_reconnect?: boolean
          next_sync_token?: string | null
          refresh_token?: string
          sync_error?: string | null
          sync_status?: string | null
          updated_at?: string | null
          user_id?: string
          watch_channel_id?: string | null
          watch_expires_at?: string | null
          watch_resource_id?: string | null
        }
        Relationships: []
      }
      call_logs: {
        Row: {
          caller_resolution: string | null
          caller_user_id: string
          client_id: string | null
          created_at: string
          duration: number | null
          from_number: string | null
          id: string
          lead_id: string | null
          notes: string | null
          provider: string | null
          provider_call_id: string | null
          recording_duration: number | null
          recording_path: string | null
          recording_url: string | null
          status: string
          tenant_id: string
          to_number: string
          updated_at: string
        }
        Insert: {
          caller_resolution?: string | null
          caller_user_id: string
          client_id?: string | null
          created_at?: string
          duration?: number | null
          from_number?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          provider?: string | null
          provider_call_id?: string | null
          recording_duration?: number | null
          recording_path?: string | null
          recording_url?: string | null
          status?: string
          tenant_id: string
          to_number: string
          updated_at?: string
        }
        Update: {
          caller_resolution?: string | null
          caller_user_id?: string
          client_id?: string | null
          created_at?: string
          duration?: number | null
          from_number?: string | null
          id?: string
          lead_id?: string | null
          notes?: string | null
          provider?: string | null
          provider_call_id?: string | null
          recording_duration?: number | null
          recording_path?: string | null
          recording_url?: string | null
          status?: string
          tenant_id?: string
          to_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_logs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          ad_account_id: string | null
          alert_type: string
          campaign_id: string
          campaign_name: string | null
          client_id: string | null
          created_at: string
          details: Json | null
          id: string
          notified_at: string | null
          resolved_at: string | null
          severity: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          ad_account_id?: string | null
          alert_type: string
          campaign_id: string
          campaign_name?: string | null
          client_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          notified_at?: string | null
          resolved_at?: string | null
          severity?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          ad_account_id?: string | null
          alert_type?: string
          campaign_id?: string
          campaign_name?: string | null
          client_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          notified_at?: string | null
          resolved_at?: string | null
          severity?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      campaign_pulse_overrides: {
        Row: {
          algorithm_flags: Json
          algorithm_metrics: Json
          algorithm_status: string
          cleared_at: string | null
          cleared_by: string | null
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          override_status: string
          reason: string
          snapshot_calculated_at: string | null
          tenant_id: string
        }
        Insert: {
          algorithm_flags?: Json
          algorithm_metrics?: Json
          algorithm_status: string
          cleared_at?: string | null
          cleared_by?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          override_status: string
          reason: string
          snapshot_calculated_at?: string | null
          tenant_id: string
        }
        Update: {
          algorithm_flags?: Json
          algorithm_metrics?: Json
          algorithm_status?: string
          cleared_at?: string | null
          cleared_by?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          override_status?: string
          reason?: string
          snapshot_calculated_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_pulse_overrides_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_pulse_overrides_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_pulse_refresh_claims: {
        Row: {
          claim_count: number
          last_claimed_at: string
          last_claimed_by: string | null
          tenant_id: string
        }
        Insert: {
          claim_count?: number
          last_claimed_at?: string
          last_claimed_by?: string | null
          tenant_id: string
        }
        Update: {
          claim_count?: number
          last_claimed_at?: string
          last_claimed_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_pulse_refresh_claims_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_pulse_snapshots: {
        Row: {
          agency_id: string | null
          calculated_at: string
          campaign_breakdown: Json
          campaign_goal_mode: string
          client_id: string
          cpl_7d: number | null
          cpl_change_pct: number | null
          data_fresh_through: string | null
          ecommerce_goal_status: string | null
          ecommerce_spend_7d: number
          flags: Json
          id: string
          is_ecommerce: boolean
          last_client_call_at: string | null
          last_client_call_by: string | null
          last_meta_change_actor: string | null
          last_meta_change_at: string | null
          last_meta_change_object: string | null
          last_meta_change_type: string | null
          lead_goal_status: string | null
          lead_spend_7d: number
          leads_7d: number
          meta_change_availability: string | null
          purchases_7d: number
          revenue_7d: number
          roas_7d: number | null
          roas_change_pct: number | null
          source: string
          spend_7d: number
          status: string
          tenant_id: string
        }
        Insert: {
          agency_id?: string | null
          calculated_at?: string
          campaign_breakdown?: Json
          campaign_goal_mode?: string
          client_id: string
          cpl_7d?: number | null
          cpl_change_pct?: number | null
          data_fresh_through?: string | null
          ecommerce_goal_status?: string | null
          ecommerce_spend_7d?: number
          flags?: Json
          id?: string
          is_ecommerce?: boolean
          last_client_call_at?: string | null
          last_client_call_by?: string | null
          last_meta_change_actor?: string | null
          last_meta_change_at?: string | null
          last_meta_change_object?: string | null
          last_meta_change_type?: string | null
          lead_goal_status?: string | null
          lead_spend_7d?: number
          leads_7d?: number
          meta_change_availability?: string | null
          purchases_7d?: number
          revenue_7d?: number
          roas_7d?: number | null
          roas_change_pct?: number | null
          source?: string
          spend_7d?: number
          status: string
          tenant_id: string
        }
        Update: {
          agency_id?: string | null
          calculated_at?: string
          campaign_breakdown?: Json
          campaign_goal_mode?: string
          client_id?: string
          cpl_7d?: number | null
          cpl_change_pct?: number | null
          data_fresh_through?: string | null
          ecommerce_goal_status?: string | null
          ecommerce_spend_7d?: number
          flags?: Json
          id?: string
          is_ecommerce?: boolean
          last_client_call_at?: string | null
          last_client_call_by?: string | null
          last_meta_change_actor?: string | null
          last_meta_change_at?: string | null
          last_meta_change_object?: string | null
          last_meta_change_type?: string | null
          lead_goal_status?: string | null
          lead_spend_7d?: number
          leads_7d?: number
          meta_change_availability?: string | null
          purchases_7d?: number
          revenue_7d?: number
          roas_7d?: number | null
          roas_change_pct?: number | null
          source?: string
          spend_7d?: number
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_pulse_snapshots_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_pulse_snapshots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_pulse_snapshots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_schedules: {
        Row: {
          action: string
          approved_at: string | null
          approved_by: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          cron_expression: string | null
          enabled: boolean
          entity_id: string
          entity_type: string
          id: string
          last_run_at: string | null
          last_run_error: string | null
          last_run_status: string | null
          next_run_at: string | null
          notes: string | null
          run_at: string | null
          tenant_id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          action: string
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          cron_expression?: string | null
          enabled?: boolean
          entity_id: string
          entity_type: string
          id?: string
          last_run_at?: string | null
          last_run_error?: string | null
          last_run_status?: string | null
          next_run_at?: string | null
          notes?: string | null
          run_at?: string | null
          tenant_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          action?: string
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          cron_expression?: string | null
          enabled?: boolean
          entity_id?: string
          entity_type?: string
          id?: string
          last_run_at?: string | null
          last_run_error?: string | null
          last_run_status?: string | null
          next_run_at?: string | null
          notes?: string | null
          run_at?: string | null
          tenant_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      campaigner_agencies: {
        Row: {
          agency_id: string
          campaigner_id: string
          created_at: string
          id: string
        }
        Insert: {
          agency_id: string
          campaigner_id: string
          created_at?: string
          id?: string
        }
        Update: {
          agency_id?: string
          campaigner_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigner_agencies_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigner_agencies_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigners: {
        Row: {
          active: boolean
          created_at: string
          email: string | null
          folder_link: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          role: string[] | null
          tenant_id: string
          updated_at: string
          whatsapp_group_id: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          email?: string | null
          folder_link?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          role?: string[] | null
          tenant_id: string
          updated_at?: string
          whatsapp_group_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string | null
          folder_link?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          role?: string[] | null
          tenant_id?: string
          updated_at?: string
          whatsapp_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_access_policies: {
        Row: {
          agent_id: string
          allowed_group_ids: string[]
          created_at: string
          deny_message_he: string | null
          id: string
          open_member_groups: boolean
          private_phones: Json
          require_direct_address: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agent_id: string
          allowed_group_ids?: string[]
          created_at?: string
          deny_message_he?: string | null
          id?: string
          open_member_groups?: boolean
          private_phones?: Json
          require_direct_address?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agent_id?: string
          allowed_group_ids?: string[]
          created_at?: string
          deny_message_he?: string | null
          id?: string
          open_member_groups?: boolean
          private_phones?: Json
          require_direct_address?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_access_policies_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_access_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_automation_settings: {
        Row: {
          automation_key: string
          config: Json
          enabled: boolean
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          automation_key: string
          config?: Json
          enabled?: boolean
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          automation_key?: string
          config?: Json
          enabled?: boolean
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_automation_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_brain_connections: {
        Row: {
          base_url: string | null
          created_at: string
          created_by: string | null
          id: string
          key_last4: string | null
          kind: string
          model: string | null
          name: string
          profile: Json
          provider_preset: string | null
          secret_id: string | null
          settings: Json
          slug: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          base_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key_last4?: string | null
          kind: string
          model?: string | null
          name: string
          profile?: Json
          provider_preset?: string | null
          secret_id?: string | null
          settings?: Json
          slug: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          base_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key_last4?: string | null
          kind?: string
          model?: string | null
          name?: string
          profile?: Json
          provider_preset?: string | null
          secret_id?: string | null
          settings?: Json
          slug?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_brain_connections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_brain_home_tenants: {
        Row: {
          created_at: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_brain_home_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_brain_key_shares: {
        Row: {
          builtin_slug: string
          created_at: string
          granted_by: string | null
          id: string
          source_tenant_id: string
          target_tenant_id: string
        }
        Insert: {
          builtin_slug: string
          created_at?: string
          granted_by?: string | null
          id?: string
          source_tenant_id: string
          target_tenant_id: string
        }
        Update: {
          builtin_slug?: string
          created_at?: string
          granted_by?: string | null
          id?: string
          source_tenant_id?: string
          target_tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_brain_key_shares_source_tenant_id_fkey"
            columns: ["source_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_brain_key_shares_target_tenant_id_fkey"
            columns: ["target_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_caller_policies: {
        Row: {
          allowed_topics: string[]
          caller_kind: string
          forbidden_topics: string[]
          instructions: string
          may_book_meeting: boolean
          may_take_message: boolean
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          allowed_topics?: string[]
          caller_kind: string
          forbidden_topics?: string[]
          instructions?: string
          may_book_meeting?: boolean
          may_take_message?: boolean
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allowed_topics?: string[]
          caller_kind?: string
          forbidden_topics?: string[]
          instructions?: string
          may_book_meeting?: boolean
          may_take_message?: boolean
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_caller_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_chat_thread_reviews: {
        Row: {
          cost_usd: number | null
          last_reviewed_message_id: string
          model: string | null
          reviewed_at: string
          tenant_id: string
          thread_key: string
          verdict: Json
        }
        Insert: {
          cost_usd?: number | null
          last_reviewed_message_id: string
          model?: string | null
          reviewed_at?: string
          tenant_id: string
          thread_key: string
          verdict: Json
        }
        Update: {
          cost_usd?: number | null
          last_reviewed_message_id?: string
          model?: string | null
          reviewed_at?: string
          tenant_id?: string
          thread_key?: string
          verdict?: Json
        }
        Relationships: [
          {
            foreignKeyName: "carmen_chat_thread_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_client_group_access: {
        Row: {
          agency_id: string | null
          allow_assigned_campaigners: boolean
          allow_client_contacts: boolean
          answer_client_reports: boolean
          client_id: string
          created_at: string
          id: string
          info_boundary: string
          tenant_id: string
          updated_at: string
          whatsapp_group_id: string
        }
        Insert: {
          agency_id?: string | null
          allow_assigned_campaigners?: boolean
          allow_client_contacts?: boolean
          answer_client_reports?: boolean
          client_id: string
          created_at?: string
          id?: string
          info_boundary?: string
          tenant_id: string
          updated_at?: string
          whatsapp_group_id: string
        }
        Update: {
          agency_id?: string | null
          allow_assigned_campaigners?: boolean
          allow_client_contacts?: boolean
          answer_client_reports?: boolean
          client_id?: string
          created_at?: string
          id?: string
          info_boundary?: string
          tenant_id?: string
          updated_at?: string
          whatsapp_group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_client_group_access_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_client_group_access_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_client_group_access_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_client_group_access_whatsapp_group_id_fkey"
            columns: ["whatsapp_group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_command_center_access: {
        Row: {
          agent_id: string
          brain_access: Json | null
          campaigner_id: string | null
          created_at: string
          dev_escalation_tier: string | null
          enabled: boolean
          id: string
          sensitive_screenshots: boolean
          surfaces: string[]
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          agent_id: string
          brain_access?: Json | null
          campaigner_id?: string | null
          created_at?: string
          dev_escalation_tier?: string | null
          enabled?: boolean
          id?: string
          sensitive_screenshots?: boolean
          surfaces?: string[]
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          agent_id?: string
          brain_access?: Json | null
          campaigner_id?: string | null
          created_at?: string
          dev_escalation_tier?: string | null
          enabled?: boolean
          id?: string
          sensitive_screenshots?: boolean
          surfaces?: string[]
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_command_center_access_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_command_center_access_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_command_center_access_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_device_actions: {
        Row: {
          arguments: Json
          claimed_at: string | null
          completed_at: string | null
          consumed_at: string | null
          conversation_id: string | null
          created_at: string
          decision: string | null
          expires_at: string
          id: string
          observed_origin: string | null
          observed_path: string | null
          result: Json | null
          run_id: string
          status: string
          tenant_id: string
          tool: string
          user_id: string
        }
        Insert: {
          arguments?: Json
          claimed_at?: string | null
          completed_at?: string | null
          consumed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          decision?: string | null
          expires_at: string
          id?: string
          observed_origin?: string | null
          observed_path?: string | null
          result?: Json | null
          run_id: string
          status?: string
          tenant_id: string
          tool: string
          user_id: string
        }
        Update: {
          arguments?: Json
          claimed_at?: string | null
          completed_at?: string | null
          consumed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          decision?: string | null
          expires_at?: string
          id?: string
          observed_origin?: string | null
          observed_path?: string | null
          result?: Json | null
          run_id?: string
          status?: string
          tenant_id?: string
          tool?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_device_actions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_device_actions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_device_trusted_sites: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          origin: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          origin: string
          tenant_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          origin?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_device_trusted_sites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_device_trusted_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_finding_counters: {
        Row: {
          last_code: number
          tenant_id: string
        }
        Insert: {
          last_code?: number
          tenant_id: string
        }
        Update: {
          last_code?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_finding_counters_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_finding_deliveries: {
        Row: {
          attempted_at: string | null
          channel: string
          created_at: string
          error: string | null
          finding_id: string
          id: string
          level: number
          message_key: string | null
          not_before: string
          provider_message_id: string | null
          recipient_key: string
          recipient_name: string | null
          recipient_phone: string | null
          recipient_user_id: string | null
          round_id: string | null
          slot: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          attempted_at?: string | null
          channel: string
          created_at?: string
          error?: string | null
          finding_id: string
          id?: string
          level: number
          message_key?: string | null
          not_before?: string
          provider_message_id?: string | null
          recipient_key: string
          recipient_name?: string | null
          recipient_phone?: string | null
          recipient_user_id?: string | null
          round_id?: string | null
          slot: string
          status: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attempted_at?: string | null
          channel?: string
          created_at?: string
          error?: string | null
          finding_id?: string
          id?: string
          level?: number
          message_key?: string | null
          not_before?: string
          provider_message_id?: string | null
          recipient_key?: string
          recipient_name?: string | null
          recipient_phone?: string | null
          recipient_user_id?: string | null
          round_id?: string | null
          slot?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_finding_deliveries_tenant_id_finding_id_fkey"
            columns: ["tenant_id", "finding_id"]
            isOneToOne: false
            referencedRelation: "carmen_findings"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "carmen_finding_deliveries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_finding_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          details: Json
          event: string
          finding_id: string
          id: string
          level: number | null
          note: string | null
          tenant_id: string
        }
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          details?: Json
          event: string
          finding_id: string
          id?: string
          level?: number | null
          note?: string | null
          tenant_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          details?: Json
          event?: string
          finding_id?: string
          id?: string
          level?: number | null
          note?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_finding_events_tenant_id_finding_id_fkey"
            columns: ["tenant_id", "finding_id"]
            isOneToOne: false
            referencedRelation: "carmen_findings"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "carmen_finding_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_findings: {
        Row: {
          agency_id: string | null
          client_id: string | null
          collector: string
          created_at: string
          detector_version: string
          escalation_level: number | null
          evidence: Json
          feedback: string | null
          fingerprint: string
          first_seen_at: string
          id: string
          kind: string
          ladder_started_at: string | null
          last_seen_at: string
          missed_runs: number
          next_action_at: string | null
          occurrence_count: number
          owner_user_id: string | null
          planned_actions: Json
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          round_id: string | null
          routed_at: string | null
          severity: string
          short_code: number
          source_event_at: string
          status: string
          summary_he: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          client_id?: string | null
          collector: string
          created_at?: string
          detector_version?: string
          escalation_level?: number | null
          evidence?: Json
          feedback?: string | null
          fingerprint: string
          first_seen_at?: string
          id?: string
          kind: string
          ladder_started_at?: string | null
          last_seen_at?: string
          missed_runs?: number
          next_action_at?: string | null
          occurrence_count?: number
          owner_user_id?: string | null
          planned_actions?: Json
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          round_id?: string | null
          routed_at?: string | null
          severity?: string
          short_code: number
          source_event_at: string
          status?: string
          summary_he: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          client_id?: string | null
          collector?: string
          created_at?: string
          detector_version?: string
          escalation_level?: number | null
          evidence?: Json
          feedback?: string | null
          fingerprint?: string
          first_seen_at?: string
          id?: string
          kind?: string
          ladder_started_at?: string | null
          last_seen_at?: string
          missed_runs?: number
          next_action_at?: string | null
          occurrence_count?: number
          owner_user_id?: string | null
          planned_actions?: Json
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          round_id?: string | null
          routed_at?: string | null
          severity?: string
          short_code?: number
          source_event_at?: string
          status?: string
          summary_he?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_findings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_findings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_findings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_mcp_dispatches: {
        Row: {
          context: string | null
          conversation_id: string | null
          created_at: string
          error: string | null
          id: string
          request_text: string
          status: string
          tenant_id: string | null
          tool: string
          tools_used: string[] | null
        }
        Insert: {
          context?: string | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          request_text: string
          status?: string
          tenant_id?: string | null
          tool?: string
          tools_used?: string[] | null
        }
        Update: {
          context?: string | null
          conversation_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          request_text?: string
          status?: string
          tenant_id?: string | null
          tool?: string
          tools_used?: string[] | null
        }
        Relationships: []
      }
      carmen_memory_episodes: {
        Row: {
          access_count: number
          created_at: string
          id: string
          importance: number
          last_accessed_at: string
          participants: Json | null
          ref_date: string
          retention_score: number
          session_ref: string | null
          source_ids: string[] | null
          source_table: string | null
          summary: string
          summary_embedding: string | null
          tenant_id: string
          topic: string | null
          topic_tags: string[] | null
          updated_at: string
        }
        Insert: {
          access_count?: number
          created_at?: string
          id?: string
          importance?: number
          last_accessed_at?: string
          participants?: Json | null
          ref_date?: string
          retention_score?: number
          session_ref?: string | null
          source_ids?: string[] | null
          source_table?: string | null
          summary: string
          summary_embedding?: string | null
          tenant_id: string
          topic?: string | null
          topic_tags?: string[] | null
          updated_at?: string
        }
        Update: {
          access_count?: number
          created_at?: string
          id?: string
          importance?: number
          last_accessed_at?: string
          participants?: Json | null
          ref_date?: string
          retention_score?: number
          session_ref?: string | null
          source_ids?: string[] | null
          source_table?: string | null
          summary?: string
          summary_embedding?: string | null
          tenant_id?: string
          topic?: string | null
          topic_tags?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      carmen_memory_outbox: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          error: string | null
          id: number
          op: string
          payload: Json
          processed_at: string | null
          retry_count: number
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          error?: string | null
          id?: number
          op: string
          payload?: Json
          processed_at?: string | null
          retry_count?: number
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          error?: string | null
          id?: number
          op?: string
          payload?: Json
          processed_at?: string | null
          retry_count?: number
          tenant_id?: string | null
        }
        Relationships: []
      }
      carmen_memory_pointers: {
        Row: {
          category: string
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          importance: number
          metadata: Json
          path: string
          ref_date: string | null
          subcategory: string | null
          summary: string | null
          summary_embedding: string | null
          tenant_id: string
          title: string
          updated_at: string
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          category: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          importance?: number
          metadata?: Json
          path: string
          ref_date?: string | null
          subcategory?: string | null
          summary?: string | null
          summary_embedding?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          importance?: number
          metadata?: Json
          path?: string
          ref_date?: string | null
          subcategory?: string | null
          summary?: string | null
          summary_embedding?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      carmen_persona_choices: {
        Row: {
          custom_display_name: string | null
          persona_key: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          custom_display_name?: string | null
          persona_key: string
          tenant_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          custom_display_name?: string | null
          persona_key?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_persona_choices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_persona_image_runs: {
        Row: {
          created_at: string
          id: string
          kind: string
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_persona_image_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_personas: {
        Row: {
          builtin_key: string | null
          call_words: string[]
          created_at: string
          display_name: string
          id: string
          image_path: string | null
          intro_line: string | null
          look: string
          mood: string | null
          owner_user_id: string | null
          personality: string | null
          skin_paths: Json
          soul: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          writing_style: string | null
        }
        Insert: {
          builtin_key?: string | null
          call_words?: string[]
          created_at?: string
          display_name: string
          id?: string
          image_path?: string | null
          intro_line?: string | null
          look?: string
          mood?: string | null
          owner_user_id?: string | null
          personality?: string | null
          skin_paths?: Json
          soul?: string | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          writing_style?: string | null
        }
        Update: {
          builtin_key?: string | null
          call_words?: string[]
          created_at?: string
          display_name?: string
          id?: string
          image_path?: string | null
          intro_line?: string | null
          look?: string
          mood?: string | null
          owner_user_id?: string | null
          personality?: string | null
          skin_paths?: Json
          soul?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          writing_style?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_personas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_phone_calls: {
        Row: {
          caller_kind: string
          caller_name: string | null
          caller_phone: string | null
          campaigner_id: string | null
          client_ids: string[]
          direction: string
          elevenlabs_conversation_id: string | null
          ended_at: string | null
          id: string
          line_id: string | null
          messages: Json
          started_at: string
          summary: string | null
          summary_sent_at: string | null
          tenant_id: string
          transcript: Json | null
        }
        Insert: {
          caller_kind: string
          caller_name?: string | null
          caller_phone?: string | null
          campaigner_id?: string | null
          client_ids?: string[]
          direction?: string
          elevenlabs_conversation_id?: string | null
          ended_at?: string | null
          id?: string
          line_id?: string | null
          messages?: Json
          started_at?: string
          summary?: string | null
          summary_sent_at?: string | null
          tenant_id: string
          transcript?: Json | null
        }
        Update: {
          caller_kind?: string
          caller_name?: string | null
          caller_phone?: string | null
          campaigner_id?: string | null
          client_ids?: string[]
          direction?: string
          elevenlabs_conversation_id?: string | null
          ended_at?: string | null
          id?: string
          line_id?: string | null
          messages?: Json
          started_at?: string
          summary?: string | null
          summary_sent_at?: string | null
          tenant_id?: string
          transcript?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_phone_calls_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_phone_calls_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "carmen_phone_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_phone_calls_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_phone_lines: {
        Row: {
          active: boolean
          created_at: string
          id: string
          label: string | null
          match_key: string | null
          phone_number: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string | null
          match_key?: string | null
          phone_number: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string | null
          match_key?: string | null
          phone_number?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_phone_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_project_focus: {
        Row: {
          chat_key: string
          route_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          chat_key: string
          route_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          chat_key?: string
          route_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_project_focus_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_project_focus_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_project_requests: {
        Row: {
          channel: string
          conversation_id: string
          created_at: string
          error: string | null
          fallback_at: string | null
          group_request_id: string | null
          id: string
          kind: string
          last_reply_at: string | null
          parked_prompt: string | null
          reply_whatsapp: Json | null
          route_id: string
          status: string
          summary_job: Json | null
          tenant_id: string
          user_id: string
          watch: Json | null
        }
        Insert: {
          channel: string
          conversation_id: string
          created_at?: string
          error?: string | null
          fallback_at?: string | null
          group_request_id?: string | null
          id?: string
          kind?: string
          last_reply_at?: string | null
          parked_prompt?: string | null
          reply_whatsapp?: Json | null
          route_id: string
          status?: string
          summary_job?: Json | null
          tenant_id: string
          user_id: string
          watch?: Json | null
        }
        Update: {
          channel?: string
          conversation_id?: string
          created_at?: string
          error?: string | null
          fallback_at?: string | null
          group_request_id?: string | null
          id?: string
          kind?: string
          last_reply_at?: string | null
          parked_prompt?: string | null
          reply_whatsapp?: Json | null
          route_id?: string
          status?: string
          summary_job?: Json | null
          tenant_id?: string
          user_id?: string
          watch?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_project_requests_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_project_requests_group_request_id_fkey"
            columns: ["group_request_id"]
            isOneToOne: false
            referencedRelation: "claude_group_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_project_requests_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_project_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_project_routes: {
        Row: {
          active: boolean
          aliases: string[]
          allowed_groups: string[]
          allowed_phones: string[]
          claude_project_id: string | null
          cloud_session_id: string
          created_at: string
          description: string | null
          emoji: string | null
          engine: string
          grok_webhook_auth: string | null
          grok_webhook_secret_id: string | null
          grok_webhook_secret_last4: string | null
          grok_webhook_signature_header: string | null
          grok_webhook_url: string | null
          id: string
          is_default: boolean
          label: string
          owner_user_id: string
          purpose: string
          session_failed_at: string | null
          tenant_id: string
          trigger_word: string
          updated_at: string
          voice: string | null
        }
        Insert: {
          active?: boolean
          aliases?: string[]
          allowed_groups?: string[]
          allowed_phones?: string[]
          claude_project_id?: string | null
          cloud_session_id: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          engine?: string
          grok_webhook_auth?: string | null
          grok_webhook_secret_id?: string | null
          grok_webhook_secret_last4?: string | null
          grok_webhook_signature_header?: string | null
          grok_webhook_url?: string | null
          id?: string
          is_default?: boolean
          label: string
          owner_user_id?: string
          purpose?: string
          session_failed_at?: string | null
          tenant_id: string
          trigger_word: string
          updated_at?: string
          voice?: string | null
        }
        Update: {
          active?: boolean
          aliases?: string[]
          allowed_groups?: string[]
          allowed_phones?: string[]
          claude_project_id?: string | null
          cloud_session_id?: string
          created_at?: string
          description?: string | null
          emoji?: string | null
          engine?: string
          grok_webhook_auth?: string | null
          grok_webhook_secret_id?: string | null
          grok_webhook_secret_last4?: string | null
          grok_webhook_signature_header?: string | null
          grok_webhook_url?: string | null
          id?: string
          is_default?: boolean
          label?: string
          owner_user_id?: string
          purpose?: string
          session_failed_at?: string | null
          tenant_id?: string
          trigger_word?: string
          updated_at?: string
          voice?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_project_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_pronunciations: {
        Row: {
          created_at: string
          id: string
          spoken: string
          tenant_id: string
          term: string
          term_key: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          spoken: string
          tenant_id: string
          term: string
          term_key?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          spoken?: string
          tenant_id?: string
          term?: string
          term_key?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_pronunciations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_report_recipients: {
        Row: {
          created_at: string
          id: string
          label: string | null
          phone: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          phone?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          phone?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_report_recipients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_report_recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_round_state: {
        Row: {
          collector: string
          first_run_at: string
          last_error: string | null
          last_run_at: string | null
          last_slot: string | null
          locked_until: string | null
          tenant_id: string
          updated_at: string
          watermark: Json | null
        }
        Insert: {
          collector: string
          first_run_at?: string
          last_error?: string | null
          last_run_at?: string | null
          last_slot?: string | null
          locked_until?: string | null
          tenant_id: string
          updated_at?: string
          watermark?: Json | null
        }
        Update: {
          collector?: string
          first_run_at?: string
          last_error?: string | null
          last_run_at?: string | null
          last_slot?: string | null
          locked_until?: string | null
          tenant_id?: string
          updated_at?: string
          watermark?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_round_state_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_run_cancellations: {
        Row: {
          created_at: string
          run_id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          run_id: string
          tenant_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          run_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_run_cancellations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_shared_memory: {
        Row: {
          content: string
          created_at: string
          expires_at: string | null
          id: string
          key: string
          scope: string
          source_label: string
          source_route_id: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          expires_at?: string | null
          id?: string
          key: string
          scope: string
          source_label: string
          source_route_id?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          key?: string
          scope?: string
          source_label?: string
          source_route_id?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_shared_memory_source_route_id_fkey"
            columns: ["source_route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_shared_memory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_user_choices: {
        Row: {
          brain_slug: string | null
          grok_webhook_auth: string | null
          grok_webhook_secret_id: string | null
          grok_webhook_secret_last4: string | null
          grok_webhook_signature_header: string | null
          grok_webhook_url: string | null
          tenant_id: string
          updated_at: string
          user_id: string
          voice: string | null
          whatsapp_project_engine: string | null
        }
        Insert: {
          brain_slug?: string | null
          grok_webhook_auth?: string | null
          grok_webhook_secret_id?: string | null
          grok_webhook_secret_last4?: string | null
          grok_webhook_signature_header?: string | null
          grok_webhook_url?: string | null
          tenant_id: string
          updated_at?: string
          user_id?: string
          voice?: string | null
          whatsapp_project_engine?: string | null
        }
        Update: {
          brain_slug?: string | null
          grok_webhook_auth?: string | null
          grok_webhook_secret_id?: string | null
          grok_webhook_secret_last4?: string | null
          grok_webhook_signature_header?: string | null
          grok_webhook_url?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
          voice?: string | null
          whatsapp_project_engine?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_user_choices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_whatsapp_identities: {
        Row: {
          allowed_group_ids: string[] | null
          approved_at: string | null
          approved_by: string | null
          client_id: string | null
          created_at: string
          dev_escalation_tier: string | null
          display_name: string | null
          entity_id: string
          entity_type: string
          escalation_agents: string[]
          id: string
          phone: string
          relationship_note: string | null
          role_title: string | null
          scope_mode: string
          status: string
          surfaces: string[]
          tenant_id: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          allowed_group_ids?: string[] | null
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          created_at?: string
          dev_escalation_tier?: string | null
          display_name?: string | null
          entity_id: string
          entity_type: string
          escalation_agents?: string[]
          id?: string
          phone: string
          relationship_note?: string | null
          role_title?: string | null
          scope_mode?: string
          status?: string
          surfaces?: string[]
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          allowed_group_ids?: string[] | null
          approved_at?: string | null
          approved_by?: string | null
          client_id?: string | null
          created_at?: string
          dev_escalation_tier?: string | null
          display_name?: string | null
          entity_id?: string
          entity_type?: string
          escalation_agents?: string[]
          id?: string
          phone?: string
          relationship_note?: string | null
          role_title?: string | null
          scope_mode?: string
          status?: string
          surfaces?: string[]
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_whatsapp_identities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_whatsapp_identities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_whatsapp_identity_candidates: {
        Row: {
          created_at: string
          group_chat_id: string
          group_id: string | null
          id: string
          last_prompted_at: string | null
          phone: string | null
          self_reported_identity: string | null
          status: string
          tenant_id: string
          updated_at: string
          whatsapp_lid: string | null
          whatsapp_name: string | null
        }
        Insert: {
          created_at?: string
          group_chat_id: string
          group_id?: string | null
          id?: string
          last_prompted_at?: string | null
          phone?: string | null
          self_reported_identity?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          whatsapp_lid?: string | null
          whatsapp_name?: string | null
        }
        Update: {
          created_at?: string
          group_chat_id?: string
          group_id?: string | null
          id?: string
          last_prompted_at?: string | null
          phone?: string | null
          self_reported_identity?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          whatsapp_lid?: string | null
          whatsapp_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carmen_whatsapp_identity_candidates_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_whatsapp_identity_candidates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      carmen_whatsapp_sessions: {
        Row: {
          agent_id: string | null
          ai_conversation_id: string | null
          automation_id: string | null
          chat_id: string
          connection_user_id: string | null
          conversation_history: Json | null
          created_at: string | null
          end_keyword: string | null
          ended_at: string | null
          id: string
          integration_id: string | null
          last_message_at: string | null
          open_group: boolean
          phone: string | null
          sender_name: string | null
          started_by_keyword: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          agent_id?: string | null
          ai_conversation_id?: string | null
          automation_id?: string | null
          chat_id: string
          connection_user_id?: string | null
          conversation_history?: Json | null
          created_at?: string | null
          end_keyword?: string | null
          ended_at?: string | null
          id?: string
          integration_id?: string | null
          last_message_at?: string | null
          open_group?: boolean
          phone?: string | null
          sender_name?: string | null
          started_by_keyword?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          agent_id?: string | null
          ai_conversation_id?: string | null
          automation_id?: string | null
          chat_id?: string
          connection_user_id?: string | null
          conversation_history?: Json | null
          created_at?: string | null
          end_keyword?: string | null
          ended_at?: string | null
          id?: string
          integration_id?: string | null
          last_message_at?: string | null
          open_group?: boolean
          phone?: string | null
          sender_name?: string | null
          started_by_keyword?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carmen_whatsapp_sessions_ai_conversation_id_fkey"
            columns: ["ai_conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carmen_whatsapp_sessions_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_contact_tags: {
        Row: {
          client_id: string | null
          created_at: string
          group_id: string | null
          id: string
          lead_id: string | null
          sender_phone: string | null
          tag_id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tag_id: string
          tenant_id: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tag_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_contact_tags_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_contact_tags_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_contact_tags_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_contact_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "chat_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_contact_tags_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          blocked_at: string | null
          blocked_by_user_id: string | null
          channel: string
          client_id: string | null
          connection_user_id: string | null
          created_at: string | null
          direction: string
          group_id: string | null
          id: string
          integration_id: string | null
          is_blocked: boolean
          lead_id: string | null
          message_text: string
          provider: Database["public"]["Enums"]["chat_provider"]
          raw_provider_data: Json | null
          read_at: string | null
          send_kind: string | null
          send_ref: string | null
          sender_name: string | null
          sender_phone: string | null
          sent_by_user_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          blocked_at?: string | null
          blocked_by_user_id?: string | null
          channel?: string
          client_id?: string | null
          connection_user_id?: string | null
          created_at?: string | null
          direction: string
          group_id?: string | null
          id?: string
          integration_id?: string | null
          is_blocked?: boolean
          lead_id?: string | null
          message_text: string
          provider?: Database["public"]["Enums"]["chat_provider"]
          raw_provider_data?: Json | null
          read_at?: string | null
          send_kind?: string | null
          send_ref?: string | null
          sender_name?: string | null
          sender_phone?: string | null
          sent_by_user_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          blocked_at?: string | null
          blocked_by_user_id?: string | null
          channel?: string
          client_id?: string | null
          connection_user_id?: string | null
          created_at?: string | null
          direction?: string
          group_id?: string | null
          id?: string
          integration_id?: string | null
          is_blocked?: boolean
          lead_id?: string | null
          message_text?: string
          provider?: Database["public"]["Enums"]["chat_provider"]
          raw_provider_data?: Json | null
          read_at?: string | null
          send_kind?: string | null
          send_ref?: string | null
          sender_name?: string | null
          sender_phone?: string | null
          sent_by_user_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_tags_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_carmen_audit: {
        Row: {
          action: string
          actor: string
          created_at: string
          details: Json | null
          id: string
          target: string | null
          tenant_id: string | null
        }
        Insert: {
          action: string
          actor: string
          created_at?: string
          details?: Json | null
          id?: string
          target?: string | null
          tenant_id?: string | null
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          details?: Json | null
          id?: string
          target?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      claude_dispatches: {
        Row: {
          agent_id: string | null
          branch: string | null
          context: string | null
          created_at: string
          id: string
          request_hash: string | null
          request_text: string
          session_url: string | null
          status: string
          tenant_id: string | null
          tool: string
        }
        Insert: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          id?: string
          request_hash?: string | null
          request_text: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool: string
        }
        Update: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          id?: string
          request_hash?: string | null
          request_text?: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool?: string
        }
        Relationships: []
      }
      claude_fire_log: {
        Row: {
          error: string | null
          fired_at: string
          http_status: number | null
          id: string
          latency_ms: number | null
          link_id: string | null
          net_request_id: number | null
          responded_at: string | null
          session_id: string | null
          session_url: string | null
          source: string
          status: string
          tenant_id: string
          text_preview: string
        }
        Insert: {
          error?: string | null
          fired_at?: string
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          link_id?: string | null
          net_request_id?: number | null
          responded_at?: string | null
          session_id?: string | null
          session_url?: string | null
          source: string
          status?: string
          tenant_id: string
          text_preview?: string
        }
        Update: {
          error?: string | null
          fired_at?: string
          http_status?: number | null
          id?: string
          latency_ms?: number | null
          link_id?: string | null
          net_request_id?: number | null
          responded_at?: string | null
          session_id?: string | null
          session_url?: string | null
          source?: string
          status?: string
          tenant_id?: string
          text_preview?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_fire_log_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "tenant_claude_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claude_fire_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_group_chats: {
        Row: {
          created_at: string
          group_chat_id: string
          tenant_id: string
          work_route_id: string | null
        }
        Insert: {
          created_at?: string
          group_chat_id: string
          tenant_id: string
          work_route_id?: string | null
        }
        Update: {
          created_at?: string
          group_chat_id?: string
          tenant_id?: string
          work_route_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claude_group_chats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "claude_group_connections"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "claude_group_chats_work_route_id_fkey"
            columns: ["work_route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_group_connections: {
        Row: {
          active: boolean
          fire_token_secret: string
          fire_url_secret: string
          saved_by: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          fire_token_secret: string
          fire_url_secret: string
          saved_by?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          fire_token_secret?: string
          fire_url_secret?: string
          saved_by?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_group_connections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_group_requests: {
        Row: {
          created_at: string
          expires_at: string
          fire_log_id: string | null
          group_chat_id: string
          hand_offs: number
          id: string
          message: string
          replied_at: string | null
          replies: number
          reply_key_hash: string
          reply_whatsapp: Json
          tenant_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          fire_log_id?: string | null
          group_chat_id: string
          hand_offs?: number
          id?: string
          message: string
          replied_at?: string | null
          replies?: number
          reply_key_hash: string
          reply_whatsapp: Json
          tenant_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          fire_log_id?: string | null
          group_chat_id?: string
          hand_offs?: number
          id?: string
          message?: string
          replied_at?: string | null
          replies?: number
          reply_key_hash?: string
          reply_whatsapp?: Json
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_group_requests_fire_log_id_fkey"
            columns: ["fire_log_id"]
            isOneToOne: false
            referencedRelation: "claude_fire_log"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claude_group_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_send_as_lines: {
        Row: {
          hourly_limit: number
          integration_id: string
          sender_key: string
          sender_user_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          hourly_limit?: number
          integration_id: string
          sender_key: string
          sender_user_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          hourly_limit?: number
          integration_id?: string
          sender_key?: string
          sender_user_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_send_as_lines_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claude_send_as_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_send_as_log: {
        Row: {
          chat_id: string
          content: string
          content_hash: string
          created_at: string
          error: string | null
          files: string[]
          id: string
          integration_id: string
          provider_message_id: string | null
          request_id: number | null
          requested_by: string | null
          sender_key: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          chat_id: string
          content: string
          content_hash: string
          created_at?: string
          error?: string | null
          files?: string[]
          id?: string
          integration_id: string
          provider_message_id?: string | null
          request_id?: number | null
          requested_by?: string | null
          sender_key: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          chat_id?: string
          content?: string
          content_hash?: string
          created_at?: string
          error?: string | null
          files?: string[]
          id?: string
          integration_id?: string
          provider_message_id?: string | null
          request_id?: number | null
          requested_by?: string | null
          sender_key?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_send_as_log_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claude_send_as_log_sender_key_fkey"
            columns: ["sender_key"]
            isOneToOne: false
            referencedRelation: "claude_send_as_lines"
            referencedColumns: ["sender_key"]
          },
          {
            foreignKeyName: "claude_send_as_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_session_messages: {
        Row: {
          claimed_at: string | null
          cloud_session_id: string
          conversation_id: string
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          prompt: string | null
          status: string
          tenant_id: string
          via: string
          worker: string | null
        }
        Insert: {
          claimed_at?: string | null
          cloud_session_id: string
          conversation_id: string
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          prompt?: string | null
          status: string
          tenant_id: string
          via: string
          worker?: string | null
        }
        Update: {
          claimed_at?: string | null
          cloud_session_id?: string
          conversation_id?: string
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          prompt?: string | null
          status?: string
          tenant_id?: string
          via?: string
          worker?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claude_session_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claude_session_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_requests: {
        Row: {
          campaigner_id: string
          client_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          requested_name: string
          status: string
          tenant_id: string
        }
        Insert: {
          campaigner_id: string
          client_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          requested_name: string
          status?: string
          tenant_id: string
        }
        Update: {
          campaigner_id?: string
          client_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          requested_name?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_access_requests_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_access_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_access_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_auto_send_opt_ins: {
        Row: {
          client_id: string
          created_at: string
          enabled: boolean
          id: string
          send_kind: Database["public"]["Enums"]["client_auto_send_kind"]
          target: Database["public"]["Enums"]["client_auto_send_target"]
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          send_kind: Database["public"]["Enums"]["client_auto_send_kind"]
          target: Database["public"]["Enums"]["client_auto_send_target"]
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          send_kind?: Database["public"]["Enums"]["client_auto_send_kind"]
          target?: Database["public"]["Enums"]["client_auto_send_target"]
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_auto_send_opt_ins_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_auto_send_opt_ins_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contacts: {
        Row: {
          client_id: string
          contact_name: string
          created_at: string | null
          email: string | null
          id: string
          is_primary: boolean | null
          phone: string | null
          role: string | null
          tenant_id: string
        }
        Insert: {
          client_id: string
          contact_name: string
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          phone?: string | null
          role?: string | null
          tenant_id: string
        }
        Update: {
          client_id?: string
          contact_name?: string
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          phone?: string | null
          role?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_credentials: {
        Row: {
          client_id: string
          created_at: string
          id: string
          notes: string | null
          password: string | null
          service_name: string
          tenant_id: string
          updated_at: string
          url: string | null
          username: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          password?: string | null
          service_name: string
          tenant_id: string
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          password?: string | null
          service_name?: string
          tenant_id?: string
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_credentials_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_credentials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_group_events: {
        Row: {
          card_entry_id: string | null
          client_id: string
          created_at: string
          happened_at: string
          id: string
          kind: string
          source_ref: string
          status: string
          summary: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          card_entry_id?: string | null
          client_id: string
          created_at?: string
          happened_at: string
          id?: string
          kind: string
          source_ref: string
          status?: string
          summary: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          card_entry_id?: string | null
          client_id?: string
          created_at?: string
          happened_at?: string
          id?: string
          kind?: string
          source_ref?: string
          status?: string
          summary?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_group_events_card_entry_id_fkey"
            columns: ["card_entry_id"]
            isOneToOne: false
            referencedRelation: "client_updates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_group_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_group_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_onboarding: {
        Row: {
          agency_id: string
          campaigner_id: string
          client_id: string
          created_at: string
          due_date: string | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["onboarding_status"]
          tenant_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          agency_id: string
          campaigner_id: string
          client_id: string
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["onboarding_status"]
          tenant_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          campaigner_id?: string
          client_id?: string
          created_at?: string
          due_date?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["onboarding_status"]
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_onboarding_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_onboarding_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_onboarding_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_onboarding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_send_refusals: {
        Row: {
          channel: string
          client_id: string | null
          created_at: string
          enforced: boolean
          function_name: string
          group_id: string | null
          id: string
          lead_id: string | null
          reason: string
          recipient_kind: string
          send_kind: string | null
          send_ref: string | null
          subject_client_id: string | null
          tenant_id: string
        }
        Insert: {
          channel: string
          client_id?: string | null
          created_at?: string
          enforced: boolean
          function_name: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          reason: string
          recipient_kind: string
          send_kind?: string | null
          send_ref?: string | null
          subject_client_id?: string | null
          tenant_id: string
        }
        Update: {
          channel?: string
          client_id?: string | null
          created_at?: string
          enforced?: boolean
          function_name?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          reason?: string
          recipient_kind?: string
          send_kind?: string | null
          send_ref?: string | null
          subject_client_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_send_refusals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_send_refusals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_suppliers: {
        Row: {
          client_id: string
          created_at: string
          id: string
          notes: string | null
          supplier_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          supplier_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_suppliers_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_suppliers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      client_team: {
        Row: {
          allocation_percent: number | null
          campaigner_id: string
          campaigner_payment: number | null
          client_id: string
          created_at: string
          end_date: string | null
          id: string
          notes: string | null
          role_on_account: string | null
          start_date: string | null
        }
        Insert: {
          allocation_percent?: number | null
          campaigner_id: string
          campaigner_payment?: number | null
          client_id: string
          created_at?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          role_on_account?: string | null
          start_date?: string | null
        }
        Update: {
          allocation_percent?: number | null
          campaigner_id?: string
          campaigner_payment?: number | null
          client_id?: string
          created_at?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          role_on_account?: string | null
          start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_team_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_team_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_tenant_financial_data: {
        Row: {
          client_id: string
          created_at: string
          id: string
          monthly_budget: number | null
          notes: string | null
          retainer: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          monthly_budget?: number | null
          notes?: string | null
          retainer?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          monthly_budget?: number | null
          notes?: string | null
          retainer?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tenant_financial_data_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tenant_financial_data_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      client_update_attachments: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          file_name: string
          id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          tenant_id: string
          update_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string
          file_name: string
          id?: string
          mime_type: string
          size_bytes: number
          storage_path: string
          tenant_id: string
          update_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          file_name?: string
          id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          tenant_id?: string
          update_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_update_attachments_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "client_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      client_updates: {
        Row: {
          client_id: string
          content: string
          counts_as_contact: boolean | null
          created_at: string
          id: string
          metadata: Json | null
          source: string
          source_ref: string | null
          tenant_id: string
          update_type: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          client_id: string
          content: string
          counts_as_contact?: boolean | null
          created_at?: string
          id?: string
          metadata?: Json | null
          source?: string
          source_ref?: string | null
          tenant_id: string
          update_type?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          client_id?: string
          content?: string
          counts_as_contact?: boolean | null
          created_at?: string
          id?: string
          metadata?: Json | null
          source?: string
          source_ref?: string | null
          tenant_id?: string
          update_type?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_updates_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_updates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_updates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          active_chat_provider:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          active_flags: Json | null
          agency_id: string
          ahrefs_domain: string | null
          attachments: Json
          contact_name: string | null
          created_at: string
          email: string | null
          end_date: string | null
          folder_link: string | null
          folder_links: Json
          follow_up_campaigner_notified_at: string | null
          follow_up_date: string | null
          follow_up_manager_notified_at: string | null
          ga_property_id: string | null
          google_ads_account_id: string | null
          google_ads_url: string | null
          gsc_site_url: string | null
          health_score: number | null
          id: string
          industry: string | null
          is_ecommerce: boolean | null
          is_seo_client: boolean | null
          manychat_subscriber_id: string | null
          meeting_weekday: number | null
          meta_ads_account_id: string | null
          meta_ads_url: string | null
          monthly_budget: number | null
          monthly_fixed_expense: number | null
          mood_status: Database["public"]["Enums"]["client_mood_status"] | null
          name: string
          notes: string | null
          overall_status: string | null
          phone: string | null
          pulse_no_results_days: number
          responsible_campaigner_id: string | null
          retainer: number | null
          seo_keyword_relevance: Json
          services: Json | null
          start_date: string | null
          status: Database["public"]["Enums"]["client_status"]
          tenant_id: string | null
          tier: string | null
          updated_at: string
          website: string | null
          whatsapp_avatar_url: string | null
          whatsapp_group_id: string | null
        }
        Insert: {
          active_chat_provider?:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          active_flags?: Json | null
          agency_id: string
          ahrefs_domain?: string | null
          attachments?: Json
          contact_name?: string | null
          created_at?: string
          email?: string | null
          end_date?: string | null
          folder_link?: string | null
          folder_links?: Json
          follow_up_campaigner_notified_at?: string | null
          follow_up_date?: string | null
          follow_up_manager_notified_at?: string | null
          ga_property_id?: string | null
          google_ads_account_id?: string | null
          google_ads_url?: string | null
          gsc_site_url?: string | null
          health_score?: number | null
          id?: string
          industry?: string | null
          is_ecommerce?: boolean | null
          is_seo_client?: boolean | null
          manychat_subscriber_id?: string | null
          meeting_weekday?: number | null
          meta_ads_account_id?: string | null
          meta_ads_url?: string | null
          monthly_budget?: number | null
          monthly_fixed_expense?: number | null
          mood_status?: Database["public"]["Enums"]["client_mood_status"] | null
          name: string
          notes?: string | null
          overall_status?: string | null
          phone?: string | null
          pulse_no_results_days?: number
          responsible_campaigner_id?: string | null
          retainer?: number | null
          seo_keyword_relevance?: Json
          services?: Json | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          tenant_id?: string | null
          tier?: string | null
          updated_at?: string
          website?: string | null
          whatsapp_avatar_url?: string | null
          whatsapp_group_id?: string | null
        }
        Update: {
          active_chat_provider?:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          active_flags?: Json | null
          agency_id?: string
          ahrefs_domain?: string | null
          attachments?: Json
          contact_name?: string | null
          created_at?: string
          email?: string | null
          end_date?: string | null
          folder_link?: string | null
          folder_links?: Json
          follow_up_campaigner_notified_at?: string | null
          follow_up_date?: string | null
          follow_up_manager_notified_at?: string | null
          ga_property_id?: string | null
          google_ads_account_id?: string | null
          google_ads_url?: string | null
          gsc_site_url?: string | null
          health_score?: number | null
          id?: string
          industry?: string | null
          is_ecommerce?: boolean | null
          is_seo_client?: boolean | null
          manychat_subscriber_id?: string | null
          meeting_weekday?: number | null
          meta_ads_account_id?: string | null
          meta_ads_url?: string | null
          monthly_budget?: number | null
          monthly_fixed_expense?: number | null
          mood_status?: Database["public"]["Enums"]["client_mood_status"] | null
          name?: string
          notes?: string | null
          overall_status?: string | null
          phone?: string | null
          pulse_no_results_days?: number
          responsible_campaigner_id?: string | null
          retainer?: number | null
          seo_keyword_relevance?: Json
          services?: Json | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          tenant_id?: string | null
          tier?: string | null
          updated_at?: string
          website?: string | null
          whatsapp_avatar_url?: string | null
          whatsapp_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_responsible_campaigner_id_fkey"
            columns: ["responsible_campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_whatsapp_group_id_fkey"
            columns: ["whatsapp_group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_logs: {
        Row: {
          client_id: string
          created_at: string | null
          id: string
          interaction_type: string | null
          note: string | null
          status: string
          tenant_id: string
          updated_by: string | null
        }
        Insert: {
          client_id: string
          created_at?: string | null
          id?: string
          interaction_type?: string | null
          note?: string | null
          status?: string
          tenant_id: string
          updated_by?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string | null
          id?: string
          interaction_type?: string | null
          note?: string | null
          status?: string
          tenant_id?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_dashboards: {
        Row: {
          agency_id: string | null
          client_id: string | null
          created_at: string | null
          dashboard_type: string | null
          id: string
          name: string
          settings: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string | null
          dashboard_type?: string | null
          id?: string
          name: string
          settings?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string | null
          dashboard_type?: string | null
          id?: string
          name?: string
          settings?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_dashboards_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_dashboards_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_fields: {
        Row: {
          config: Json
          created_at: string
          id: string
          is_required: boolean
          is_visible: boolean
          key: string
          name: string
          position: number
          table_id: string
          type: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          key: string
          name: string
          position?: number
          table_id: string
          type: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          key?: string
          name?: string
          position?: number
          table_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_fields_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_records: {
        Row: {
          agency_id: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          data: Json
          id: string
          table_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          table_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          table_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_records_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_records_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_tables: {
        Row: {
          agency_id: string | null
          campaign_active: boolean
          campaign_active_changed_at: string | null
          campaign_active_changed_by: string | null
          campaign_active_changed_via: string | null
          category: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          icon: string | null
          id: string
          integration_settings: Json | null
          integration_type: string | null
          integrations: Json | null
          last_sync_at: string | null
          last_sync_attempt_at: string | null
          last_sync_outcome: Json | null
          name: string
          slug: string
          switched_off_with_client: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          campaign_active?: boolean
          campaign_active_changed_at?: string | null
          campaign_active_changed_by?: string | null
          campaign_active_changed_via?: string | null
          category?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          integration_settings?: Json | null
          integration_type?: string | null
          integrations?: Json | null
          last_sync_at?: string | null
          last_sync_attempt_at?: string | null
          last_sync_outcome?: Json | null
          name: string
          slug: string
          switched_off_with_client?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          campaign_active?: boolean
          campaign_active_changed_at?: string | null
          campaign_active_changed_by?: string | null
          campaign_active_changed_via?: string | null
          category?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          integration_settings?: Json | null
          integration_type?: string | null
          integrations?: Json | null
          last_sync_at?: string | null
          last_sync_attempt_at?: string | null
          last_sync_outcome?: Json | null
          name?: string
          slug?: string
          switched_off_with_client?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_tables_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_tables_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_tables_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cursor_dispatches: {
        Row: {
          agent_id: string | null
          branch: string | null
          context: string | null
          created_at: string
          cursor_agent_id: string | null
          human_task_id: string | null
          id: string
          request_text: string
          session_url: string | null
          status: string
          tenant_id: string | null
          tool: string
        }
        Insert: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          human_task_id?: string | null
          id?: string
          request_text: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool: string
        }
        Update: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          human_task_id?: string | null
          id?: string
          request_text?: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "cursor_dispatches_human_task_id_fkey"
            columns: ["human_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      cursor_handoffs: {
        Row: {
          agent_name: string
          answered_at: string | null
          conversation_id: string
          created_at: string
          cursor_agent_id: string
          id: string
          last_checked_at: string | null
          pr_url: string | null
          reply_session: string
          route_id: string
          run_id: string | null
          status: string
          task: string
          tenant_id: string
        }
        Insert: {
          agent_name?: string
          answered_at?: string | null
          conversation_id: string
          created_at?: string
          cursor_agent_id: string
          id?: string
          last_checked_at?: string | null
          pr_url?: string | null
          reply_session: string
          route_id: string
          run_id?: string | null
          status?: string
          task: string
          tenant_id: string
        }
        Update: {
          agent_name?: string
          answered_at?: string | null
          conversation_id?: string
          created_at?: string
          cursor_agent_id?: string
          id?: string
          last_checked_at?: string | null
          pr_url?: string | null
          reply_session?: string
          route_id?: string
          run_id?: string | null
          status?: string
          task?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cursor_handoffs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cursor_handoffs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cursor_handoffs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cursor_sticky_agents: {
        Row: {
          cursor_agent_id: string
          session_url: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          cursor_agent_id: string
          session_url?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          cursor_agent_id?: string
          session_url?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      cursor_task_sessions: {
        Row: {
          app_env: string | null
          created_at: string
          cursor_agent_id: string
          dev_task_id: string | null
          display_name: string
          human_task_id: string | null
          id: string
          last_seen_at: string
          session_url: string | null
          source_tool: string
          status: string
          task_title: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          app_env?: string | null
          created_at?: string
          cursor_agent_id: string
          dev_task_id?: string | null
          display_name: string
          human_task_id?: string | null
          id?: string
          last_seen_at?: string
          session_url?: string | null
          source_tool: string
          status?: string
          task_title?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          app_env?: string | null
          created_at?: string
          cursor_agent_id?: string
          dev_task_id?: string | null
          display_name?: string
          human_task_id?: string | null
          id?: string
          last_seen_at?: string
          session_url?: string | null
          source_tool?: string
          status?: string
          task_title?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cursor_task_sessions_dev_task_id_fkey"
            columns: ["dev_task_id"]
            isOneToOne: false
            referencedRelation: "dev_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cursor_task_sessions_human_task_id_fkey"
            columns: ["human_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cursor_task_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_fields: {
        Row: {
          created_at: string
          entity_type: string
          field_key: string
          field_label: string
          field_type: string
          id: string
          is_required: boolean
          is_visible: boolean
          options: Json | null
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          entity_type: string
          field_key: string
          field_label: string
          field_type: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          options?: Json | null
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entity_type?: string
          field_key?: string
          field_label?: string
          field_type?: string
          id?: string
          is_required?: boolean
          is_visible?: boolean
          options?: Json | null
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      dashboard_shares: {
        Row: {
          allowed_emails: string[] | null
          created_at: string
          created_by: string
          dashboard_id: string
          id: string
          is_active: boolean
          share_token: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          allowed_emails?: string[] | null
          created_at?: string
          created_by: string
          dashboard_id: string
          id?: string
          is_active?: boolean
          share_token?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          allowed_emails?: string[] | null
          created_at?: string
          created_by?: string
          dashboard_id?: string
          id?: string
          is_active?: boolean
          share_token?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_shares_dashboard_id_fkey"
            columns: ["dashboard_id"]
            isOneToOne: false
            referencedRelation: "crm_dashboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      deleted_facebook_leads: {
        Row: {
          deleted_at: string
          id: string
          leadgen_id: string
          tenant_id: string
        }
        Insert: {
          deleted_at?: string
          id?: string
          leadgen_id: string
          tenant_id: string
        }
        Update: {
          deleted_at?: string
          id?: string
          leadgen_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deleted_facebook_leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_task_events: {
        Row: {
          actor: string | null
          actor_user_id: string | null
          created_at: string
          detail: Json
          dev_task_id: string
          event_type: string
          id: string
          tenant_id: string
        }
        Insert: {
          actor?: string | null
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          dev_task_id: string
          event_type: string
          id?: string
          tenant_id: string
        }
        Update: {
          actor?: string | null
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          dev_task_id?: string
          event_type?: string
          id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_task_events_dev_task_id_fkey"
            columns: ["dev_task_id"]
            isOneToOne: false
            referencedRelation: "dev_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_task_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      dev_tasks: {
        Row: {
          acceptance_criteria: string | null
          affected_areas: string | null
          approved_at: string | null
          approved_by: string | null
          assigned_agent: string
          base_branch: string
          brief: Json
          constraints: string | null
          created_at: string
          current_behavior: string | null
          cursor_session_id: string | null
          cursor_session_url: string | null
          dedup_of: string | null
          dispatch_error: string | null
          dispatched_at: string | null
          environment: string
          expected_behavior: string | null
          goal_id: string | null
          human_task_id: string | null
          id: string
          owner_user_id: string | null
          pr_url: string | null
          priority: string
          problem: string | null
          requested_by: string | null
          requested_by_user_id: string | null
          scope: string | null
          source_conversation_id: string | null
          source_message: string | null
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          acceptance_criteria?: string | null
          affected_areas?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_agent?: string
          base_branch?: string
          brief?: Json
          constraints?: string | null
          created_at?: string
          current_behavior?: string | null
          cursor_session_id?: string | null
          cursor_session_url?: string | null
          dedup_of?: string | null
          dispatch_error?: string | null
          dispatched_at?: string | null
          environment?: string
          expected_behavior?: string | null
          goal_id?: string | null
          human_task_id?: string | null
          id?: string
          owner_user_id?: string | null
          pr_url?: string | null
          priority?: string
          problem?: string | null
          requested_by?: string | null
          requested_by_user_id?: string | null
          scope?: string | null
          source_conversation_id?: string | null
          source_message?: string | null
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          acceptance_criteria?: string | null
          affected_areas?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_agent?: string
          base_branch?: string
          brief?: Json
          constraints?: string | null
          created_at?: string
          current_behavior?: string | null
          cursor_session_id?: string | null
          cursor_session_url?: string | null
          dedup_of?: string | null
          dispatch_error?: string | null
          dispatched_at?: string | null
          environment?: string
          expected_behavior?: string | null
          goal_id?: string | null
          human_task_id?: string | null
          id?: string
          owner_user_id?: string | null
          pr_url?: string | null
          priority?: string
          problem?: string | null
          requested_by?: string | null
          requested_by_user_id?: string | null
          scope?: string | null
          source_conversation_id?: string | null
          source_message?: string | null
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dev_tasks_dedup_of_fkey"
            columns: ["dedup_of"]
            isOneToOne: false
            referencedRelation: "dev_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_tasks_human_task_id_fkey"
            columns: ["human_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dev_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          context: Json | null
          created_at: string | null
          error_message: string
          error_stack: string | null
          id: string
          resolved: boolean | null
          sent_to_agent: boolean | null
          source: string
          tenant_id: string | null
          url: string | null
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string | null
          error_message: string
          error_stack?: string | null
          id?: string
          resolved?: boolean | null
          sent_to_agent?: boolean | null
          source: string
          tenant_id?: string | null
          url?: string | null
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string | null
          error_message?: string
          error_stack?: string | null
          id?: string
          resolved?: boolean | null
          sent_to_agent?: boolean | null
          source?: string
          tenant_id?: string | null
          url?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_payments: {
        Row: {
          amount: number
          created_at: string | null
          expense_id: string
          expense_name: string
          expense_type: string
          id: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_month: string
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          expense_id: string
          expense_name: string
          expense_type: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_month: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          expense_id?: string
          expense_name?: string
          expense_type?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_month?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      finance: {
        Row: {
          agency_id: string
          amount: number
          category: string | null
          client_id: string
          created_at: string
          date: string
          id: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          supplier_id: string | null
          tenant_id: string | null
          type: Database["public"]["Enums"]["finance_type"]
          updated_at: string
        }
        Insert: {
          agency_id: string
          amount: number
          category?: string | null
          client_id: string
          created_at?: string
          date: string
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          supplier_id?: string | null
          tenant_id?: string | null
          type: Database["public"]["Enums"]["finance_type"]
          updated_at?: string
        }
        Update: {
          agency_id?: string
          amount?: number
          category?: string | null
          client_id?: string
          created_at?: string
          date?: string
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          supplier_id?: string | null
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["finance_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      flow_processed_leads: {
        Row: {
          automation_id: string
          facebook_form_id: string | null
          id: string
          leadgen_id: string
          processed_at: string | null
          tenant_id: string
        }
        Insert: {
          automation_id: string
          facebook_form_id?: string | null
          id?: string
          leadgen_id: string
          processed_at?: string | null
          tenant_id: string
        }
        Update: {
          automation_id?: string
          facebook_form_id?: string | null
          id?: string
          leadgen_id?: string
          processed_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flow_processed_leads_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flow_processed_leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      global_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string
        }
        Relationships: []
      }
      gmail_allowed_labels: {
        Row: {
          created_at: string | null
          id: string
          label_id: string
          label_name: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          label_id: string
          label_name: string
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          label_id?: string
          label_name?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_allowed_labels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_blocked_senders: {
        Row: {
          blocked_at: string
          created_at: string
          email_address: string
          id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          blocked_at?: string
          created_at?: string
          email_address: string
          id?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          blocked_at?: string
          created_at?: string
          email_address?: string
          id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_blocked_senders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_categories: {
        Row: {
          color: string
          created_at: string
          gmail_label_id: string | null
          id: string
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          gmail_label_id?: string | null
          id?: string
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          gmail_label_id?: string | null
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_category_rules: {
        Row: {
          category_id: string
          created_at: string
          id: string
          subject_pattern: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          subject_pattern: string
          tenant_id: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          subject_pattern?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_category_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "gmail_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gmail_category_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_message_categories: {
        Row: {
          category_id: string
          created_at: string
          id: string
          message_id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          message_id: string
          tenant_id: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          message_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_message_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "gmail_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gmail_message_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          google_email: string | null
          id: string
          refresh_token: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          created_at?: string
          expires_at: string
          google_email?: string | null
          id?: string
          refresh_token: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          google_email?: string | null
          id?: string
          refresh_token?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gmail_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_actions: {
        Row: {
          action_type: string
          completed_at: string | null
          error: string | null
          goal_id: string
          id: string
          input: Json
          input_hash: string | null
          iteration_id: string | null
          result: Json | null
          started_at: string
          status: string
          step_id: string | null
          tenant_id: string
          tool_name: string | null
        }
        Insert: {
          action_type: string
          completed_at?: string | null
          error?: string | null
          goal_id: string
          id?: string
          input?: Json
          input_hash?: string | null
          iteration_id?: string | null
          result?: Json | null
          started_at?: string
          status?: string
          step_id?: string | null
          tenant_id: string
          tool_name?: string | null
        }
        Update: {
          action_type?: string
          completed_at?: string | null
          error?: string | null
          goal_id?: string
          id?: string
          input?: Json
          input_hash?: string | null
          iteration_id?: string | null
          result?: Json | null
          started_at?: string
          status?: string
          step_id?: string | null
          tenant_id?: string
          tool_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "goal_actions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_actions_iteration_id_fkey"
            columns: ["iteration_id"]
            isOneToOne: false
            referencedRelation: "goal_loop_iterations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_actions_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "goal_plan_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_actions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_blockers: {
        Row: {
          blocker_type: string
          created_at: string
          description: string | null
          goal_id: string
          human_action_required: string | null
          id: string
          requires_human: boolean
          resolved_at: string | null
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          blocker_type?: string
          created_at?: string
          description?: string | null
          goal_id: string
          human_action_required?: string | null
          id?: string
          requires_human?: boolean
          resolved_at?: string | null
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          blocker_type?: string
          created_at?: string
          description?: string | null
          goal_id?: string
          human_action_required?: string | null
          id?: string
          requires_human?: boolean
          resolved_at?: string | null
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_blockers_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_blockers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_brain_requests: {
        Row: {
          action_id: string | null
          callback_token: string | null
          completed_at: string | null
          created_at: string
          cursor_session_id: string | null
          delivered_at: string | null
          error_message: string | null
          goal_id: string
          id: string
          iteration_id: string | null
          prompt_summary: string | null
          request_type: string
          response_json: Json | null
          status: string
          step_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action_id?: string | null
          callback_token?: string | null
          completed_at?: string | null
          created_at?: string
          cursor_session_id?: string | null
          delivered_at?: string | null
          error_message?: string | null
          goal_id: string
          id?: string
          iteration_id?: string | null
          prompt_summary?: string | null
          request_type: string
          response_json?: Json | null
          status?: string
          step_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action_id?: string | null
          callback_token?: string | null
          completed_at?: string | null
          created_at?: string
          cursor_session_id?: string | null
          delivered_at?: string | null
          error_message?: string | null
          goal_id?: string
          id?: string
          iteration_id?: string | null
          prompt_summary?: string | null
          request_type?: string
          response_json?: Json | null
          status?: string
          step_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_brain_requests_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "goal_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_brain_requests_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_brain_requests_iteration_id_fkey"
            columns: ["iteration_id"]
            isOneToOne: false
            referencedRelation: "goal_loop_iterations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_brain_requests_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "goal_plan_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_brain_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_engine_tools: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          goal_id: string | null
          handler_ref: string | null
          id: string
          input_schema: Json
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          goal_id?: string | null
          handler_ref?: string | null
          id?: string
          input_schema?: Json
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          goal_id?: string | null
          handler_ref?: string | null
          id?: string
          input_schema?: Json
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_engine_tools_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_engine_tools_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_events: {
        Row: {
          actor: string | null
          actor_user_id: string | null
          created_at: string
          detail: Json
          event_type: string
          goal_id: string
          id: string
          tenant_id: string
        }
        Insert: {
          actor?: string | null
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          event_type: string
          goal_id: string
          id?: string
          tenant_id: string
        }
        Update: {
          actor?: string | null
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          event_type?: string
          goal_id?: string
          id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_events_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_evidence: {
        Row: {
          content: Json
          created_at: string
          criterion_id: string | null
          evidence_type: string
          goal_id: string
          id: string
          source_action_id: string | null
          tenant_id: string
          verified_at: string
        }
        Insert: {
          content?: Json
          created_at?: string
          criterion_id?: string | null
          evidence_type: string
          goal_id: string
          id?: string
          source_action_id?: string | null
          tenant_id: string
          verified_at?: string
        }
        Update: {
          content?: Json
          created_at?: string
          criterion_id?: string | null
          evidence_type?: string
          goal_id?: string
          id?: string
          source_action_id?: string | null
          tenant_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_evidence_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "goal_success_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_evidence_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_evidence_source_action_id_fkey"
            columns: ["source_action_id"]
            isOneToOne: false
            referencedRelation: "goal_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_loop_iterations: {
        Row: {
          completed_at: string | null
          context_snapshot: Json
          error_message: string | null
          goal_id: string
          id: string
          iteration_number: number
          phase: string
          started_at: string
          status: string
          summary: string | null
          tenant_id: string
        }
        Insert: {
          completed_at?: string | null
          context_snapshot?: Json
          error_message?: string | null
          goal_id: string
          id?: string
          iteration_number: number
          phase: string
          started_at?: string
          status?: string
          summary?: string | null
          tenant_id: string
        }
        Update: {
          completed_at?: string | null
          context_snapshot?: Json
          error_message?: string | null
          goal_id?: string
          id?: string
          iteration_number?: number
          phase?: string
          started_at?: string
          status?: string
          summary?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_loop_iterations_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_loop_iterations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          goal_id: string
          id: string
          owner_id: string | null
          sort_order: number
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          goal_id: string
          id?: string
          owner_id?: string | null
          sort_order?: number
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          goal_id?: string
          id?: string
          owner_id?: string | null
          sort_order?: number
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_milestones_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_milestones_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_model_events: {
        Row: {
          cost_usd: number | null
          created_at: string
          error_class: string | null
          failover_reason: string | null
          goal_id: string | null
          id: string
          iteration_id: string | null
          latency_ms: number | null
          model: string | null
          profile: string
          provider: string | null
          tenant_id: string
          tokens_in: number | null
          tokens_out: number | null
        }
        Insert: {
          cost_usd?: number | null
          created_at?: string
          error_class?: string | null
          failover_reason?: string | null
          goal_id?: string | null
          id?: string
          iteration_id?: string | null
          latency_ms?: number | null
          model?: string | null
          profile: string
          provider?: string | null
          tenant_id: string
          tokens_in?: number | null
          tokens_out?: number | null
        }
        Update: {
          cost_usd?: number | null
          created_at?: string
          error_class?: string | null
          failover_reason?: string | null
          goal_id?: string | null
          id?: string
          iteration_id?: string | null
          latency_ms?: number | null
          model?: string | null
          profile?: string
          provider?: string | null
          tenant_id?: string
          tokens_in?: number | null
          tokens_out?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "goal_model_events_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_model_events_iteration_id_fkey"
            columns: ["iteration_id"]
            isOneToOne: false
            referencedRelation: "goal_loop_iterations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_model_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_orchestrator_brain: {
        Row: {
          created_at: string
          cursor_session_id: string
          cursor_session_url: string | null
          session_source: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          cursor_session_id: string
          cursor_session_url?: string | null
          session_source?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cursor_session_id?: string
          cursor_session_url?: string | null
          session_source?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_orchestrator_brain_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_plan_steps: {
        Row: {
          action_type: string
          completed_at: string | null
          created_at: string
          cursor_agent_id: string | null
          cursor_session_url: string | null
          description: string | null
          goal_id: string
          id: string
          metadata: Json
          parallel_track: boolean
          parent_step_id: string | null
          priority: number
          sort_order: number
          started_at: string | null
          status: string
          sub_project_key: string | null
          sub_project_label: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          action_type?: string
          completed_at?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          cursor_session_url?: string | null
          description?: string | null
          goal_id: string
          id?: string
          metadata?: Json
          parallel_track?: boolean
          parent_step_id?: string | null
          priority?: number
          sort_order?: number
          started_at?: string | null
          status?: string
          sub_project_key?: string | null
          sub_project_label?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          completed_at?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          cursor_session_url?: string | null
          description?: string | null
          goal_id?: string
          id?: string
          metadata?: Json
          parallel_track?: boolean
          parent_step_id?: string | null
          priority?: number
          sort_order?: number
          started_at?: string | null
          status?: string
          sub_project_key?: string | null
          sub_project_label?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_plan_steps_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_plan_steps_parent_step_id_fkey"
            columns: ["parent_step_id"]
            isOneToOne: false
            referencedRelation: "goal_plan_steps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_plan_steps_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_success_criteria: {
        Row: {
          created_at: string
          criterion_key: string
          description: string
          evidence_required: string | null
          goal_id: string
          id: string
          last_verified_at: string | null
          required: boolean
          sort_order: number
          status: string
          tenant_id: string
          updated_at: string
          verification_config: Json
          verification_type: string
        }
        Insert: {
          created_at?: string
          criterion_key: string
          description: string
          evidence_required?: string | null
          goal_id: string
          id?: string
          last_verified_at?: string | null
          required?: boolean
          sort_order?: number
          status?: string
          tenant_id: string
          updated_at?: string
          verification_config?: Json
          verification_type?: string
        }
        Update: {
          created_at?: string
          criterion_key?: string
          description?: string
          evidence_required?: string | null
          goal_id?: string
          id?: string
          last_verified_at?: string | null
          required?: boolean
          sort_order?: number
          status?: string
          tenant_id?: string
          updated_at?: string
          verification_config?: Json
          verification_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_success_criteria_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_success_criteria_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          agent_id: string | null
          autonomous_mode: boolean
          completion_criteria: string | null
          constraints: Json
          created_at: string
          cursor_agent_id: string | null
          cursor_session_url: string | null
          description: string | null
          due_date: string | null
          engine_status: string
          execution_mode: boolean
          id: string
          iteration_count: number
          last_iteration_at: string | null
          lock_holder: string | null
          lock_until: string | null
          next_action: string | null
          next_run_at: string | null
          objective: string | null
          owner_id: string | null
          owner_type: string
          owner_user_id: string | null
          parent_goal_id: string | null
          plan: Json
          priority: string
          progress_percent: number | null
          risk_level: string
          scope: Json
          status: string
          stuck_score: number
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          agent_id?: string | null
          autonomous_mode?: boolean
          completion_criteria?: string | null
          constraints?: Json
          created_at?: string
          cursor_agent_id?: string | null
          cursor_session_url?: string | null
          description?: string | null
          due_date?: string | null
          engine_status?: string
          execution_mode?: boolean
          id?: string
          iteration_count?: number
          last_iteration_at?: string | null
          lock_holder?: string | null
          lock_until?: string | null
          next_action?: string | null
          next_run_at?: string | null
          objective?: string | null
          owner_id?: string | null
          owner_type?: string
          owner_user_id?: string | null
          parent_goal_id?: string | null
          plan?: Json
          priority?: string
          progress_percent?: number | null
          risk_level?: string
          scope?: Json
          status?: string
          stuck_score?: number
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          autonomous_mode?: boolean
          completion_criteria?: string | null
          constraints?: Json
          created_at?: string
          cursor_agent_id?: string | null
          cursor_session_url?: string | null
          description?: string | null
          due_date?: string | null
          engine_status?: string
          execution_mode?: boolean
          id?: string
          iteration_count?: number
          last_iteration_at?: string | null
          lock_holder?: string | null
          lock_until?: string | null
          next_action?: string | null
          next_run_at?: string | null
          objective?: string | null
          owner_id?: string | null
          owner_type?: string
          owner_user_id?: string | null
          parent_goal_id?: string | null
          plan?: Json
          priority?: string
          progress_percent?: number | null
          risk_level?: string
          scope?: Json
          status?: string
          stuck_score?: number
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_parent_goal_id_fkey"
            columns: ["parent_goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grok_dispatches: {
        Row: {
          agent_id: string | null
          branch: string | null
          context: string | null
          created_at: string
          cursor_agent_id: string | null
          id: string
          request_text: string
          session_url: string | null
          status: string
          tenant_id: string | null
          tool: string
        }
        Insert: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          id?: string
          request_text: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool: string
        }
        Update: {
          agent_id?: string | null
          branch?: string | null
          context?: string | null
          created_at?: string
          cursor_agent_id?: string | null
          id?: string
          request_text?: string
          session_url?: string | null
          status?: string
          tenant_id?: string | null
          tool?: string
        }
        Relationships: []
      }
      grok_handoffs: {
        Row: {
          answered_at: string | null
          conversation_id: string
          created_at: string
          from_label: string
          http_request_id: number | null
          id: string
          reply_session: string
          route_id: string
          status: string
          task: string
          tenant_id: string
        }
        Insert: {
          answered_at?: string | null
          conversation_id: string
          created_at?: string
          from_label: string
          http_request_id?: number | null
          id?: string
          reply_session: string
          route_id: string
          status?: string
          task: string
          tenant_id: string
        }
        Update: {
          answered_at?: string | null
          conversation_id?: string
          created_at?: string
          from_label?: string
          http_request_id?: number | null
          id?: string
          reply_session?: string
          route_id?: string
          status?: string
          task?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "grok_handoffs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grok_handoffs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "carmen_project_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grok_handoffs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grok_sticky_agents: {
        Row: {
          cursor_agent_id: string
          session_url: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          cursor_agent_id: string
          session_url?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          cursor_agent_id?: string
          session_url?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      gsc_keyword_snapshots: {
        Row: {
          client_id: string | null
          created_at: string
          end_date: string
          id: string
          keywords: Json
          period_key: string
          row_count: number
          site_url: string
          start_date: string
          synced_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          end_date: string
          id?: string
          keywords?: Json
          period_key: string
          row_count?: number
          site_url: string
          start_date: string
          synced_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          end_date?: string
          id?: string
          keywords?: Json
          period_key?: string
          row_count?: number
          site_url?: string
          start_date?: string
          synced_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      heartbeat_logs: {
        Row: {
          actions_taken: Json | null
          agent_id: string | null
          created_at: string
          duration_ms: number | null
          id: string
          llm_calls: number | null
          llm_cost_usd: number | null
          run_kind: string
          stats: Json | null
          status: string | null
          summary: string | null
          tasks_reviewed: number | null
          tenant_id: string
          triggered_at: string
        }
        Insert: {
          actions_taken?: Json | null
          agent_id?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          llm_calls?: number | null
          llm_cost_usd?: number | null
          run_kind?: string
          stats?: Json | null
          status?: string | null
          summary?: string | null
          tasks_reviewed?: number | null
          tenant_id: string
          triggered_at?: string
        }
        Update: {
          actions_taken?: Json | null
          agent_id?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          llm_calls?: number | null
          llm_cost_usd?: number | null
          run_kind?: string
          stats?: Json | null
          status?: string | null
          summary?: string | null
          tasks_reviewed?: number | null
          tenant_id?: string
          triggered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "heartbeat_logs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heartbeat_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hidden_chats: {
        Row: {
          client_id: string | null
          created_at: string
          group_id: string | null
          hidden_at: string
          id: string
          lead_id: string | null
          sender_phone: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          hidden_at?: string
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          hidden_at?: string
          id?: string
          lead_id?: string | null
          sender_phone?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hidden_chats_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_chats_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_chats_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_chats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_history: {
        Row: {
          created_at: string
          file_content: string
          file_name: string
          id: string
          import_type: string
          imported_at: string
          imported_by: string | null
          records_count: number | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          file_content: string
          file_name: string
          id?: string
          import_type: string
          imported_at?: string
          imported_by?: string | null
          records_count?: number | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          file_content?: string
          file_name?: string
          id?: string
          import_type?: string
          imported_at?: string
          imported_by?: string | null
          records_count?: number | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      income_payments: {
        Row: {
          amount: number
          client_id: string
          client_name: string
          created_at: string | null
          id: string
          notes: string | null
          payment_month: string
          received_at: string | null
          received_by: string | null
          tenant_id: string
        }
        Insert: {
          amount: number
          client_id: string
          client_name: string
          created_at?: string | null
          id?: string
          notes?: string | null
          payment_month: string
          received_at?: string | null
          received_by?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          client_id?: string
          client_name?: string
          created_at?: string | null
          id?: string
          notes?: string | null
          payment_month?: string
          received_at?: string | null
          received_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_payments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "income_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_alerts_log: {
        Row: {
          account_id: string | null
          alert_type: string
          fired_at: string
          id: string
          payload: Json
          provider: string
          reason: string | null
          tenant_id: string
        }
        Insert: {
          account_id?: string | null
          alert_type: string
          fired_at?: string
          id?: string
          payload?: Json
          provider: string
          reason?: string | null
          tenant_id: string
        }
        Update: {
          account_id?: string | null
          alert_type?: string
          fired_at?: string
          id?: string
          payload?: Json
          provider?: string
          reason?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      integration_disconnect_events: {
        Row: {
          disconnected_at: string
          id: string
          integration_id: string
          integration_type: string
          reason: string | null
          reconnected_at: string | null
          tenant_id: string
        }
        Insert: {
          disconnected_at?: string
          id?: string
          integration_id: string
          integration_type: string
          reason?: string | null
          reconnected_at?: string | null
          tenant_id: string
        }
        Update: {
          disconnected_at?: string
          id?: string
          integration_id?: string
          integration_type?: string
          reason?: string | null
          reconnected_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_disconnect_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_disconnect_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_health: {
        Row: {
          consecutive_failures: number
          cooldown_until: string | null
          id: string
          is_circuit_open: boolean
          last_failure_at: string | null
          last_success_at: string | null
          provider: string
          tenant_id: string
          total_calls: number
          total_failures: number
        }
        Insert: {
          consecutive_failures?: number
          cooldown_until?: string | null
          id?: string
          is_circuit_open?: boolean
          last_failure_at?: string | null
          last_success_at?: string | null
          provider: string
          tenant_id: string
          total_calls?: number
          total_failures?: number
        }
        Update: {
          consecutive_failures?: number
          cooldown_until?: string | null
          id?: string
          is_circuit_open?: boolean
          last_failure_at?: string | null
          last_success_at?: string | null
          provider?: string
          tenant_id?: string
          total_calls?: number
          total_failures?: number
        }
        Relationships: [
          {
            foreignKeyName: "integration_health_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_secrets: {
        Row: {
          access_token: string | null
          integration_id: string
          refresh_token: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          access_token?: string | null
          integration_id: string
          refresh_token?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          integration_id?: string
          refresh_token?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_secrets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_tenant_access: {
        Row: {
          accessing_tenant_id: string
          granted_at: string
          granted_by: string | null
          id: string
          integration_id: string
        }
        Insert: {
          accessing_tenant_id: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          integration_id: string
        }
        Update: {
          accessing_tenant_id?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          integration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_tenant_access_accessing_tenant_id_fkey"
            columns: ["accessing_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_tenant_access_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_user_permissions: {
        Row: {
          created_at: string
          granted_at: string
          granted_by: string
          id: string
          integration_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_at?: string
          granted_by: string
          id?: string
          integration_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_at?: string
          granted_by?: string
          id?: string
          integration_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_user_permissions_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitation_tokens: {
        Row: {
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          id: string
          metadata: Json | null
          tenant_id: string
          token: string
          updated_at: string
          used: boolean
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          email?: string | null
          expires_at?: string
          id?: string
          metadata?: Json | null
          tenant_id: string
          token: string
          updated_at?: string
          used?: boolean
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          id?: string
          metadata?: Json | null
          tenant_id?: string
          token?: string
          updated_at?: string
          used?: boolean
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitation_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_uploads: {
        Row: {
          agency_id: string | null
          client_id: string | null
          created_at: string
          currency: string | null
          description: string | null
          error_message: string | null
          file_path: string
          finance_id: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          mime_type: string | null
          raw_extraction: Json | null
          status: string
          supplier_id: string | null
          tenant_id: string
          total_amount: number | null
          updated_at: string
          uploaded_by: string | null
          vat_amount: number | null
          vendor_name: string | null
        }
        Insert: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          error_message?: string | null
          file_path: string
          finance_id?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          mime_type?: string | null
          raw_extraction?: Json | null
          status?: string
          supplier_id?: string | null
          tenant_id: string
          total_amount?: number | null
          updated_at?: string
          uploaded_by?: string | null
          vat_amount?: number | null
          vendor_name?: string | null
        }
        Update: {
          agency_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          error_message?: string | null
          file_path?: string
          finance_id?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          mime_type?: string | null
          raw_extraction?: Json | null
          status?: string
          supplier_id?: string | null
          tenant_id?: string
          total_amount?: number | null
          updated_at?: string
          uploaded_by?: string | null
          vat_amount?: number | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_uploads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_uploads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_uploads_finance_id_fkey"
            columns: ["finance_id"]
            isOneToOne: false
            referencedRelation: "finance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_uploads_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_uploads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      job_queue: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          idempotency_key: string | null
          job_type: Database["public"]["Enums"]["job_type"]
          locked_until: string | null
          max_attempts: number
          payload: Json
          priority: Database["public"]["Enums"]["job_priority"]
          result: Json | null
          started_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          tenant_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          job_type?: Database["public"]["Enums"]["job_type"]
          locked_until?: string | null
          max_attempts?: number
          payload?: Json
          priority?: Database["public"]["Enums"]["job_priority"]
          result?: Json | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          tenant_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          job_type?: Database["public"]["Enums"]["job_type"]
          locked_until?: string | null
          max_attempts?: number
          payload?: Json
          priority?: Database["public"]["Enums"]["job_priority"]
          result?: Json | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      kapso_whatsapp_lines: {
        Row: {
          created_at: string
          integration_id: string
          kapso_customer_id: string
          kapso_webhook_id: string | null
          phone_number_id: string
          tenant_id: string
          updated_at: string
          waba_id: string | null
        }
        Insert: {
          created_at?: string
          integration_id: string
          kapso_customer_id: string
          kapso_webhook_id?: string | null
          phone_number_id: string
          tenant_id: string
          updated_at?: string
          waba_id?: string | null
        }
        Update: {
          created_at?: string
          integration_id?: string
          kapso_customer_id?: string
          kapso_webhook_id?: string | null
          phone_number_id?: string
          tenant_id?: string
          updated_at?: string
          waba_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kapso_whatsapp_lines_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kapso_whatsapp_lines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_leads: {
        Row: {
          company: string | null
          created_at: string
          crm_status: string
          email: string | null
          employees: string | null
          error: string | null
          id: string
          name: string
          page_id: string
          phone: string
          tenant_id: string
          webhook_status: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          crm_status?: string
          email?: string | null
          employees?: string | null
          error?: string | null
          id?: string
          name: string
          page_id: string
          phone: string
          tenant_id: string
          webhook_status?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          crm_status?: string
          email?: string | null
          employees?: string | null
          error?: string | null
          id?: string
          name?: string
          page_id?: string
          phone?: string
          tenant_id?: string
          webhook_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "landing_leads_page_id_tenant_id_fkey"
            columns: ["page_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "landing_pages"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      landing_page_webhooks: {
        Row: {
          page_id: string
          tenant_id: string
          updated_at: string
          url: string
        }
        Insert: {
          page_id: string
          tenant_id: string
          updated_at?: string
          url: string
        }
        Update: {
          page_id?: string
          tenant_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "landing_page_webhooks_page_id_tenant_id_fkey"
            columns: ["page_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "landing_pages"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      landing_pages: {
        Row: {
          created_at: string
          id: string
          lead_to_crm: boolean
          lead_to_webhook: boolean
          site_id: string
          slug: string
          tenant_id: string
          title: string
          updated_at: string
          work_item_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          lead_to_crm?: boolean
          lead_to_webhook?: boolean
          site_id: string
          slug: string
          tenant_id: string
          title: string
          updated_at?: string
          work_item_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          lead_to_crm?: boolean
          lead_to_webhook?: boolean
          site_id?: string
          slug?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          work_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_pages_site_id_tenant_id_fkey"
            columns: ["site_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "landing_sites"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "landing_pages_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_sites: {
        Row: {
          client_id: string
          created_at: string
          custom_domain: string | null
          custom_domain_verified_at: string | null
          ga4_id: string | null
          gtm_id: string | null
          id: string
          meta_pixel_id: string | null
          subdomain: string
          tenant_id: string
          updated_at: string
          vercel_domain: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          custom_domain?: string | null
          custom_domain_verified_at?: string | null
          ga4_id?: string | null
          gtm_id?: string | null
          id?: string
          meta_pixel_id?: string | null
          subdomain: string
          tenant_id: string
          updated_at?: string
          vercel_domain?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          custom_domain?: string | null
          custom_domain_verified_at?: string | null
          ga4_id?: string | null
          gtm_id?: string | null
          id?: string
          meta_pixel_id?: string | null
          subdomain?: string
          tenant_id?: string
          updated_at?: string
          vercel_domain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landing_sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "landing_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_alert_failure_notifications: {
        Row: {
          automation_log_id: string
          client_name: string | null
          client_phone: string | null
          created_at: string
          error_message: string
          lead_name: string | null
          notified_at: string | null
          tenant_id: string
        }
        Insert: {
          automation_log_id: string
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          error_message: string
          lead_name?: string | null
          notified_at?: string | null
          tenant_id: string
        }
        Update: {
          automation_log_id?: string
          client_name?: string | null
          client_phone?: string | null
          created_at?: string
          error_message?: string
          lead_name?: string | null
          notified_at?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_alert_failure_notifications_automation_log_id_fkey"
            columns: ["automation_log_id"]
            isOneToOne: true
            referencedRelation: "automation_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_alert_failure_notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_filter_presets: {
        Row: {
          created_at: string
          filters: Json
          id: string
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_filter_presets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_list_defaults: {
        Row: {
          column_order: string[] | null
          stage_scope: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          column_order?: string[] | null
          stage_scope?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          column_order?: string[] | null
          stage_scope?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_list_defaults_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_notification_events: {
        Row: {
          client_id: string | null
          external_id: string
          form_id: string | null
          id: string
          received_at: string
          source: string
          tenant_id: string
        }
        Insert: {
          client_id?: string | null
          external_id: string
          form_id?: string | null
          id?: string
          received_at?: string
          source: string
          tenant_id: string
        }
        Update: {
          client_id?: string | null
          external_id?: string
          form_id?: string | null
          id?: string
          received_at?: string
          source?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notification_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notification_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_orphan_stage_moves: {
        Row: {
          lead_id: string
          moved_at: string
          old_status: string
          tenant_id: string
        }
        Insert: {
          lead_id: string
          moved_at?: string
          old_status: string
          tenant_id: string
        }
        Update: {
          lead_id?: string
          moved_at?: string
          old_status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_orphan_stage_moves_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_orphan_stage_moves_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_pipeline_stages: {
        Row: {
          color: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          sort_order: number
          stage_key: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
          stage_key: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
          stage_key?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_pipeline_stages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_sales_people: {
        Row: {
          created_at: string | null
          id: string
          lead_id: string
          sales_person_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          lead_id: string
          sales_person_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          lead_id?: string
          sales_person_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_sales_people_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_sales_people_sales_person_id_fkey"
            columns: ["sales_person_id"]
            isOneToOne: false
            referencedRelation: "sales_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_sales_people_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_source_events: {
        Row: {
          campaign_name: string | null
          id: string
          lead_id: string
          received_at: string
          source: string
          tenant_id: string
        }
        Insert: {
          campaign_name?: string | null
          id?: string
          lead_id: string
          received_at?: string
          source: string
          tenant_id: string
        }
        Update: {
          campaign_name?: string | null
          id?: string
          lead_id?: string
          received_at?: string
          source?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_source_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_source_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_status_events: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          kind: string
          lead_id: string
          new_label: string | null
          new_value: string | null
          old_label: string | null
          old_value: string | null
          tenant_id: string
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          kind: string
          lead_id: string
          new_label?: string | null
          new_value?: string | null
          old_label?: string | null
          old_value?: string | null
          tenant_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          kind?: string
          lead_id?: string
          new_label?: string | null
          new_value?: string | null
          old_label?: string | null
          old_value?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_status_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_status_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_statuses: {
        Row: {
          color: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          sort_order: number
          status_key: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
          status_key: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
          status_key?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_statuses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_updates: {
        Row: {
          content: string
          created_at: string
          id: string
          lead_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          lead_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          lead_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_updates_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_updates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          active_chat_provider:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          agency_id: string | null
          agent_first_message_at: string | null
          agent_follow_up_step: number
          agent_meeting_reminder_for: string | null
          archived_at: string | null
          archived_by: string | null
          attachments: Json
          campaign_name: string | null
          client_id: string | null
          closing_date: string | null
          company_name: string
          contact_name: string | null
          created_at: string
          email: string | null
          estimated_deal_value: number | null
          facebook_form_id: string | null
          facebook_leadgen_id: string | null
          first_created_at: string | null
          first_source: string | null
          folder_link: string | null
          folder_links: Json
          follow_up_date: string | null
          form_data: Json
          form_qa_summary: string | null
          general_status: string | null
          id: string
          industry: string | null
          itai_meeting_date: string | null
          lost_reason: string | null
          manychat_subscriber_id: string | null
          meeting_date: string | null
          meeting_location: string | null
          meeting_reminder_day_after_sent_at: string | null
          meeting_reminder_same_day_sent_at: string | null
          meeting_set_date: string | null
          meeting_time: string | null
          monthly_budget: number | null
          notes: string | null
          phone: string | null
          products: string | null
          proposal_date: string | null
          proposal_sent_date: string | null
          response_status: string | null
          sale_date: string | null
          sales_person_id: string | null
          source: string
          status: string
          tenant_id: string | null
          three_month_budget: number | null
          updated_at: string
          whatsapp_avatar_url: string | null
          won_date: string | null
        }
        Insert: {
          active_chat_provider?:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          agency_id?: string | null
          agent_first_message_at?: string | null
          agent_follow_up_step?: number
          agent_meeting_reminder_for?: string | null
          archived_at?: string | null
          archived_by?: string | null
          attachments?: Json
          campaign_name?: string | null
          client_id?: string | null
          closing_date?: string | null
          company_name: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          estimated_deal_value?: number | null
          facebook_form_id?: string | null
          facebook_leadgen_id?: string | null
          first_created_at?: string | null
          first_source?: string | null
          folder_link?: string | null
          folder_links?: Json
          follow_up_date?: string | null
          form_data?: Json
          form_qa_summary?: string | null
          general_status?: string | null
          id?: string
          industry?: string | null
          itai_meeting_date?: string | null
          lost_reason?: string | null
          manychat_subscriber_id?: string | null
          meeting_date?: string | null
          meeting_location?: string | null
          meeting_reminder_day_after_sent_at?: string | null
          meeting_reminder_same_day_sent_at?: string | null
          meeting_set_date?: string | null
          meeting_time?: string | null
          monthly_budget?: number | null
          notes?: string | null
          phone?: string | null
          products?: string | null
          proposal_date?: string | null
          proposal_sent_date?: string | null
          response_status?: string | null
          sale_date?: string | null
          sales_person_id?: string | null
          source?: string
          status?: string
          tenant_id?: string | null
          three_month_budget?: number | null
          updated_at?: string
          whatsapp_avatar_url?: string | null
          won_date?: string | null
        }
        Update: {
          active_chat_provider?:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          agency_id?: string | null
          agent_first_message_at?: string | null
          agent_follow_up_step?: number
          agent_meeting_reminder_for?: string | null
          archived_at?: string | null
          archived_by?: string | null
          attachments?: Json
          campaign_name?: string | null
          client_id?: string | null
          closing_date?: string | null
          company_name?: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          estimated_deal_value?: number | null
          facebook_form_id?: string | null
          facebook_leadgen_id?: string | null
          first_created_at?: string | null
          first_source?: string | null
          folder_link?: string | null
          folder_links?: Json
          follow_up_date?: string | null
          form_data?: Json
          form_qa_summary?: string | null
          general_status?: string | null
          id?: string
          industry?: string | null
          itai_meeting_date?: string | null
          lost_reason?: string | null
          manychat_subscriber_id?: string | null
          meeting_date?: string | null
          meeting_location?: string | null
          meeting_reminder_day_after_sent_at?: string | null
          meeting_reminder_same_day_sent_at?: string | null
          meeting_set_date?: string | null
          meeting_time?: string | null
          monthly_budget?: number | null
          notes?: string | null
          phone?: string | null
          products?: string | null
          proposal_date?: string | null
          proposal_sent_date?: string | null
          response_status?: string | null
          sale_date?: string | null
          sales_person_id?: string | null
          source?: string
          status?: string
          tenant_id?: string | null
          three_month_budget?: number | null
          updated_at?: string
          whatsapp_avatar_url?: string | null
          won_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_sales_person_id_fkey"
            columns: ["sales_person_id"]
            isOneToOne: false
            referencedRelation: "sales_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      manually_read_contacts: {
        Row: {
          client_id: string | null
          created_at: string
          group_id: string | null
          id: string
          lead_id: string | null
          marked_at: string
          sender_phone: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          marked_at?: string
          sender_phone?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          lead_id?: string | null
          marked_at?: string
          sender_phone?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manually_read_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manually_read_contacts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manually_read_contacts_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manually_read_contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      manus_tasks: {
        Row: {
          created_at: string
          created_by: string | null
          credit_usage: number | null
          id: string
          output: Json | null
          prompt: string
          share_url: string | null
          status: string
          task_id: string
          task_url: string | null
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          credit_usage?: number | null
          id?: string
          output?: Json | null
          prompt: string
          share_url?: string | null
          status?: string
          task_id: string
          task_url?: string | null
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credit_usage?: number | null
          id?: string
          output?: Json | null
          prompt?: string
          share_url?: string | null
          status?: string
          task_id?: string
          task_url?: string | null
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manus_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      manychat_destination_send_locks: {
        Row: {
          destination_key: string
          expires_at: string
        }
        Insert: {
          destination_key: string
          expires_at: string
        }
        Update: {
          destination_key?: string
          expires_at?: string
        }
        Relationships: []
      }
      marketing_ab_variants: {
        Row: {
          content: string
          created_at: string
          id: string
          label: string | null
          selected: boolean
          stage_id: string | null
          tenant_id: string
          work_item_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          label?: string | null
          selected?: boolean
          stage_id?: string | null
          tenant_id: string
          work_item_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          label?: string | null
          selected?: boolean
          stage_id?: string | null
          tenant_id?: string
          work_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_ab_variants_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_ab_variants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_ab_variants_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_assets: {
        Row: {
          content: string | null
          created_at: string
          id: string
          item_id: string
          meta: Json
          run_id: string | null
          stage_id: string | null
          tenant_id: string
          type: string
          url: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          item_id: string
          meta?: Json
          run_id?: string | null
          stage_id?: string | null
          tenant_id: string
          type: string
          url?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          item_id?: string
          meta?: Json
          run_id?: string | null
          stage_id?: string | null
          tenant_id?: string
          type?: string
          url?: string | null
        }
        Relationships: []
      }
      marketing_item_transitions: {
        Row: {
          created_at: string
          from_stage_id: string | null
          id: string
          item_id: string
          notes: string | null
          tenant_id: string
          to_stage_id: string | null
          trigger_type: string
          triggered_by: string | null
        }
        Insert: {
          created_at?: string
          from_stage_id?: string | null
          id?: string
          item_id: string
          notes?: string | null
          tenant_id: string
          to_stage_id?: string | null
          trigger_type?: string
          triggered_by?: string | null
        }
        Update: {
          created_at?: string
          from_stage_id?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          tenant_id?: string
          to_stage_id?: string | null
          trigger_type?: string
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_item_transitions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_media_library: {
        Row: {
          ad_ready: boolean
          bucket_path: string
          caption: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          duration_seconds: number | null
          file_size: number | null
          height: number | null
          id: string
          lead_id: string | null
          mime_type: string
          source: string
          source_message_id: string | null
          tags: string[]
          tenant_id: string
          updated_at: string
          usage_count: number
          width: number | null
        }
        Insert: {
          ad_ready?: boolean
          bucket_path: string
          caption?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          file_size?: number | null
          height?: number | null
          id?: string
          lead_id?: string | null
          mime_type: string
          source?: string
          source_message_id?: string | null
          tags?: string[]
          tenant_id: string
          updated_at?: string
          usage_count?: number
          width?: number | null
        }
        Update: {
          ad_ready?: boolean
          bucket_path?: string
          caption?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_seconds?: number | null
          file_size?: number | null
          height?: number | null
          id?: string
          lead_id?: string | null
          mime_type?: string
          source?: string
          source_message_id?: string | null
          tags?: string[]
          tenant_id?: string
          updated_at?: string
          usage_count?: number
          width?: number | null
        }
        Relationships: []
      }
      marketing_pipeline_stages: {
        Row: {
          agent_id: string | null
          approval_mode: Database["public"]["Enums"]["marketing_approval_mode"]
          configuration: Json
          created_at: string
          id: string
          name: string
          parent_stage_id: string | null
          pipeline_id: string
          position_x: number
          position_y: number
          sort_order: number
          stage_type: Database["public"]["Enums"]["marketing_stage_type"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agent_id?: string | null
          approval_mode?: Database["public"]["Enums"]["marketing_approval_mode"]
          configuration?: Json
          created_at?: string
          id?: string
          name: string
          parent_stage_id?: string | null
          pipeline_id: string
          position_x?: number
          position_y?: number
          sort_order?: number
          stage_type: Database["public"]["Enums"]["marketing_stage_type"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          approval_mode?: Database["public"]["Enums"]["marketing_approval_mode"]
          configuration?: Json
          created_at?: string
          id?: string
          name?: string
          parent_stage_id?: string | null
          pipeline_id?: string
          position_x?: number
          position_y?: number
          sort_order?: number
          stage_type?: Database["public"]["Enums"]["marketing_stage_type"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_pipeline_stages_agent_fk"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "ai_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_pipeline_stages_parent_stage_id_fkey"
            columns: ["parent_stage_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_pipeline_stages_pipeline_fk"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_pipelines: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          tenant_id: string
          track: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          tenant_id: string
          track?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string
          track?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_runs: {
        Row: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }
        Insert: {
          attempts?: number
          cost_usd?: number
          created_at?: string
          created_by?: string | null
          credits?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          input?: Json
          item_id?: string | null
          kind?: string | null
          model?: string | null
          output?: Json
          provider?: string | null
          provider_job_id?: string | null
          scene_id?: string | null
          stage_id?: string | null
          started_at?: string | null
          status?: string
          tenant_id: string
          tokens_in?: number
          tokens_out?: number
          updated_at?: string
        }
        Update: {
          attempts?: number
          cost_usd?: number
          created_at?: string
          created_by?: string | null
          credits?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          input?: Json
          item_id?: string | null
          kind?: string | null
          model?: string | null
          output?: Json
          provider?: string | null
          provider_job_id?: string | null
          scene_id?: string | null
          stage_id?: string | null
          started_at?: string | null
          status?: string
          tenant_id?: string
          tokens_in?: number
          tokens_out?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_runs_scene_id_fkey"
            columns: ["scene_id"]
            isOneToOne: false
            referencedRelation: "marketing_video_scenes"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_stage_templates: {
        Row: {
          created_at: string
          default_agent_id: string | null
          default_approval_mode: string
          default_instructions: string | null
          default_target: Json
          default_tools: Json
          id: string
          is_system: boolean
          name: string
          stage_type: string
          tenant_id: string
          track: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          default_agent_id?: string | null
          default_approval_mode?: string
          default_instructions?: string | null
          default_target?: Json
          default_tools?: Json
          id?: string
          is_system?: boolean
          name: string
          stage_type: string
          tenant_id: string
          track: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_agent_id?: string | null
          default_approval_mode?: string
          default_instructions?: string | null
          default_target?: Json
          default_tools?: Json
          id?: string
          is_system?: boolean
          name?: string
          stage_type?: string
          tenant_id?: string
          track?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_triggers: {
        Row: {
          client_id: string
          created_at: string
          event_type: string | null
          id: string
          is_active: boolean
          last_run_at: string | null
          name: string
          next_run_at: string | null
          pipeline_id: string
          schedule_cron: string | null
          schedule_dom: number | null
          schedule_dow: number | null
          schedule_hour: number | null
          schedule_preset: string | null
          template_payload: Json
          tenant_id: string
          trigger_type: string
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          event_type?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name: string
          next_run_at?: string | null
          pipeline_id: string
          schedule_cron?: string | null
          schedule_dom?: number | null
          schedule_dow?: number | null
          schedule_hour?: number | null
          schedule_preset?: string | null
          template_payload?: Json
          tenant_id: string
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          event_type?: string | null
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          pipeline_id?: string
          schedule_cron?: string | null
          schedule_dom?: number | null
          schedule_dow?: number | null
          schedule_hour?: number | null
          schedule_preset?: string | null
          template_payload?: Json
          tenant_id?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_video_scenes: {
        Row: {
          clip_asset_id: string | null
          clip_stale: boolean
          created_at: string
          created_by: string | null
          duration_s: number
          focal_x: number
          id: string
          item_id: string
          locked: boolean
          meta: Json
          motion_prompt: string
          overlay_text: string
          position: number
          shot: string
          status: Database["public"]["Enums"]["marketing_video_scene_status"]
          still_asset_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          visual_prompt: string
          voice_asset_id: string | null
          voiceover_text: string
        }
        Insert: {
          clip_asset_id?: string | null
          clip_stale?: boolean
          created_at?: string
          created_by?: string | null
          duration_s?: number
          focal_x?: number
          id?: string
          item_id: string
          locked?: boolean
          meta?: Json
          motion_prompt?: string
          overlay_text?: string
          position: number
          shot?: string
          status?: Database["public"]["Enums"]["marketing_video_scene_status"]
          still_asset_id?: string | null
          tenant_id: string
          title?: string
          updated_at?: string
          visual_prompt?: string
          voice_asset_id?: string | null
          voiceover_text?: string
        }
        Update: {
          clip_asset_id?: string | null
          clip_stale?: boolean
          created_at?: string
          created_by?: string | null
          duration_s?: number
          focal_x?: number
          id?: string
          item_id?: string
          locked?: boolean
          meta?: Json
          motion_prompt?: string
          overlay_text?: string
          position?: number
          shot?: string
          status?: Database["public"]["Enums"]["marketing_video_scene_status"]
          still_asset_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          visual_prompt?: string
          voice_asset_id?: string | null
          voiceover_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_video_scenes_clip_asset_id_fkey"
            columns: ["clip_asset_id"]
            isOneToOne: false
            referencedRelation: "marketing_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_video_scenes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_video_scenes_still_asset_id_fkey"
            columns: ["still_asset_id"]
            isOneToOne: false
            referencedRelation: "marketing_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_video_scenes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_video_scenes_voice_asset_id_fkey"
            columns: ["voice_asset_id"]
            isOneToOne: false
            referencedRelation: "marketing_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_work_items: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          current_stage_id: string | null
          id: string
          links: Json
          payload: Json
          pipeline_id: string | null
          scheduled_date: string | null
          status: Database["public"]["Enums"]["marketing_item_status"]
          target_channel: string | null
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          current_stage_id?: string | null
          id?: string
          links?: Json
          payload?: Json
          pipeline_id?: string | null
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["marketing_item_status"]
          target_channel?: string | null
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          current_stage_id?: string | null
          id?: string
          links?: Json
          payload?: Json
          pipeline_id?: string | null
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["marketing_item_status"]
          target_channel?: string | null
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_work_items_current_stage_id_fkey"
            columns: ["current_stage_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_work_items_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "marketing_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      maskyoo_manual_overrides: {
        Row: {
          answered_count: number | null
          created_at: string
          created_by: string | null
          id: string
          incoming_count: number | null
          maskyoo_last9: string
          note: string | null
          period_days: number
          tenant_id: string
          unique_count: number | null
          updated_at: string
        }
        Insert: {
          answered_count?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          incoming_count?: number | null
          maskyoo_last9: string
          note?: string | null
          period_days?: number
          tenant_id: string
          unique_count?: number | null
          updated_at?: string
        }
        Update: {
          answered_count?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          incoming_count?: number | null
          maskyoo_last9?: string
          note?: string | null
          period_days?: number
          tenant_id?: string
          unique_count?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      maskyoo_numbers: {
        Row: {
          category: string | null
          client_id: string | null
          created_at: string
          display_number: string
          id: string
          is_ignored: boolean
          label: string | null
          phone_last9: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          display_number: string
          id?: string
          is_ignored?: boolean
          label?: string | null
          phone_last9: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          display_number?: string
          id?: string
          is_ignored?: boolean
          label?: string | null
          phone_last9?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maskyoo_numbers_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      maskyoo_settings: {
        Row: {
          api_token: string
          base_url: string
          click2call_service: string
          created_at: string
          default_user_phone: string | null
          id: string
          is_active: boolean
          last_cdr_sync_at: string | null
          tenant_id: string
          updated_at: string
          webhook_secret: string | null
        }
        Insert: {
          api_token: string
          base_url: string
          click2call_service?: string
          created_at?: string
          default_user_phone?: string | null
          id?: string
          is_active?: boolean
          last_cdr_sync_at?: string | null
          tenant_id: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          api_token?: string
          base_url?: string
          click2call_service?: string
          created_at?: string
          default_user_phone?: string | null
          id?: string
          is_active?: boolean
          last_cdr_sync_at?: string | null
          tenant_id?: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: []
      }
      meeting_bot_sessions: {
        Row: {
          agency_id: string | null
          calendar_event_id: string | null
          campaigner_ids: string[] | null
          client_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          error: string | null
          external_bot_id: string | null
          id: string
          joined_at: string | null
          lead_id: string | null
          meeting_topic: string | null
          meeting_url: string
          platform: string
          provider: string
          scheduled_start: string | null
          status: string
          status_detail: string | null
          summary_scope: string
          tenant_id: string
          updated_at: string
          video_store_attempts: number
          video_store_error: string | null
          video_store_failed_at: string | null
          voice_last_reply_at: string | null
          voice_live_picture_b64: string | null
          voice_live_token_hash: string | null
          voice_mode: string
          voice_muted: boolean
          voice_reply_count: number
          zoom_recording_id: string | null
        }
        Insert: {
          agency_id?: string | null
          calendar_event_id?: string | null
          campaigner_ids?: string[] | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          error?: string | null
          external_bot_id?: string | null
          id?: string
          joined_at?: string | null
          lead_id?: string | null
          meeting_topic?: string | null
          meeting_url: string
          platform: string
          provider?: string
          scheduled_start?: string | null
          status?: string
          status_detail?: string | null
          summary_scope?: string
          tenant_id: string
          updated_at?: string
          video_store_attempts?: number
          video_store_error?: string | null
          video_store_failed_at?: string | null
          voice_last_reply_at?: string | null
          voice_live_picture_b64?: string | null
          voice_live_token_hash?: string | null
          voice_mode?: string
          voice_muted?: boolean
          voice_reply_count?: number
          zoom_recording_id?: string | null
        }
        Update: {
          agency_id?: string | null
          calendar_event_id?: string | null
          campaigner_ids?: string[] | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          error?: string | null
          external_bot_id?: string | null
          id?: string
          joined_at?: string | null
          lead_id?: string | null
          meeting_topic?: string | null
          meeting_url?: string
          platform?: string
          provider?: string
          scheduled_start?: string | null
          status?: string
          status_detail?: string | null
          summary_scope?: string
          tenant_id?: string
          updated_at?: string
          video_store_attempts?: number
          video_store_error?: string | null
          video_store_failed_at?: string | null
          voice_last_reply_at?: string | null
          voice_live_picture_b64?: string | null
          voice_live_token_hash?: string | null
          voice_mode?: string
          voice_muted?: boolean
          voice_reply_count?: number
          zoom_recording_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_bot_sessions_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_bot_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_bot_sessions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_bot_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_bot_sessions_zoom_recording_id_fkey"
            columns: ["zoom_recording_id"]
            isOneToOne: false
            referencedRelation: "zoom_recordings"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_summary_shares: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          include_transcript: boolean
          is_active: boolean
          recording_id: string
          share_token: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          include_transcript?: boolean
          is_active?: boolean
          recording_id: string
          share_token?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          include_transcript?: boolean
          is_active?: boolean
          recording_id?: string
          share_token?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_summary_shares_recording_fkey"
            columns: ["tenant_id", "recording_id"]
            isOneToOne: true
            referencedRelation: "zoom_recordings"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "meeting_summary_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_summary_tasks: {
        Row: {
          client_id: string | null
          created_at: string
          done_at: string | null
          due_date: string | null
          due_text: string | null
          id: string
          owner: string | null
          recording_id: string
          source: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          due_text?: string | null
          id?: string
          owner?: string | null
          recording_id: string
          source?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          due_text?: string | null
          id?: string
          owner?: string | null
          recording_id?: string
          source?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_summary_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_summary_tasks_recording_fkey"
            columns: ["tenant_id", "recording_id"]
            isOneToOne: false
            referencedRelation: "zoom_recordings"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "meeting_summary_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          badge: string | null
          category: string | null
          created_at: string
          custom_label: string | null
          icon: string | null
          id: string
          is_visible: boolean
          menu_key: string
          original_label: string
          parent_menu_key: string | null
          route: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          badge?: string | null
          category?: string | null
          created_at?: string
          custom_label?: string | null
          icon?: string | null
          id?: string
          is_visible?: boolean
          menu_key: string
          original_label: string
          parent_menu_key?: string | null
          route: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          badge?: string | null
          category?: string | null
          created_at?: string
          custom_label?: string | null
          icon?: string | null
          id?: string
          is_visible?: boolean
          menu_key?: string
          original_label?: string
          parent_menu_key?: string | null
          route?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      message_templates: {
        Row: {
          archived_at: string | null
          attachments: Json
          body_html: string | null
          body_text: string | null
          channel: string
          created_at: string
          created_by: string | null
          html_mode: boolean
          id: string
          media_url: string | null
          name: string
          subject: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          attachments?: Json
          body_html?: string | null
          body_text?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          html_mode?: boolean
          id?: string
          media_url?: string | null
          name: string
          subject?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          attachments?: Json
          body_html?: string | null
          body_text?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          html_mode?: boolean
          id?: string
          media_url?: string | null
          name?: string
          subject?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_data_deletion_requests: {
        Row: {
          confirmation_code: string
          created_at: string
          fb_user_id: string | null
          id: string
          issued_at: string | null
          status: string
        }
        Insert: {
          confirmation_code: string
          created_at?: string
          fb_user_id?: string | null
          id?: string
          issued_at?: string | null
          status?: string
        }
        Update: {
          confirmation_code?: string
          created_at?: string
          fb_user_id?: string | null
          id?: string
          issued_at?: string | null
          status?: string
        }
        Relationships: []
      }
      meta_whatsapp_tenant_credentials: {
        Row: {
          access_token: string
          api_token_last_4: string | null
          created_at: string
          tenant_id: string
          token_type: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          access_token: string
          api_token_last_4?: string | null
          created_at?: string
          tenant_id: string
          token_type?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          access_token?: string
          api_token_last_4?: string | null
          created_at?: string
          tenant_id?: string
          token_type?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meta_whatsapp_tenant_credentials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_whatsapp_tokens: {
        Row: {
          access_token: string
          created_at: string
          integration_id: string
          updated_at: string
        }
        Insert: {
          access_token: string
          created_at?: string
          integration_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          integration_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_whatsapp_tokens_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_links: {
        Row: {
          answers: Json
          client_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          ip_hash: string | null
          known: Json
          lead_id: string | null
          question_set_id: string
          status: string
          tenant_id: string
          token_hash: string
          transcriptions: number
          turns: number
          work_item_id: string | null
        }
        Insert: {
          answers?: Json
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          ip_hash?: string | null
          known?: Json
          lead_id?: string | null
          question_set_id: string
          status?: string
          tenant_id: string
          token_hash: string
          transcriptions?: number
          turns?: number
          work_item_id?: string | null
        }
        Update: {
          answers?: Json
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          ip_hash?: string | null
          known?: Json
          lead_id?: string | null
          question_set_id?: string
          status?: string
          tenant_id?: string
          token_hash?: string
          transcriptions?: number
          turns?: number
          work_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_links_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_links_question_set_fkey"
            columns: ["question_set_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "onboarding_question_sets"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "onboarding_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_messages: {
        Row: {
          content: string
          created_at: string
          id: number
          link_id: string
          role: string
          tenant_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: never
          link_id: string
          role: string
          tenant_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: never
          link_id?: string
          role?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_messages_link_fkey"
            columns: ["link_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "onboarding_links"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      onboarding_question_sets: {
        Row: {
          config: Json
          created_at: string
          id: string
          key: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          config: Json
          created_at?: string
          id?: string
          key?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          key?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_question_sets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      one_time_incomes: {
        Row: {
          amount: number
          client_id: string
          created_at: string
          created_by: string | null
          expense_amount: number
          id: string
          is_paid: boolean
          notes: string | null
          paid_at: string | null
          payment_month: string
          product_name: string
          supplier_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount?: number
          client_id: string
          created_at?: string
          created_by?: string | null
          expense_amount?: number
          id?: string
          is_paid?: boolean
          notes?: string | null
          paid_at?: string | null
          payment_month: string
          product_name: string
          supplier_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          client_id?: string
          created_at?: string
          created_by?: string | null
          expense_amount?: number
          id?: string
          is_paid?: boolean
          notes?: string | null
          paid_at?: string | null
          payment_month?: string
          product_name?: string
          supplier_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "one_time_incomes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "one_time_incomes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "one_time_incomes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_ai_keys: {
        Row: {
          aios_app_voice: boolean
          chats_per_day: number | null
          created_at: string
          key_source: string
          read_alouds_per_day: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          aios_app_voice?: boolean
          chats_per_day?: number | null
          created_at?: string
          key_source: string
          read_alouds_per_day?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          aios_app_voice?: boolean
          chats_per_day?: number | null
          created_at?: string
          key_source?: string
          read_alouds_per_day?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_ai_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_key_trial_usage: {
        Row: {
          tenant_id: string
          updated_at: string
          usage_date: string
          use_count: number
          use_kind: string
        }
        Insert: {
          tenant_id: string
          updated_at?: string
          usage_date: string
          use_count?: number
          use_kind: string
        }
        Update: {
          tenant_id?: string
          updated_at?: string
          usage_date?: string
          use_count?: number
          use_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_key_trial_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_key_trials: {
        Row: {
          calls_per_day: number
          chats_per_day: number
          created_at: string
          expires_at: string
          speech_per_day: number
          tenant_id: string
        }
        Insert: {
          calls_per_day?: number
          chats_per_day?: number
          created_at?: string
          expires_at: string
          speech_per_day?: number
          tenant_id: string
        }
        Update: {
          calls_per_day?: number
          chats_per_day?: number
          created_at?: string
          expires_at?: string
          speech_per_day?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_key_trials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_voice_agents: {
        Row: {
          agent_id: string
          created_at: string
          tenant_id: string
          updated_at: string
          voices: Json
        }
        Insert: {
          agent_id: string
          created_at?: string
          tenant_id: string
          updated_at?: string
          voices?: Json
        }
        Update: {
          agent_id?: string
          created_at?: string
          tenant_id?: string
          updated_at?: string
          voices?: Json
        }
        Relationships: [
          {
            foreignKeyName: "org_voice_agents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_voice_note_usage: {
        Row: {
          note_count: number
          tenant_id: string
          updated_at: string
          usage_date: string
        }
        Insert: {
          note_count?: number
          tenant_id: string
          updated_at?: string
          usage_date: string
        }
        Update: {
          note_count?: number
          tenant_id?: string
          updated_at?: string
          usage_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_voice_note_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_links: {
        Row: {
          amount: number
          client_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          expires_at: string | null
          id: string
          paid_at: string | null
          payment_url: string
          send_email: boolean | null
          status: string | null
          sumit_payment_id: string | null
          tenant_id: string
        }
        Insert: {
          amount: number
          client_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          paid_at?: string | null
          payment_url: string
          send_email?: boolean | null
          status?: string | null
          sumit_payment_id?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          client_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          paid_at?: string | null
          payment_url?: string
          send_email?: boolean | null
          status?: string | null
          sumit_payment_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pbx_settings: {
        Row: {
          config: Json
          created_at: string
          id: string
          inbound_secret: string
          is_active: boolean
          outbound_auth_value: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          inbound_secret: string
          is_active?: boolean
          outbound_auth_value?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          inbound_secret?: string
          is_active?: boolean
          outbound_auth_value?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pbx_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_meeting_rules: {
        Row: {
          created_at: string
          id: string
          meetings: string
          minutes_before: number
          sound: string | null
          tenant_id: string
          title_contains: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          meetings?: string
          minutes_before: number
          sound?: string | null
          tenant_id: string
          title_contains?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          meetings?: string
          minutes_before?: number
          sound?: string | null
          tenant_id?: string
          title_contains?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_meeting_rules_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      phone_reminders: {
        Row: {
          cancelled_at: string | null
          created_at: string
          done_for: string | null
          id: string
          minutes_before: number
          ring_at: string | null
          sound: string | null
          task_id: string | null
          tenant_id: string
          text: string
          user_id: string
        }
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          done_for?: string | null
          id?: string
          minutes_before?: number
          ring_at?: string | null
          sound?: string | null
          task_id?: string | null
          tenant_id: string
          text: string
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          done_for?: string | null
          id?: string
          minutes_before?: number
          ring_at?: string | null
          sound?: string | null
          task_id?: string | null
          tenant_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_reminders_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "phone_reminders_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_requests: {
        Row: {
          arguments: Json
          created_at: string
          expires_at: string
          id: string
          needs: string
          taken_at: string | null
          tenant_id: string
          tool: string
          user_id: string
        }
        Insert: {
          arguments: Json
          created_at?: string
          expires_at?: string
          id?: string
          needs: string
          taken_at?: string | null
          tenant_id: string
          tool: string
          user_id: string
        }
        Update: {
          arguments?: Json
          created_at?: string
          expires_at?: string
          id?: string
          needs?: string
          taken_at?: string | null
          tenant_id?: string
          tool?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_requests_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      phone_ring_devices: {
        Row: {
          app: string
          app_version: string
          calendar_allowed: boolean
          device_id: string
          request_tools: string[]
          sounds_allowed: boolean
          synced_at: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          app: string
          app_version: string
          calendar_allowed: boolean
          device_id: string
          request_tools?: string[]
          sounds_allowed: boolean
          synced_at?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          app?: string
          app_version?: string
          calendar_allowed?: boolean
          device_id?: string
          request_tools?: string[]
          sounds_allowed?: boolean
          synced_at?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_ring_devices_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      processed_events: {
        Row: {
          event_key: string
          id: string
          processed_at: string
          tenant_id: string
        }
        Insert: {
          event_key: string
          id?: string
          processed_at?: string
          tenant_id: string
        }
        Update: {
          event_key?: string
          id?: string
          processed_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "processed_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      processed_webhook_messages: {
        Row: {
          completed_at: string | null
          external_message_id: string
          processed_at: string
          provider: string
          tenant_id: string
        }
        Insert: {
          completed_at?: string | null
          external_message_id: string
          processed_at?: string
          provider: string
          tenant_id: string
        }
        Update: {
          completed_at?: string | null
          external_message_id?: string
          processed_at?: string
          provider?: string
          tenant_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          agency_id: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          price: number
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          agency_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          price?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          agency_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          calendar_iframe_code: string | null
          campaigner_id: string | null
          created_at: string
          deleted_at: string | null
          email: string
          full_name: string | null
          gender: string | null
          id: string
          leads_default_view: string | null
          minime_gender: string | null
          notification_group_link: string | null
          phone: string | null
          sales_person_id: string | null
          status: string
          ui_mode: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          calendar_iframe_code?: string | null
          campaigner_id?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          full_name?: string | null
          gender?: string | null
          id: string
          leads_default_view?: string | null
          minime_gender?: string | null
          notification_group_link?: string | null
          phone?: string | null
          sales_person_id?: string | null
          status?: string
          ui_mode?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          calendar_iframe_code?: string | null
          campaigner_id?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          full_name?: string | null
          gender?: string | null
          id?: string
          leads_default_view?: string | null
          minime_gender?: string | null
          notification_group_link?: string | null
          phone?: string | null
          sales_person_id?: string | null
          status?: string
          ui_mode?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_sales_person_id_fkey"
            columns: ["sales_person_id"]
            isOneToOne: false
            referencedRelation: "sales_people"
            referencedColumns: ["id"]
          },
        ]
      }
      publishing_articles: {
        Row: {
          anchor_text: string | null
          category: string | null
          client_id: string | null
          content: Json
          created_at: string
          created_by: string | null
          customer_name: string | null
          excerpt: string | null
          faq: Json
          hero_image_url: string | null
          id: string
          image_alt: string | null
          import_id: string | null
          infographic: Json
          inline_image_url: string | null
          internal_links: Json
          live_url: string | null
          primary_keyword: string
          proposed_topic: string | null
          published_at: string | null
          row_fingerprint: string | null
          site_id: string | null
          slug: string | null
          source_month: string | null
          source_row: number | null
          source_sheet: string | null
          sources: Json
          status: string
          target_url: string | null
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          anchor_text?: string | null
          category?: string | null
          client_id?: string | null
          content?: Json
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          excerpt?: string | null
          faq?: Json
          hero_image_url?: string | null
          id?: string
          image_alt?: string | null
          import_id?: string | null
          infographic?: Json
          inline_image_url?: string | null
          internal_links?: Json
          live_url?: string | null
          primary_keyword: string
          proposed_topic?: string | null
          published_at?: string | null
          row_fingerprint?: string | null
          site_id?: string | null
          slug?: string | null
          source_month?: string | null
          source_row?: number | null
          source_sheet?: string | null
          sources?: Json
          status?: string
          target_url?: string | null
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          anchor_text?: string | null
          category?: string | null
          client_id?: string | null
          content?: Json
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          excerpt?: string | null
          faq?: Json
          hero_image_url?: string | null
          id?: string
          image_alt?: string | null
          import_id?: string | null
          infographic?: Json
          inline_image_url?: string | null
          internal_links?: Json
          live_url?: string | null
          primary_keyword?: string
          proposed_topic?: string | null
          published_at?: string | null
          row_fingerprint?: string | null
          site_id?: string | null
          slug?: string | null
          source_month?: string | null
          source_row?: number | null
          source_sheet?: string | null
          sources?: Json
          status?: string
          target_url?: string | null
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publishing_articles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishing_articles_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "publishing_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishing_articles_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "publishing_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishing_articles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publishing_imports: {
        Row: {
          created_at: string
          created_by: string | null
          duplicate_count: number
          error_message: string | null
          file_name: string
          id: string
          imported_count: number
          row_count: number
          sheet_count: number
          status: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          duplicate_count?: number
          error_message?: string | null
          file_name: string
          id?: string
          imported_count?: number
          row_count?: number
          sheet_count?: number
          status?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          duplicate_count?: number
          error_message?: string | null
          file_name?: string
          id?: string
          imported_count?: number
          row_count?: number
          sheet_count?: number
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "publishing_imports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      publishing_sites: {
        Row: {
          base_url: string | null
          categories: Json
          client_id: string | null
          connection_id: string | null
          created_at: string
          created_by: string | null
          destination_type: string
          id: string
          is_hidden: boolean
          name: string
          site_key: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          base_url?: string | null
          categories?: Json
          client_id?: string | null
          connection_id?: string | null
          created_at?: string
          created_by?: string | null
          destination_type?: string
          id?: string
          is_hidden?: boolean
          name: string
          site_key: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          base_url?: string | null
          categories?: Json
          client_id?: string | null
          connection_id?: string | null
          created_at?: string
          created_by?: string | null
          destination_type?: string
          id?: string
          is_hidden?: boolean
          name?: string
          site_key?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publishing_sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishing_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pulse_connection_acknowledgements: {
        Row: {
          acknowledged_at: string
          acknowledged_by: string | null
          client_id: string
          id: string
          kind: string
          tenant_id: string
        }
        Insert: {
          acknowledged_at?: string
          acknowledged_by?: string | null
          client_id: string
          id?: string
          kind: string
          tenant_id: string
        }
        Update: {
          acknowledged_at?: string
          acknowledged_by?: string | null
          client_id?: string
          id?: string
          kind?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pulse_connection_acknowledgements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pulse_connection_acknowledgements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pulse_instant_alert_log: {
        Row: {
          campaign_key: string | null
          client_id: string | null
          evidence: Json
          fingerprint: string | null
          id: string
          message: string
          recipient_phone: string | null
          rule_type: string
          sent_at: string
          severity_score: number | null
          tenant_id: string
        }
        Insert: {
          campaign_key?: string | null
          client_id?: string | null
          evidence?: Json
          fingerprint?: string | null
          id?: string
          message: string
          recipient_phone?: string | null
          rule_type: string
          sent_at?: string
          severity_score?: number | null
          tenant_id: string
        }
        Update: {
          campaign_key?: string | null
          client_id?: string | null
          evidence?: Json
          fingerprint?: string | null
          id?: string
          message?: string
          recipient_phone?: string | null
          rule_type?: string
          sent_at?: string
          severity_score?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pulse_instant_alert_log_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pulse_instant_alert_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_alert_logs: {
        Row: {
          alert_id: string
          id: string
          keyword_id: string | null
          message: string
          new_position: number | null
          old_position: number | null
          triggered_at: string
        }
        Insert: {
          alert_id: string
          id?: string
          keyword_id?: string | null
          message: string
          new_position?: number | null
          old_position?: number | null
          triggered_at?: string
        }
        Update: {
          alert_id?: string
          id?: string
          keyword_id?: string | null
          message?: string
          new_position?: number | null
          old_position?: number | null
          triggered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_alert_logs_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rank_tracking_alert_logs_keyword_id_fkey"
            columns: ["keyword_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_keywords"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_alerts: {
        Row: {
          alert_type: string
          created_at: string
          id: string
          is_active: boolean
          last_triggered_at: string | null
          notify_email: boolean
          notify_whatsapp: boolean
          project_id: string
          threshold: number
        }
        Insert: {
          alert_type: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          notify_email?: boolean
          notify_whatsapp?: boolean
          project_id: string
          threshold?: number
        }
        Update: {
          alert_type?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          notify_email?: boolean
          notify_whatsapp?: boolean
          project_id?: string
          threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_competitors: {
        Row: {
          created_at: string
          domain: string
          id: string
          name: string | null
          project_id: string
        }
        Insert: {
          created_at?: string
          domain: string
          id?: string
          name?: string | null
          project_id: string
        }
        Update: {
          created_at?: string
          domain?: string
          id?: string
          name?: string | null
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_competitors_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_history: {
        Row: {
          checked_at: string
          competitors_data: Json | null
          id: string
          keyword_id: string
          position: number | null
          serp_features: Json | null
          url_found: string | null
        }
        Insert: {
          checked_at?: string
          competitors_data?: Json | null
          id?: string
          keyword_id: string
          position?: number | null
          serp_features?: Json | null
          url_found?: string | null
        }
        Update: {
          checked_at?: string
          competitors_data?: Json | null
          id?: string
          keyword_id?: string
          position?: number | null
          serp_features?: Json | null
          url_found?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_history_keyword_id_fkey"
            columns: ["keyword_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_keywords"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_keywords: {
        Row: {
          best_position: number | null
          created_at: string
          current_position: number | null
          found_url: string | null
          id: string
          is_active: boolean
          keyword: string
          last_checked_at: string | null
          position_change: number | null
          previous_position: number | null
          project_id: string
          search_volume: number | null
          target_url: string | null
          updated_at: string
          worst_position: number | null
        }
        Insert: {
          best_position?: number | null
          created_at?: string
          current_position?: number | null
          found_url?: string | null
          id?: string
          is_active?: boolean
          keyword: string
          last_checked_at?: string | null
          position_change?: number | null
          previous_position?: number | null
          project_id: string
          search_volume?: number | null
          target_url?: string | null
          updated_at?: string
          worst_position?: number | null
        }
        Update: {
          best_position?: number | null
          created_at?: string
          current_position?: number | null
          found_url?: string | null
          id?: string
          is_active?: boolean
          keyword?: string
          last_checked_at?: string | null
          position_change?: number | null
          previous_position?: number | null
          project_id?: string
          search_volume?: number | null
          target_url?: string | null
          updated_at?: string
          worst_position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_keywords_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "rank_tracking_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      rank_tracking_projects: {
        Row: {
          agency_id: string | null
          check_frequency: string
          client_id: string | null
          country: string
          created_at: string
          device: string
          domain: string
          id: string
          is_active: boolean
          language: string
          last_checked_at: string | null
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          check_frequency?: string
          client_id?: string | null
          country?: string
          created_at?: string
          device?: string
          domain: string
          id?: string
          is_active?: boolean
          language?: string
          last_checked_at?: string | null
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          check_frequency?: string
          client_id?: string | null
          country?: string
          created_at?: string
          device?: string
          domain?: string
          id?: string
          is_active?: boolean
          language?: string
          last_checked_at?: string | null
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rank_tracking_projects_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rank_tracking_projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rank_tracking_projects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reconcile_findings: {
        Row: {
          aios_value: number | null
          campaign_id: string | null
          client_id: string | null
          created_at: string
          date: string | null
          details: Json
          id: string
          kind: string
          metric: string | null
          platform_value: number | null
          run_id: string
          table_id: string | null
          tenant_id: string
        }
        Insert: {
          aios_value?: number | null
          campaign_id?: string | null
          client_id?: string | null
          created_at?: string
          date?: string | null
          details?: Json
          id?: string
          kind: string
          metric?: string | null
          platform_value?: number | null
          run_id: string
          table_id?: string | null
          tenant_id: string
        }
        Update: {
          aios_value?: number | null
          campaign_id?: string | null
          client_id?: string | null
          created_at?: string
          date?: string | null
          details?: Json
          id?: string
          kind?: string
          metric?: string | null
          platform_value?: number | null
          run_id?: string
          table_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reconcile_findings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconcile_findings_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "reconcile_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconcile_findings_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconcile_findings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reconcile_runs: {
        Row: {
          client_id: string | null
          finished_at: string | null
          id: string
          platform: string | null
          started_at: string
          status: string
          summary: Json
          table_id: string | null
          tenant_id: string
          window_end: string | null
          window_start: string | null
        }
        Insert: {
          client_id?: string | null
          finished_at?: string | null
          id?: string
          platform?: string | null
          started_at?: string
          status: string
          summary?: Json
          table_id?: string | null
          tenant_id: string
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          client_id?: string | null
          finished_at?: string | null
          id?: string
          platform?: string | null
          started_at?: string
          status?: string
          summary?: Json
          table_id?: string | null
          tenant_id?: string
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reconcile_runs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconcile_runs_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconcile_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      recording_folders: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          name: string
          position: number
          tenant_id: string
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          position?: number
          tenant_id: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          position?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recording_folders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      recording_transcripts: {
        Row: {
          audio_seconds: number | null
          cost_usd: number | null
          created_at: string
          engine: string
          error: string | null
          id: string
          model: string | null
          recording_id: string
          status: string
          tenant_id: string
          transcript: string | null
          updated_at: string
        }
        Insert: {
          audio_seconds?: number | null
          cost_usd?: number | null
          created_at?: string
          engine: string
          error?: string | null
          id?: string
          model?: string | null
          recording_id: string
          status?: string
          tenant_id: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          audio_seconds?: number | null
          cost_usd?: number | null
          created_at?: string
          engine?: string
          error?: string | null
          id?: string
          model?: string | null
          recording_id?: string
          status?: string
          tenant_id?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recording_transcripts_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "zoom_recordings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recording_transcripts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      report_alerts: {
        Row: {
          comparison_type: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          is_percentage: boolean | null
          last_triggered_at: string | null
          last_triggered_data: Json | null
          metric: string
          name: string
          operator: string
          table_id: string
          tenant_id: string
          threshold: number
          updated_at: string | null
        }
        Insert: {
          comparison_type: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_percentage?: boolean | null
          last_triggered_at?: string | null
          last_triggered_data?: Json | null
          metric: string
          name: string
          operator: string
          table_id: string
          tenant_id: string
          threshold: number
          updated_at?: string | null
        }
        Update: {
          comparison_type?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_percentage?: boolean | null
          last_triggered_at?: string | null
          last_triggered_data?: Json | null
          metric?: string
          name?: string
          operator?: string
          table_id?: string
          tenant_id?: string
          threshold?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_alerts_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_alerts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      report_deliveries: {
        Row: {
          channels: string[]
          client_id: string
          created_at: string
          details: Json
          id: string
          schedule_id: string | null
          status: string
          target_id: string
          target_type: string
          tenant_id: string
        }
        Insert: {
          channels?: string[]
          client_id: string
          created_at?: string
          details?: Json
          id?: string
          schedule_id?: string | null
          status: string
          target_id: string
          target_type: string
          tenant_id: string
        }
        Update: {
          channels?: string[]
          client_id?: string
          created_at?: string
          details?: Json
          id?: string
          schedule_id?: string | null
          status?: string
          target_id?: string
          target_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_deliveries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "report_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_deliveries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      report_schedules: {
        Row: {
          channels: string[]
          client_id: string
          created_at: string
          created_by: string | null
          dashboard_id: string | null
          day_of_month: number | null
          day_of_week: number | null
          email_recipients: string[]
          email_subject: string | null
          enabled: boolean
          frequency: string
          id: string
          last_run_at: string | null
          locked_at: string | null
          message: string | null
          next_run_at: string | null
          phone: string | null
          send_time: string
          table_id: string | null
          target_type: string
          tenant_id: string
          timezone: string
          updated_at: string
          whatsapp_group_id: string | null
          whatsapp_integration_id: string | null
        }
        Insert: {
          channels?: string[]
          client_id: string
          created_at?: string
          created_by?: string | null
          dashboard_id?: string | null
          day_of_month?: number | null
          day_of_week?: number | null
          email_recipients?: string[]
          email_subject?: string | null
          enabled?: boolean
          frequency?: string
          id?: string
          last_run_at?: string | null
          locked_at?: string | null
          message?: string | null
          next_run_at?: string | null
          phone?: string | null
          send_time?: string
          table_id?: string | null
          target_type: string
          tenant_id: string
          timezone?: string
          updated_at?: string
          whatsapp_group_id?: string | null
          whatsapp_integration_id?: string | null
        }
        Update: {
          channels?: string[]
          client_id?: string
          created_at?: string
          created_by?: string | null
          dashboard_id?: string | null
          day_of_month?: number | null
          day_of_week?: number | null
          email_recipients?: string[]
          email_subject?: string | null
          enabled?: boolean
          frequency?: string
          id?: string
          last_run_at?: string | null
          locked_at?: string | null
          message?: string | null
          next_run_at?: string | null
          phone?: string | null
          send_time?: string
          table_id?: string | null
          target_type?: string
          tenant_id?: string
          timezone?: string
          updated_at?: string
          whatsapp_group_id?: string | null
          whatsapp_integration_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_schedules_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_dashboard_id_fkey"
            columns: ["dashboard_id"]
            isOneToOne: false
            referencedRelation: "crm_dashboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_whatsapp_group_id_fkey"
            columns: ["whatsapp_group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_whatsapp_integration_id_fkey"
            columns: ["whatsapp_integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_people: {
        Row: {
          active: boolean
          agency_id: string
          created_at: string
          email: string | null
          folder_link: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          agency_id: string
          created_at?: string
          email?: string | null
          folder_link?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          agency_id?: string
          created_at?: string
          email?: string | null
          folder_link?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_people_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_people_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_person_agencies: {
        Row: {
          agency_id: string
          created_at: string
          id: string
          sales_person_id: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          id?: string
          sales_person_id: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          id?: string
          sales_person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_person_agencies_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_person_agencies_sales_person_id_fkey"
            columns: ["sales_person_id"]
            isOneToOne: false
            referencedRelation: "sales_people"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_call_snapshots: {
        Row: {
          category: string
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          incoming_count: number
          is_manual: boolean
          note: string | null
          period_end: string
          period_start: string
          synced_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category: string
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          incoming_count?: number
          is_manual?: boolean
          note?: string | null
          period_end: string
          period_start: string
          synced_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          incoming_count?: number
          is_manual?: boolean
          note?: string | null
          period_end?: string
          period_start?: string
          synced_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      seo_geo_calendar_entries: {
        Row: {
          angle: string | null
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          approved_by_carmen: boolean
          client_id: string
          cluster: string | null
          content_html: string | null
          content_type: string | null
          created_at: string
          excerpt: string | null
          generation_status: string
          geo_questions: Json
          id: string
          intent: string | null
          live_url: string | null
          meta_description: string | null
          plan_index: number | null
          primary_keyword: string | null
          publish_error: string | null
          published_at: string | null
          scheduled_date: string
          tenant_id: string
          title: string
          title_draft: string | null
          updated_at: string
          wordpress_post_id: string | null
          work_item_id: string
        }
        Insert: {
          angle?: string | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          approved_by_carmen?: boolean
          client_id: string
          cluster?: string | null
          content_html?: string | null
          content_type?: string | null
          created_at?: string
          excerpt?: string | null
          generation_status?: string
          geo_questions?: Json
          id?: string
          intent?: string | null
          live_url?: string | null
          meta_description?: string | null
          plan_index?: number | null
          primary_keyword?: string | null
          publish_error?: string | null
          published_at?: string | null
          scheduled_date: string
          tenant_id: string
          title: string
          title_draft?: string | null
          updated_at?: string
          wordpress_post_id?: string | null
          work_item_id: string
        }
        Update: {
          angle?: string | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          approved_by_carmen?: boolean
          client_id?: string
          cluster?: string | null
          content_html?: string | null
          content_type?: string | null
          created_at?: string
          excerpt?: string | null
          generation_status?: string
          geo_questions?: Json
          id?: string
          intent?: string | null
          live_url?: string | null
          meta_description?: string | null
          plan_index?: number | null
          primary_keyword?: string | null
          publish_error?: string | null
          published_at?: string | null
          scheduled_date?: string
          tenant_id?: string
          title?: string
          title_draft?: string | null
          updated_at?: string
          wordpress_post_id?: string | null
          work_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_geo_calendar_entries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_calendar_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_calendar_entries_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_geo_keywords: {
        Row: {
          client_id: string
          created_at: string
          evidence: string | null
          id: string
          intent: string | null
          keyword: string
          metadata: Json
          priority: string | null
          promoted: boolean
          sort_order: number
          source: string
          tenant_id: string
          updated_at: string
          work_item_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          evidence?: string | null
          id?: string
          intent?: string | null
          keyword: string
          metadata?: Json
          priority?: string | null
          promoted?: boolean
          sort_order?: number
          source?: string
          tenant_id: string
          updated_at?: string
          work_item_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          evidence?: string | null
          id?: string
          intent?: string | null
          keyword?: string
          metadata?: Json
          priority?: string | null
          promoted?: boolean
          sort_order?: number
          source?: string
          tenant_id?: string
          updated_at?: string
          work_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_geo_keywords_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_keywords_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_keywords_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_geo_programs: {
        Row: {
          auto_approve: boolean
          client_id: string
          created_at: string
          horizon_months: number
          id: string
          tenant_id: string
          updated_at: string
          wordpress_site_id: string | null
          work_item_id: string
        }
        Insert: {
          auto_approve?: boolean
          client_id: string
          created_at?: string
          horizon_months?: number
          id?: string
          tenant_id: string
          updated_at?: string
          wordpress_site_id?: string | null
          work_item_id: string
        }
        Update: {
          auto_approve?: boolean
          client_id?: string
          created_at?: string
          horizon_months?: number
          id?: string
          tenant_id?: string
          updated_at?: string
          wordpress_site_id?: string | null
          work_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_geo_programs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_programs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_programs_wordpress_site_id_fkey"
            columns: ["wordpress_site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_geo_programs_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: true
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_monthly_shares: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          month: string
          share_token: string
          snapshot: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          month: string
          share_token?: string
          snapshot?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          month?: string
          share_token?: string
          snapshot?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seo_monthly_shares_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_monthly_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_monthly_updates: {
        Row: {
          client_id: string
          created_at: string
          id: string
          month: string
          notes: string | null
          status: Database["public"]["Enums"]["seo_monthly_status"]
          tenant_id: string
          updated_by: string | null
          work: Json
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          month: string
          notes?: string | null
          status: Database["public"]["Enums"]["seo_monthly_status"]
          tenant_id: string
          updated_by?: string | null
          work?: Json
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          month?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["seo_monthly_status"]
          tenant_id?: string
          updated_by?: string | null
          work?: Json
        }
        Relationships: [
          {
            foreignKeyName: "seo_monthly_updates_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seo_monthly_updates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_share_response_cache: {
        Row: {
          created_at: string
          expires_at: string
          payload: Json
          share_token: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          payload: Json
          share_token: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          payload?: Json
          share_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_health_checks: {
        Row: {
          checked_at: string
          detail: string | null
          id: string
          latency_ms: number | null
          service: string
          status: string
          tenant_id: string | null
        }
        Insert: {
          checked_at?: string
          detail?: string | null
          id?: string
          latency_ms?: number | null
          service: string
          status: string
          tenant_id?: string | null
        }
        Update: {
          checked_at?: string
          detail?: string | null
          id?: string
          latency_ms?: number | null
          service?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: []
      }
      signature_documents: {
        Row: {
          business_stamp_company_id: string | null
          business_stamp_name: string | null
          client_id: string | null
          completed_at: string | null
          content: string | null
          created_at: string | null
          created_by: string
          document_fields: Json
          document_type: string
          file_url: string | null
          id: string
          is_template: boolean
          lead_id: string | null
          saved_to_entity_at: string | null
          signed_file_url: string | null
          status: string
          template_name: string | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          business_stamp_company_id?: string | null
          business_stamp_name?: string | null
          client_id?: string | null
          completed_at?: string | null
          content?: string | null
          created_at?: string | null
          created_by: string
          document_fields?: Json
          document_type?: string
          file_url?: string | null
          id?: string
          is_template?: boolean
          lead_id?: string | null
          saved_to_entity_at?: string | null
          signed_file_url?: string | null
          status?: string
          template_name?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          business_stamp_company_id?: string | null
          business_stamp_name?: string | null
          client_id?: string | null
          completed_at?: string | null
          content?: string | null
          created_at?: string | null
          created_by?: string
          document_fields?: Json
          document_type?: string
          file_url?: string | null
          id?: string
          is_template?: boolean
          lead_id?: string | null
          saved_to_entity_at?: string | null
          signed_file_url?: string | null
          status?: string
          template_name?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signature_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_documents_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_events: {
        Row: {
          created_at: string
          document_id: string
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          recipient_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          document_id: string
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          recipient_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          recipient_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signature_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "signature_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "signature_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      signature_recipients: {
        Row: {
          created_at: string | null
          document_id: string
          email: string
          field_values: Json
          id: string
          ip_address: string | null
          name: string
          role: string | null
          sign_order: number | null
          sign_token: string | null
          signature_data: string | null
          signature_position: Json | null
          signed_at: string | null
          status: string
          tenant_id: string
          viewed_at: string | null
        }
        Insert: {
          created_at?: string | null
          document_id: string
          email: string
          field_values?: Json
          id?: string
          ip_address?: string | null
          name: string
          role?: string | null
          sign_order?: number | null
          sign_token?: string | null
          signature_data?: string | null
          signature_position?: Json | null
          signed_at?: string | null
          status?: string
          tenant_id: string
          viewed_at?: string | null
        }
        Update: {
          created_at?: string | null
          document_id?: string
          email?: string
          field_values?: Json
          id?: string
          ip_address?: string | null
          name?: string
          role?: string | null
          sign_order?: number | null
          sign_token?: string | null
          signature_data?: string | null
          signature_position?: Json | null
          signed_at?: string | null
          status?: string
          tenant_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signature_recipients_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "signature_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signature_recipients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      site_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: number
          role: string
          session_id: string
          tenant_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: never
          role: string
          session_id: string
          tenant_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: never
          role?: string
          session_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "site_chat_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_chat_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      site_chat_sessions: {
        Row: {
          created_at: string
          id: string
          ip_hash: string
          lead_claimed_at: string | null
          lead_id: string | null
          lead_phone: string | null
          page: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          ip_hash: string
          lead_claimed_at?: string | null
          lead_id?: string | null
          lead_phone?: string | null
          page?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string
          lead_claimed_at?: string | null
          lead_id?: string | null
          lead_phone?: string | null
          page?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_chat_sessions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_chat_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      site_document_revisions: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string
          content: Json
          created_at: string
          document_id: string
          id: number
          tenant_id: string
          version: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind: string
          content: Json
          created_at?: string
          document_id: string
          id?: never
          tenant_id: string
          version: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string
          content?: Json
          created_at?: string
          document_id?: string
          id?: never
          tenant_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "site_document_revisions_document_fkey"
            columns: ["document_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "site_documents"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      site_documents: {
        Row: {
          created_at: string
          draft: Json
          id: string
          kind: string
          published: Json | null
          published_at: string | null
          published_by: string | null
          published_version: number | null
          site_id: string
          slug: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          draft: Json
          id?: string
          kind: string
          published?: Json | null
          published_at?: string | null
          published_by?: string | null
          published_version?: number | null
          site_id: string
          slug: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          draft?: Json
          id?: string
          kind?: string
          published?: Json | null
          published_at?: string | null
          published_by?: string | null
          published_version?: number | null
          site_id?: string
          slug?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "site_documents_site_fkey"
            columns: ["site_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "site_sites"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      site_events: {
        Row: {
          event_category: string | null
          event_data: Json | null
          event_label: string | null
          event_name: string
          event_value: number | null
          id: string
          occurred_at: string
          page_url: string | null
          session_id: string
          tenant_id: string
          tracking_config_id: string
          visitor_id: string
        }
        Insert: {
          event_category?: string | null
          event_data?: Json | null
          event_label?: string | null
          event_name: string
          event_value?: number | null
          id?: string
          occurred_at?: string
          page_url?: string | null
          session_id: string
          tenant_id: string
          tracking_config_id: string
          visitor_id: string
        }
        Update: {
          event_category?: string | null
          event_data?: Json | null
          event_label?: string | null
          event_name?: string
          event_value?: number | null
          id?: string
          occurred_at?: string
          page_url?: string | null
          session_id?: string
          tenant_id?: string
          tracking_config_id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "site_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_events_tracking_config_id_fkey"
            columns: ["tracking_config_id"]
            isOneToOne: false
            referencedRelation: "site_tracking_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_events_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "site_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      site_media: {
        Row: {
          alt: string
          created_at: string
          height: number | null
          id: string
          kind: string
          path: string
          site_id: string
          tenant_id: string
          uploaded_by: string | null
          width: number | null
        }
        Insert: {
          alt?: string
          created_at?: string
          height?: number | null
          id?: string
          kind: string
          path: string
          site_id: string
          tenant_id: string
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          alt?: string
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          path?: string
          site_id?: string
          tenant_id?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "site_media_site_fkey"
            columns: ["site_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "site_sites"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      site_pageviews: {
        Row: {
          id: string
          left_at: string | null
          page_path: string | null
          page_title: string | null
          page_url: string
          scroll_depth: number | null
          session_id: string
          tenant_id: string
          time_on_page: number | null
          tracking_config_id: string
          viewed_at: string
          visitor_id: string
        }
        Insert: {
          id?: string
          left_at?: string | null
          page_path?: string | null
          page_title?: string | null
          page_url: string
          scroll_depth?: number | null
          session_id: string
          tenant_id: string
          time_on_page?: number | null
          tracking_config_id: string
          viewed_at?: string
          visitor_id: string
        }
        Update: {
          id?: string
          left_at?: string | null
          page_path?: string | null
          page_title?: string | null
          page_url?: string
          scroll_depth?: number | null
          session_id?: string
          tenant_id?: string
          time_on_page?: number | null
          tracking_config_id?: string
          viewed_at?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_pageviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "site_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_pageviews_tracking_config_id_fkey"
            columns: ["tracking_config_id"]
            isOneToOne: false
            referencedRelation: "site_tracking_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_pageviews_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "site_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      site_preview_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          site_id: string
          tenant_id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          site_id: string
          tenant_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          site_id?: string
          tenant_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_preview_tokens_site_fkey"
            columns: ["site_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "site_sites"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      site_sessions: {
        Row: {
          browser: string | null
          city: string | null
          country: string | null
          created_at: string
          device_type: string | null
          duration_seconds: number | null
          ended_at: string | null
          exit_page: string | null
          id: string
          is_bounce: boolean | null
          landing_page: string | null
          os: string | null
          page_count: number | null
          referrer: string | null
          screen_resolution: string | null
          started_at: string
          tenant_id: string
          tracking_config_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string
        }
        Insert: {
          browser?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          exit_page?: string | null
          id?: string
          is_bounce?: boolean | null
          landing_page?: string | null
          os?: string | null
          page_count?: number | null
          referrer?: string | null
          screen_resolution?: string | null
          started_at?: string
          tenant_id: string
          tracking_config_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id: string
        }
        Update: {
          browser?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          exit_page?: string | null
          id?: string
          is_bounce?: boolean | null
          landing_page?: string | null
          os?: string | null
          page_count?: number | null
          referrer?: string | null
          screen_resolution?: string | null
          started_at?: string
          tenant_id?: string
          tracking_config_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_sessions_tracking_config_id_fkey"
            columns: ["tracking_config_id"]
            isOneToOne: false
            referencedRelation: "site_tracking_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_sessions_visitor_id_fkey"
            columns: ["visitor_id"]
            isOneToOne: false
            referencedRelation: "site_visitors"
            referencedColumns: ["id"]
          },
        ]
      }
      site_sites: {
        Row: {
          created_at: string
          id: string
          key: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      site_tracking_configs: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          is_active: boolean | null
          settings: Json | null
          tenant_id: string
          tracking_id: string | null
          updated_at: string
          website_domain: string | null
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          settings?: Json | null
          tenant_id: string
          tracking_id?: string | null
          updated_at?: string
          website_domain?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          settings?: Json | null
          tenant_id?: string
          tracking_id?: string | null
          updated_at?: string
          website_domain?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_tracking_configs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      site_visitors: {
        Row: {
          client_id: string | null
          client_id_ref: string | null
          created_at: string
          first_utm: Json | null
          first_visit: string
          id: string
          last_visit: string
          lead_id: string | null
          tenant_id: string
          tracking_config_id: string
          visit_count: number | null
          visitor_fingerprint: string
        }
        Insert: {
          client_id?: string | null
          client_id_ref?: string | null
          created_at?: string
          first_utm?: Json | null
          first_visit?: string
          id?: string
          last_visit?: string
          lead_id?: string | null
          tenant_id: string
          tracking_config_id: string
          visit_count?: number | null
          visitor_fingerprint: string
        }
        Update: {
          client_id?: string | null
          client_id_ref?: string | null
          created_at?: string
          first_utm?: Json | null
          first_visit?: string
          id?: string
          last_visit?: string
          lead_id?: string | null
          tenant_id?: string
          tracking_config_id?: string
          visit_count?: number | null
          visitor_fingerprint?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_visitors_client_id_ref_fkey"
            columns: ["client_id_ref"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visitors_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_visitors_tracking_config_id_fkey"
            columns: ["tracking_config_id"]
            isOneToOne: false
            referencedRelation: "site_tracking_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      social_comments: {
        Row: {
          author_id: string | null
          author_name: string | null
          client_id: string | null
          created_at: string
          created_at_external: string | null
          external_comment_id: string
          external_post_id: string | null
          hidden_at: string | null
          id: string
          is_from_page: boolean | null
          message: string | null
          page_id: string | null
          parent_comment_id: string | null
          platform: string
          replied_at: string | null
          reply_text: string | null
          sentiment: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          author_name?: string | null
          client_id?: string | null
          created_at?: string
          created_at_external?: string | null
          external_comment_id: string
          external_post_id?: string | null
          hidden_at?: string | null
          id?: string
          is_from_page?: boolean | null
          message?: string | null
          page_id?: string | null
          parent_comment_id?: string | null
          platform: string
          replied_at?: string | null
          reply_text?: string | null
          sentiment?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          client_id?: string | null
          created_at?: string
          created_at_external?: string | null
          external_comment_id?: string
          external_post_id?: string | null
          hidden_at?: string | null
          id?: string
          is_from_page?: boolean | null
          message?: string | null
          page_id?: string | null
          parent_comment_id?: string | null
          platform?: string
          replied_at?: string | null
          reply_text?: string | null
          sentiment?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_comments_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "social_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      social_gantt_posts: {
        Row: {
          copy_prompt: string | null
          copy_text: string | null
          created_at: string
          creative_prompt: string | null
          creative_url: string | null
          id: string
          notes: string | null
          platform: string
          scheduled_date: string
          status: string
          tenant_id: string
          topic: string
          updated_at: string
        }
        Insert: {
          copy_prompt?: string | null
          copy_text?: string | null
          created_at?: string
          creative_prompt?: string | null
          creative_url?: string | null
          id?: string
          notes?: string | null
          platform: string
          scheduled_date: string
          status?: string
          tenant_id: string
          topic: string
          updated_at?: string
        }
        Update: {
          copy_prompt?: string | null
          copy_text?: string | null
          created_at?: string
          creative_prompt?: string | null
          creative_url?: string | null
          id?: string
          notes?: string | null
          platform?: string
          scheduled_date?: string
          status?: string
          tenant_id?: string
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_gantt_posts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_channels: {
        Row: {
          access_token: string | null
          avatar_url: string | null
          channel_id: string | null
          channel_name: string
          created_at: string | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          platform: string
          refresh_token: string | null
          tenant_id: string
          token_expires_at: string | null
          updated_at: string | null
        }
        Insert: {
          access_token?: string | null
          avatar_url?: string | null
          channel_id?: string | null
          channel_name: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          platform: string
          refresh_token?: string | null
          tenant_id: string
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Update: {
          access_token?: string | null
          avatar_url?: string | null
          channel_id?: string | null
          channel_name?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          platform?: string
          refresh_token?: string | null
          tenant_id?: string
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_media_channels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_post_channels: {
        Row: {
          channel_id: string
          created_at: string | null
          error_message: string | null
          id: string
          platform_post_id: string | null
          post_id: string
          published_at: string | null
          status: string
        }
        Insert: {
          channel_id: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          platform_post_id?: string | null
          post_id: string
          published_at?: string | null
          status?: string
        }
        Update: {
          channel_id?: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          platform_post_id?: string | null
          post_id?: string
          published_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_media_post_channels_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "social_media_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_media_post_channels_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_media_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_posts: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          error_message: string | null
          id: string
          media_urls: string[] | null
          metadata: Json | null
          post_type: string
          publish_to_wordpress: boolean | null
          published_at: string | null
          scheduled_at: string | null
          status: string
          tenant_id: string
          title: string | null
          updated_at: string | null
          wordpress_post_id: string | null
          wordpress_site_url: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          id?: string
          media_urls?: string[] | null
          metadata?: Json | null
          post_type?: string
          publish_to_wordpress?: boolean | null
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          tenant_id: string
          title?: string | null
          updated_at?: string | null
          wordpress_post_id?: string | null
          wordpress_site_url?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          error_message?: string | null
          id?: string
          media_urls?: string[] | null
          metadata?: Json | null
          post_type?: string
          publish_to_wordpress?: boolean | null
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string | null
          wordpress_post_id?: string | null
          wordpress_site_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_media_posts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_wordpress_sites: {
        Row: {
          agency_id: string | null
          app_password: string
          campaign_form_mapping: Json | null
          campaign_url_mapping: Json | null
          client_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          last_woocommerce_sync_at: string | null
          notes: string | null
          site_name: string | null
          site_url: string
          tenant_id: string
          updated_at: string | null
          username: string
          woo_consumer_key: string | null
          woo_consumer_secret: string | null
          woo_last_sync_at: string | null
          woo_sync_enabled: boolean
          woocommerce_consumer_key: string | null
          woocommerce_consumer_secret: string | null
          woocommerce_enabled: boolean
        }
        Insert: {
          agency_id?: string | null
          app_password: string
          campaign_form_mapping?: Json | null
          campaign_url_mapping?: Json | null
          client_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_woocommerce_sync_at?: string | null
          notes?: string | null
          site_name?: string | null
          site_url: string
          tenant_id: string
          updated_at?: string | null
          username: string
          woo_consumer_key?: string | null
          woo_consumer_secret?: string | null
          woo_last_sync_at?: string | null
          woo_sync_enabled?: boolean
          woocommerce_consumer_key?: string | null
          woocommerce_consumer_secret?: string | null
          woocommerce_enabled?: boolean
        }
        Update: {
          agency_id?: string | null
          app_password?: string
          campaign_form_mapping?: Json | null
          campaign_url_mapping?: Json | null
          client_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_woocommerce_sync_at?: string | null
          notes?: string | null
          site_name?: string | null
          site_url?: string
          tenant_id?: string
          updated_at?: string | null
          username?: string
          woo_consumer_key?: string | null
          woo_consumer_secret?: string | null
          woo_last_sync_at?: string | null
          woo_sync_enabled?: boolean
          woocommerce_consumer_key?: string | null
          woocommerce_consumer_secret?: string | null
          woocommerce_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "social_media_wordpress_sites_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_media_wordpress_sites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_media_wordpress_sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_pages: {
        Row: {
          category: string | null
          client_id: string | null
          created_at: string
          id: string
          ig_business_id: string | null
          is_active: boolean | null
          metadata: Json | null
          page_access_token: string | null
          page_id: string
          page_name: string | null
          picture_url: string | null
          platform: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          id?: string
          ig_business_id?: string | null
          is_active?: boolean | null
          metadata?: Json | null
          page_access_token?: string | null
          page_id: string
          page_name?: string | null
          picture_url?: string | null
          platform: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          client_id?: string | null
          created_at?: string
          id?: string
          ig_business_id?: string | null
          is_active?: boolean | null
          metadata?: Json | null
          page_access_token?: string | null
          page_id?: string
          page_name?: string | null
          picture_url?: string | null
          platform?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_pages_shared_tenants: {
        Row: {
          id: string
          shared_at: string
          shared_by: string | null
          social_page_id: string
          tenant_id: string
        }
        Insert: {
          id?: string
          shared_at?: string
          shared_by?: string | null
          social_page_id: string
          tenant_id: string
        }
        Update: {
          id?: string
          shared_at?: string
          shared_by?: string | null
          social_page_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_pages_shared_tenants_social_page_id_fkey"
            columns: ["social_page_id"]
            isOneToOne: false
            referencedRelation: "social_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_pages_shared_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_publications: {
        Row: {
          caption: string | null
          client_id: string | null
          created_at: string
          error_message: string | null
          external_id: string | null
          id: string
          media_url: string | null
          page_id: string | null
          permalink: string | null
          platform: string
          post_type: string
          published_at: string | null
          published_by: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          caption?: string | null
          client_id?: string | null
          created_at?: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          media_url?: string | null
          page_id?: string | null
          permalink?: string | null
          platform: string
          post_type: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          caption?: string | null
          client_id?: string | null
          created_at?: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          media_url?: string | null
          page_id?: string | null
          permalink?: string | null
          platform?: string
          post_type?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_publications_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "social_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoices: {
        Row: {
          ai_extracted: boolean
          created_at: string
          currency: string | null
          file_name: string | null
          file_path: string | null
          file_url: string | null
          gmail_message_id: string | null
          gmail_part_id: string | null
          id: string
          invoice_amount: number
          invoice_date: string | null
          invoice_month: string
          invoice_name: string
          invoice_number: string | null
          needs_review: boolean
          notes: string | null
          supplier_id: string
          tenant_id: string
          vat_amount: number | null
        }
        Insert: {
          ai_extracted?: boolean
          created_at?: string
          currency?: string | null
          file_name?: string | null
          file_path?: string | null
          file_url?: string | null
          gmail_message_id?: string | null
          gmail_part_id?: string | null
          id?: string
          invoice_amount?: number
          invoice_date?: string | null
          invoice_month?: string
          invoice_name?: string
          invoice_number?: string | null
          needs_review?: boolean
          notes?: string | null
          supplier_id: string
          tenant_id: string
          vat_amount?: number | null
        }
        Update: {
          ai_extracted?: boolean
          created_at?: string
          currency?: string | null
          file_name?: string | null
          file_path?: string | null
          file_url?: string | null
          gmail_message_id?: string | null
          gmail_part_id?: string | null
          id?: string
          invoice_amount?: number
          invoice_date?: string | null
          invoice_month?: string
          invoice_name?: string
          invoice_number?: string | null
          needs_review?: boolean
          notes?: string | null
          supplier_id?: string
          tenant_id?: string
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          agency_id_1: string | null
          agency_id_2: string | null
          agency_id_3: string | null
          created_at: string
          email: string | null
          folder_link: string | null
          id: string
          name: string
          notes: string | null
          payment: number | null
          payment_1: number | null
          payment_2: number | null
          payment_3: number | null
          phone: string | null
          related_campaigner_id: string | null
          tenant_id: string | null
          type: Database["public"]["Enums"]["supplier_type"]
          updated_at: string
        }
        Insert: {
          agency_id_1?: string | null
          agency_id_2?: string | null
          agency_id_3?: string | null
          created_at?: string
          email?: string | null
          folder_link?: string | null
          id?: string
          name: string
          notes?: string | null
          payment?: number | null
          payment_1?: number | null
          payment_2?: number | null
          payment_3?: number | null
          phone?: string | null
          related_campaigner_id?: string | null
          tenant_id?: string | null
          type: Database["public"]["Enums"]["supplier_type"]
          updated_at?: string
        }
        Update: {
          agency_id_1?: string | null
          agency_id_2?: string | null
          agency_id_3?: string | null
          created_at?: string
          email?: string | null
          folder_link?: string | null
          id?: string
          name?: string
          notes?: string | null
          payment?: number | null
          payment_1?: number | null
          payment_2?: number | null
          payment_3?: number | null
          phone?: string | null
          related_campaigner_id?: string | null
          tenant_id?: string | null
          type?: Database["public"]["Enums"]["supplier_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_agency_id_1_fkey"
            columns: ["agency_id_1"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_agency_id_2_fkey"
            columns: ["agency_id_2"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_agency_id_3_fkey"
            columns: ["agency_id_3"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_related_campaigner_id_fkey"
            columns: ["related_campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          job_type: string
          progress: Json
          settings: Json
          started_at: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          job_type?: string
          progress?: Json
          settings?: Json
          started_at?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          job_type?: string
          progress?: Json
          settings?: Json
          started_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_jobs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_shares: {
        Row: {
          allowed_emails: string[] | null
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          share_token: string
          table_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          allowed_emails?: string[] | null
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          share_token?: string
          table_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          allowed_emails?: string[] | null
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          share_token?: string
          table_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_shares_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "crm_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_shares_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      task_checklist_items: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_done: boolean
          sort_order: number
          task_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_checklist_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_checklist_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      task_collaborators: {
        Row: {
          added_at: string
          added_by: string | null
          campaigner_id: string
          id: string
          task_id: string
          tenant_id: string
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          campaigner_id: string
          id?: string
          task_id: string
          tenant_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          campaigner_id?: string
          id?: string
          task_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_collaborators_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_collaborators_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_collaborators_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      task_notification_deliveries: {
        Row: {
          delivered_at: string
          notification_type: string
          recipient_key: string
          task_id: string
        }
        Insert: {
          delivered_at?: string
          notification_type: string
          recipient_key?: string
          task_id: string
        }
        Update: {
          delivered_at?: string
          notification_type?: string
          recipient_key?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_notification_deliveries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_notification_holds: {
        Row: {
          created_at: string
          hold_key: string
          hold_reason: string
          hold_until: string
          id: string
          notification_type: string
          release_result: Json | null
          released_at: string | null
          request_body: Json
          task_id: string
        }
        Insert: {
          created_at?: string
          hold_key?: string
          hold_reason?: string
          hold_until: string
          id?: string
          notification_type: string
          release_result?: Json | null
          released_at?: string | null
          request_body: Json
          task_id: string
        }
        Update: {
          created_at?: string
          hold_key?: string
          hold_reason?: string
          hold_until?: string
          id?: string
          notification_type?: string
          release_result?: Json | null
          released_at?: string | null
          request_body?: Json
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_notification_holds_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_updates: {
        Row: {
          attachments: Json | null
          content: string
          created_at: string
          id: string
          task_id: string
          update_type: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attachments?: Json | null
          content: string
          created_at?: string
          id?: string
          task_id: string
          update_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attachments?: Json | null
          content?: string
          created_at?: string
          id?: string
          task_id?: string
          update_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_updates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          agency_id: string
          assigned_agent: string | null
          assignment_notification_sent_at: string | null
          attachments: Json
          campaigner_id: string | null
          client_id: string | null
          completion_creator_notified_at: string | null
          created_at: string
          created_by: string | null
          cursor_session_id: string | null
          cursor_session_url: string | null
          due_date: string | null
          due_time: string | null
          duration_minutes: number | null
          goal_id: string | null
          google_calendar_event_id: string | null
          high_priority_creator_notified_at: string | null
          high_priority_reminder_sent_at: string | null
          id: string
          impersonated_by: string | null
          lead_id: string | null
          meeting_summary_task_id: string | null
          notes: string | null
          overdue_creator_notified_at: string | null
          overdue_notified_at: string | null
          priority: number
          recurrence_frequency: string | null
          recurrence_interval: number
          recurrence_monthday: number | null
          recurrence_previous_task_id: string | null
          recurrence_series_id: string | null
          recurrence_weekday: number | null
          sales_person_id: string | null
          self_reminder_at: string | null
          self_reminder_sent_at: string | null
          sort_order: number | null
          status: Database["public"]["Enums"]["task_status"]
          target_date: string | null
          task_type: Database["public"]["Enums"]["task_type"] | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          agency_id: string
          assigned_agent?: string | null
          assignment_notification_sent_at?: string | null
          attachments?: Json
          campaigner_id?: string | null
          client_id?: string | null
          completion_creator_notified_at?: string | null
          created_at?: string
          created_by?: string | null
          cursor_session_id?: string | null
          cursor_session_url?: string | null
          due_date?: string | null
          due_time?: string | null
          duration_minutes?: number | null
          goal_id?: string | null
          google_calendar_event_id?: string | null
          high_priority_creator_notified_at?: string | null
          high_priority_reminder_sent_at?: string | null
          id?: string
          impersonated_by?: string | null
          lead_id?: string | null
          meeting_summary_task_id?: string | null
          notes?: string | null
          overdue_creator_notified_at?: string | null
          overdue_notified_at?: string | null
          priority?: number
          recurrence_frequency?: string | null
          recurrence_interval?: number
          recurrence_monthday?: number | null
          recurrence_previous_task_id?: string | null
          recurrence_series_id?: string | null
          recurrence_weekday?: number | null
          sales_person_id?: string | null
          self_reminder_at?: string | null
          self_reminder_sent_at?: string | null
          sort_order?: number | null
          status?: Database["public"]["Enums"]["task_status"]
          target_date?: string | null
          task_type?: Database["public"]["Enums"]["task_type"] | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          agency_id?: string
          assigned_agent?: string | null
          assignment_notification_sent_at?: string | null
          attachments?: Json
          campaigner_id?: string | null
          client_id?: string | null
          completion_creator_notified_at?: string | null
          created_at?: string
          created_by?: string | null
          cursor_session_id?: string | null
          cursor_session_url?: string | null
          due_date?: string | null
          due_time?: string | null
          duration_minutes?: number | null
          goal_id?: string | null
          google_calendar_event_id?: string | null
          high_priority_creator_notified_at?: string | null
          high_priority_reminder_sent_at?: string | null
          id?: string
          impersonated_by?: string | null
          lead_id?: string | null
          meeting_summary_task_id?: string | null
          notes?: string | null
          overdue_creator_notified_at?: string | null
          overdue_notified_at?: string | null
          priority?: number
          recurrence_frequency?: string | null
          recurrence_interval?: number
          recurrence_monthday?: number | null
          recurrence_previous_task_id?: string | null
          recurrence_series_id?: string | null
          recurrence_weekday?: number | null
          sales_person_id?: string | null
          self_reminder_at?: string | null
          self_reminder_sent_at?: string | null
          sort_order?: number | null
          status?: Database["public"]["Enums"]["task_status"]
          target_date?: string | null
          task_type?: Database["public"]["Enums"]["task_type"] | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_meeting_summary_task_id_fkey"
            columns: ["meeting_summary_task_id"]
            isOneToOne: false
            referencedRelation: "meeting_summary_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_recurrence_previous_task_id_fkey"
            columns: ["recurrence_previous_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_sales_person_id_fkey"
            columns: ["sales_person_id"]
            isOneToOne: false
            referencedRelation: "sales_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_channel_categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_channel_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_channel_invites: {
        Row: {
          channel_id: string
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          tenant_id: string
          token: string
        }
        Insert: {
          channel_id: string
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          tenant_id: string
          token?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          tenant_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_channel_invites_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_invites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_channel_members: {
        Row: {
          channel_id: string
          id: string
          joined_at: string
          notify_enabled: boolean | null
          notify_override_group: string | null
          notify_override_phone: string | null
          role: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          channel_id: string
          id?: string
          joined_at?: string
          notify_enabled?: boolean | null
          notify_override_group?: string | null
          notify_override_phone?: string | null
          role?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          channel_id?: string
          id?: string
          joined_at?: string
          notify_enabled?: boolean | null
          notify_override_group?: string | null
          notify_override_phone?: string | null
          role?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_channel_whatsapp_links: {
        Row: {
          channel_id: string
          client_id: string | null
          created_at: string | null
          created_by: string | null
          display_name: string | null
          forward_files: boolean | null
          id: string
          lead_id: string | null
          tenant_id: string
          whatsapp_chat_id: string | null
          whatsapp_group_id: string | null
        }
        Insert: {
          channel_id: string
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          display_name?: string | null
          forward_files?: boolean | null
          id?: string
          lead_id?: string | null
          tenant_id: string
          whatsapp_chat_id?: string | null
          whatsapp_group_id?: string | null
        }
        Update: {
          channel_id?: string
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          display_name?: string | null
          forward_files?: boolean | null
          id?: string
          lead_id?: string | null
          tenant_id?: string
          whatsapp_chat_id?: string | null
          whatsapp_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_channel_whatsapp_links_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_whatsapp_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_whatsapp_links_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_whatsapp_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channel_whatsapp_links_whatsapp_group_id_fkey"
            columns: ["whatsapp_group_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      team_channels: {
        Row: {
          agency_id: string | null
          avatar_url: string | null
          category: string
          category_id: string | null
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_private: boolean | null
          linked_client_id: string | null
          linked_lead_id: string | null
          name: string
          notification_group_link: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          avatar_url?: string | null
          category?: string
          category_id?: string | null
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_private?: boolean | null
          linked_client_id?: string | null
          linked_lead_id?: string | null
          name: string
          notification_group_link?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          avatar_url?: string | null
          category?: string
          category_id?: string | null
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_private?: boolean | null
          linked_client_id?: string | null
          linked_lead_id?: string | null
          name?: string
          notification_group_link?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_channels_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channels_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "team_channel_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channels_linked_client_id_fkey"
            columns: ["linked_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channels_linked_lead_id_fkey"
            columns: ["linked_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_channels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_chat_files: {
        Row: {
          channel_id: string
          client_id: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          lead_id: string | null
          message_id: string | null
          tenant_id: string
          uploaded_by: string
        }
        Insert: {
          channel_id: string
          client_id?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string
          file_url: string
          id?: string
          lead_id?: string | null
          message_id?: string | null
          tenant_id: string
          uploaded_by: string
        }
        Update: {
          channel_id?: string
          client_id?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          lead_id?: string | null
          message_id?: string | null
          tenant_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_chat_files_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_files_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_files_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_files_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "team_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_files_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      team_message_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          linked_client_id: string | null
          linked_lead_id: string | null
          message_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          linked_client_id?: string | null
          linked_lead_id?: string | null
          message_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          linked_client_id?: string | null
          linked_lead_id?: string | null
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_message_attachments_linked_client_id_fkey"
            columns: ["linked_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_message_attachments_linked_lead_id_fkey"
            columns: ["linked_lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "team_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      team_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "team_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      team_message_read_status: {
        Row: {
          channel_id: string
          id: string
          last_read_at: string
          last_read_message_id: string | null
          user_id: string
        }
        Insert: {
          channel_id: string
          id?: string
          last_read_at?: string
          last_read_message_id?: string | null
          user_id: string
        }
        Update: {
          channel_id?: string
          id?: string
          last_read_at?: string
          last_read_message_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_message_read_status_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_message_read_status_last_read_message_id_fkey"
            columns: ["last_read_message_id"]
            isOneToOne: false
            referencedRelation: "team_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      team_messages: {
        Row: {
          attachments: Json | null
          channel_id: string
          content: string
          created_at: string
          id: string
          is_edited: boolean | null
          parent_message_id: string | null
          sender_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          attachments?: Json | null
          channel_id: string
          content: string
          created_at?: string
          id?: string
          is_edited?: boolean | null
          parent_message_id?: string | null
          sender_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attachments?: Json | null
          channel_id?: string
          content?: string
          created_at?: string
          id?: string
          is_edited?: boolean | null
          parent_message_id?: string | null
          sender_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "team_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "team_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_bot_state: {
        Row: {
          bot_name: string | null
          bot_username: string | null
          created_at: string
          id: string
          is_active: boolean
          shared_from_state_id: string | null
          tenant_id: string
          update_offset: number
          updated_at: string
        }
        Insert: {
          bot_name?: string | null
          bot_username?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          shared_from_state_id?: string | null
          tenant_id: string
          update_offset?: number
          updated_at?: string
        }
        Update: {
          bot_name?: string | null
          bot_username?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          shared_from_state_id?: string | null
          tenant_id?: string
          update_offset?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_bot_state_shared_from_state_id_fkey"
            columns: ["shared_from_state_id"]
            isOneToOne: false
            referencedRelation: "telegram_bot_state"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_bot_state_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_messages: {
        Row: {
          chat_id: number
          client_id: string | null
          created_at: string
          direction: string
          id: string
          lead_id: string | null
          raw_update: Json | null
          sender_name: string | null
          sender_username: string | null
          tenant_id: string
          text: string | null
          update_id: number | null
        }
        Insert: {
          chat_id: number
          client_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          raw_update?: Json | null
          sender_name?: string | null
          sender_username?: string | null
          tenant_id: string
          text?: string | null
          update_id?: number | null
        }
        Update: {
          chat_id?: number
          client_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          lead_id?: string | null
          raw_update?: Json | null
          sender_name?: string | null
          sender_username?: string | null
          tenant_id?: string
          text?: string | null
          update_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_messages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      telephony_settings: {
        Row: {
          auto_record: boolean | null
          created_at: string
          id: string
          personal_phone: string | null
          provider: string | null
          tenant_id: string
          updated_at: string
          user_id: string
          virtual_number: string | null
        }
        Insert: {
          auto_record?: boolean | null
          created_at?: string
          id?: string
          personal_phone?: string | null
          provider?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
          virtual_number?: string | null
        }
        Update: {
          auto_record?: boolean | null
          created_at?: string
          id?: string
          personal_phone?: string | null
          provider?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
          virtual_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telephony_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_agent_approval_settings: {
        Row: {
          created_at: string
          follow_ups_require_approval: boolean
          outbound_requires_approval: boolean
          own_claude_requires_approval: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          follow_ups_require_approval?: boolean
          outbound_requires_approval?: boolean
          own_claude_requires_approval?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          follow_ups_require_approval?: boolean
          outbound_requires_approval?: boolean
          own_claude_requires_approval?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_agent_approval_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_claude_links: {
        Row: {
          created_at: string
          fire_token_secret: string
          fire_url_secret: string
          id: string
          integration_id: string | null
          label: string
          last_fired_at: string | null
          saved_by: string | null
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          fire_token_secret: string
          fire_url_secret: string
          id?: string
          integration_id?: string | null
          label: string
          last_fired_at?: string | null
          saved_by?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fire_token_secret?: string
          fire_url_secret?: string
          id?: string
          integration_id?: string | null
          label?: string
          last_fired_at?: string | null
          saved_by?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_links_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_claude_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_claude_mcp_tokens: {
        Row: {
          created_at: string
          id: string
          label: string
          last_used_at: string | null
          link_id: string
          revoked_at: string | null
          scope: string
          tenant_id: string
          token_hash: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          last_used_at?: string | null
          link_id: string
          revoked_at?: string | null
          scope?: string
          tenant_id: string
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          last_used_at?: string | null
          link_id?: string
          revoked_at?: string | null
          scope?: string
          tenant_id?: string
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_mcp_tokens_link_fk"
            columns: ["tenant_id", "link_id"]
            isOneToOne: false
            referencedRelation: "tenant_claude_links"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      tenant_claude_members: {
        Row: {
          created_at: string
          granted_by: string | null
          phone: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          phone: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          phone?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_members_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: true
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      tenant_claude_oauth_grants: {
        Row: {
          client_id: string
          created_at: string
          id: string
          last_used_at: string | null
          revoked_at: string | null
          scope: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          scope?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          scope?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_oauth_grants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_claude_requests: {
        Row: {
          app_conversation_id: string | null
          chat_phone: string | null
          created_at: string
          expires_at: string
          fire_log_id: string | null
          follow_up_ended_at: string | null
          id: string
          integration_id: string | null
          replied_at: string | null
          replies: number
          reply_key_hash: string
          route_id: string
          status: string
          tenant_id: string
          voice_note: boolean
        }
        Insert: {
          app_conversation_id?: string | null
          chat_phone?: string | null
          created_at?: string
          expires_at?: string
          fire_log_id?: string | null
          follow_up_ended_at?: string | null
          id?: string
          integration_id?: string | null
          replied_at?: string | null
          replies?: number
          reply_key_hash: string
          route_id: string
          status?: string
          tenant_id: string
          voice_note?: boolean
        }
        Update: {
          app_conversation_id?: string | null
          chat_phone?: string | null
          created_at?: string
          expires_at?: string
          fire_log_id?: string | null
          follow_up_ended_at?: string | null
          id?: string
          integration_id?: string | null
          replied_at?: string | null
          replies?: number
          reply_key_hash?: string
          route_id?: string
          status?: string
          tenant_id?: string
          voice_note?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_requests_app_conversation_id_fkey"
            columns: ["app_conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_claude_requests_fire_log_id_fkey"
            columns: ["fire_log_id"]
            isOneToOne: false
            referencedRelation: "claude_fire_log"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_claude_requests_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_claude_requests_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "tenant_claude_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_claude_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_claude_routes: {
        Row: {
          active: boolean
          allowed_phones: string[]
          created_at: string
          delivery: string
          id: string
          label: string
          link_id: string | null
          tenant_id: string
          updated_at: string
          wake_word: string
        }
        Insert: {
          active?: boolean
          allowed_phones?: string[]
          created_at?: string
          delivery?: string
          id?: string
          label: string
          link_id?: string | null
          tenant_id: string
          updated_at?: string
          wake_word: string
        }
        Update: {
          active?: boolean
          allowed_phones?: string[]
          created_at?: string
          delivery?: string
          id?: string
          label?: string
          link_id?: string | null
          tenant_id?: string
          updated_at?: string
          wake_word?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_routes_link_fk"
            columns: ["tenant_id", "link_id"]
            isOneToOne: false
            referencedRelation: "tenant_claude_links"
            referencedColumns: ["tenant_id", "id"]
          },
          {
            foreignKeyName: "tenant_claude_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_claude_settings: {
        Row: {
          claude_byo_enabled: boolean
          created_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          claude_byo_enabled?: boolean
          created_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          claude_byo_enabled?: boolean
          created_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_claude_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_heartbeat_settings: {
        Row: {
          active_hours_end: number
          active_hours_start: number
          allowed_actions: Json
          campaign_pulse_deliver_to_campaigners: boolean
          campaign_pulse_deliver_to_team_managers: boolean
          campaign_pulse_enabled: boolean
          campaign_pulse_last_sent_at: string | null
          campaign_pulse_phone: string | null
          campaign_pulse_preview_phone: string | null
          campaign_pulse_weekly_digest_enabled: boolean
          client_retention_last_sent_at: string | null
          enabled: boolean
          health_digest_last_sent_at: string | null
          instant_alerts_claimed_until: string | null
          interval_hours: number
          max_concurrent_tasks: number
          pulse_alert_rules: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          active_hours_end?: number
          active_hours_start?: number
          allowed_actions?: Json
          campaign_pulse_deliver_to_campaigners?: boolean
          campaign_pulse_deliver_to_team_managers?: boolean
          campaign_pulse_enabled?: boolean
          campaign_pulse_last_sent_at?: string | null
          campaign_pulse_phone?: string | null
          campaign_pulse_preview_phone?: string | null
          campaign_pulse_weekly_digest_enabled?: boolean
          client_retention_last_sent_at?: string | null
          enabled?: boolean
          health_digest_last_sent_at?: string | null
          instant_alerts_claimed_until?: string | null
          interval_hours?: number
          max_concurrent_tasks?: number
          pulse_alert_rules?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active_hours_end?: number
          active_hours_start?: number
          allowed_actions?: Json
          campaign_pulse_deliver_to_campaigners?: boolean
          campaign_pulse_deliver_to_team_managers?: boolean
          campaign_pulse_enabled?: boolean
          campaign_pulse_last_sent_at?: string | null
          campaign_pulse_phone?: string | null
          campaign_pulse_preview_phone?: string | null
          campaign_pulse_weekly_digest_enabled?: boolean
          client_retention_last_sent_at?: string | null
          enabled?: boolean
          health_digest_last_sent_at?: string | null
          instant_alerts_claimed_until?: string | null
          interval_hours?: number
          max_concurrent_tasks?: number
          pulse_alert_rules?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_heartbeat_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_inactive_members: {
        Row: {
          campaigner_was_active: boolean | null
          changed_at: string
          changed_by: string | null
          member_role: string
          member_since: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          sales_person_was_active: boolean | null
          status: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          campaigner_was_active?: boolean | null
          changed_at?: string
          changed_by?: string | null
          member_role?: string
          member_since?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          sales_person_was_active?: boolean | null
          status: string
          tenant_id: string
          user_id: string
        }
        Update: {
          campaigner_was_active?: boolean | null
          changed_at?: string
          changed_by?: string | null
          member_role?: string
          member_since?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          sales_person_was_active?: boolean | null
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_inactive_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_inactive_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_integrations: {
        Row: {
          api_key: string | null
          api_token_last_4: string | null
          auto_sync_enabled: boolean
          company_id: string | null
          connection_visibility: string
          created_at: string
          display_name: string | null
          id: string
          instance_id: string | null
          integration_type: string
          is_active: boolean
          last_sync_at: string | null
          settings: Json | null
          shared_from_integration_id: string | null
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          api_key?: string | null
          api_token_last_4?: string | null
          auto_sync_enabled?: boolean
          company_id?: string | null
          connection_visibility?: string
          created_at?: string
          display_name?: string | null
          id?: string
          instance_id?: string | null
          integration_type?: string
          is_active?: boolean
          last_sync_at?: string | null
          settings?: Json | null
          shared_from_integration_id?: string | null
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          api_key?: string | null
          api_token_last_4?: string | null
          auto_sync_enabled?: boolean
          company_id?: string | null
          connection_visibility?: string
          created_at?: string
          display_name?: string | null
          id?: string
          instance_id?: string | null
          integration_type?: string
          is_active?: boolean
          last_sync_at?: string | null
          settings?: Json | null
          shared_from_integration_id?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_integrations_shared_from_integration_id_fkey"
            columns: ["shared_from_integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_member_phones: {
        Row: {
          created_at: string
          phone: string
          set_by: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          phone: string
          set_by?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          phone?: string
          set_by?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_member_phones_member_fk"
            columns: ["tenant_id", "user_id"]
            isOneToOne: true
            referencedRelation: "tenant_users"
            referencedColumns: ["tenant_id", "user_id"]
          },
        ]
      }
      tenant_pa_memory: {
        Row: {
          content: string
          created_at: string
          id: string
          key: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          key: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          key?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_pa_memory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_rate_limits: {
        Row: {
          current_count: number
          id: string
          max_per_minute: number
          resource_type: string
          tenant_id: string
          window_start: string
        }
        Insert: {
          current_count?: number
          id?: string
          max_per_minute?: number
          resource_type: string
          tenant_id: string
          window_start?: string
        }
        Update: {
          current_count?: number
          id?: string
          max_per_minute?: number
          resource_type?: string
          tenant_id?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_rate_limits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_report_settings: {
        Row: {
          tenant_id: string
          updated_at: string
          updated_by: string | null
          whatsapp_integration_id: string | null
        }
        Insert: {
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_integration_id?: string | null
        }
        Update: {
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_integration_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_report_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_report_settings_whatsapp_integration_id_fkey"
            columns: ["whatsapp_integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_templates: {
        Row: {
          created_at: string | null
          created_by: string
          description: string | null
          id: string
          is_public: boolean | null
          name: string
          source_tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          name: string
          source_tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          source_tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_templates_source_tenant_id_fkey"
            columns: ["source_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_terminology: {
        Row: {
          created_at: string
          id: string
          original_plural: string
          original_singular: string
          plural: string
          singular: string
          tenant_id: string
          term_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          original_plural: string
          original_singular: string
          plural: string
          singular: string
          tenant_id: string
          term_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          original_plural?: string
          original_singular?: string
          plural?: string
          singular?: string
          tenant_id?: string
          term_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_terminology_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_transcription_settings: {
        Row: {
          created_at: string
          engine: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          engine?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          engine?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_transcription_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_users: {
        Row: {
          created_at: string
          id: string
          role: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_users_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          allow_super_admin_access: boolean
          contact_email: string | null
          contact_name: string | null
          created_at: string
          id: string
          is_premium: boolean | null
          meeting_voice_enabled: boolean
          name: string
          notes: string | null
          org_type: Database["public"]["Enums"]["org_type"]
          parent_tenant_id: string | null
          settings: Json | null
          slug: string
          status: Database["public"]["Enums"]["tenant_status"]
          subdomain: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          allow_super_admin_access?: boolean
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          is_premium?: boolean | null
          meeting_voice_enabled?: boolean
          name: string
          notes?: string | null
          org_type?: Database["public"]["Enums"]["org_type"]
          parent_tenant_id?: string | null
          settings?: Json | null
          slug: string
          status?: Database["public"]["Enums"]["tenant_status"]
          subdomain?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          allow_super_admin_access?: boolean
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          is_premium?: boolean | null
          meeting_voice_enabled?: boolean
          name?: string
          notes?: string | null
          org_type?: Database["public"]["Enums"]["org_type"]
          parent_tenant_id?: string | null
          settings?: Json | null
          slug?: string
          status?: Database["public"]["Enums"]["tenant_status"]
          subdomain?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenants_parent_tenant_id_fkey"
            columns: ["parent_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      terminology_presets: {
        Row: {
          created_at: string | null
          created_by_tenant_id: string | null
          created_by_user_id: string | null
          description: string | null
          id: string
          is_public: boolean | null
          name: string
          terms: Json
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by_tenant_id?: string | null
          created_by_user_id?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name: string
          terms: Json
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by_tenant_id?: string | null
          created_by_user_id?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          terms?: Json
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terminology_presets_created_by_tenant_id_fkey"
            columns: ["created_by_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          campaigner_id: string
          created_at: string
          end_time: string | null
          id: string
          notes: string | null
          start_time: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          campaigner_id: string
          created_at?: string
          end_time?: string | null
          id?: string
          notes?: string | null
          start_time: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          campaigner_id?: string
          created_at?: string
          end_time?: string | null
          id?: string
          notes?: string | null
          start_time?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_campaigner_id_fkey"
            columns: ["campaigner_id"]
            isOneToOne: false
            referencedRelation: "campaigners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_breaks: {
        Row: {
          created_at: string
          end_time: string | null
          id: string
          start_time: string
          tenant_id: string
          time_entry_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_time?: string | null
          id?: string
          start_time?: string
          tenant_id: string
          time_entry_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_time?: string | null
          id?: string
          start_time?: string
          tenant_id?: string
          time_entry_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_breaks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_breaks_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      unofficial_line_pacing: {
        Row: {
          line_key: string
          next_send_at: string
        }
        Insert: {
          line_key: string
          next_send_at: string
        }
        Update: {
          line_key?: string
          next_send_at?: string
        }
        Relationships: []
      }
      user_active_tenant: {
        Row: {
          created_at: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_active_tenant_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_api_keys: {
        Row: {
          api_key: string
          created_at: string
          provider: string
          updated_at: string
          user_id: string
        }
        Insert: {
          api_key: string
          created_at?: string
          provider?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          api_key?: string
          created_at?: string
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_managed_agencies: {
        Row: {
          agency_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          agency_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          agency_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_managed_agencies_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          can_access: boolean
          created_at: string
          id: string
          module: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          can_access?: boolean
          created_at?: string
          id?: string
          module: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          can_access?: boolean
          created_at?: string
          id?: string
          module?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_workspace_layout: {
        Row: {
          created_at: string
          height: number
          id: string
          is_open: boolean
          module_id: string
          tenant_id: string
          updated_at: string
          user_id: string
          width: number
          x_position: number
          y_position: number
        }
        Insert: {
          created_at?: string
          height?: number
          id?: string
          is_open?: boolean
          module_id: string
          tenant_id: string
          updated_at?: string
          user_id: string
          width?: number
          x_position?: number
          y_position?: number
        }
        Update: {
          created_at?: string
          height?: number
          id?: string
          is_open?: boolean
          module_id?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
          width?: number
          x_position?: number
          y_position?: number
        }
        Relationships: []
      }
      voice_transcription_usage: {
        Row: {
          request_count: number
          tenant_id: string
          updated_at: string
          usage_date: string
          user_id: string
        }
        Insert: {
          request_count?: number
          tenant_id: string
          updated_at?: string
          usage_date: string
          user_id: string
        }
        Update: {
          request_count?: number
          tenant_id?: string
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_transcription_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_lid_map: {
        Row: {
          connection_user_id: string | null
          lid: string
          phone: string
          source: string | null
          updated_at: string
        }
        Insert: {
          connection_user_id?: string | null
          lid: string
          phone: string
          source?: string | null
          updated_at?: string
        }
        Update: {
          connection_user_id?: string | null
          lid?: string
          phone?: string
          source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      wa_line_assignments: {
        Row: {
          access_level: Database["public"]["Enums"]["wa_line_access_level"]
          created_at: string
          created_by: string | null
          id: string
          integration_id: string
          scope_id: string
          scope_type: Database["public"]["Enums"]["wa_line_assignment_scope"]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          access_level?: Database["public"]["Enums"]["wa_line_access_level"]
          created_at?: string
          created_by?: string | null
          id?: string
          integration_id: string
          scope_id: string
          scope_type: Database["public"]["Enums"]["wa_line_assignment_scope"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          access_level?: Database["public"]["Enums"]["wa_line_access_level"]
          created_at?: string
          created_by?: string | null
          id?: string
          integration_id?: string
          scope_id?: string
          scope_type?: Database["public"]["Enums"]["wa_line_assignment_scope"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_line_assignments_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_line_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_media_links: {
        Row: {
          created_at: string
          expires_at: string
          message_id: string
          tenant_id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          message_id: string
          tenant_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          message_id?: string
          tenant_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_media_links_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_media_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_message_media: {
        Row: {
          bucket_path: string
          created_at: string
          file_size: number
          message_id: string
          mime_type: string
          tenant_id: string
        }
        Insert: {
          bucket_path: string
          created_at?: string
          file_size: number
          message_id: string
          mime_type: string
          tenant_id: string
        }
        Update: {
          bucket_path?: string
          created_at?: string
          file_size?: number
          message_id?: string
          mime_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_message_media_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_message_media_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_pending_activations: {
        Row: {
          activation_message_id: string | null
          code: string
          completed_at: string | null
          completed_lid: string | null
          created_at: string
          group_chat_id: string | null
          id: string
          integration_id: string | null
          phone: string
          status: string
          tenant_id: string
        }
        Insert: {
          activation_message_id?: string | null
          code: string
          completed_at?: string | null
          completed_lid?: string | null
          created_at?: string
          group_chat_id?: string | null
          id?: string
          integration_id?: string | null
          phone: string
          status?: string
          tenant_id: string
        }
        Update: {
          activation_message_id?: string | null
          code?: string
          completed_at?: string | null
          completed_lid?: string | null
          created_at?: string
          group_chat_id?: string | null
          id?: string
          integration_id?: string | null
          phone?: string
          status?: string
          tenant_id?: string
        }
        Relationships: []
      }
      wa_warm_campaigns: {
        Row: {
          admin_confirm_phrase: string | null
          admin_confirmed_at: string | null
          audience_filter: Json
          audience_source: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          daily_cap: number
          id: string
          integration_id: string
          last_error: string | null
          name: string
          optin_template_language: string
          optin_template_name: string
          started_at: string | null
          stats: Json
          status: string
          tenant_id: string
          thanks_text: string
          throttle_max_seconds: number
          throttle_min_seconds: number
          updated_at: string
        }
        Insert: {
          admin_confirm_phrase?: string | null
          admin_confirmed_at?: string | null
          audience_filter?: Json
          audience_source?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          daily_cap?: number
          id?: string
          integration_id: string
          last_error?: string | null
          name?: string
          optin_template_language?: string
          optin_template_name?: string
          started_at?: string | null
          stats?: Json
          status?: string
          tenant_id: string
          thanks_text?: string
          throttle_max_seconds?: number
          throttle_min_seconds?: number
          updated_at?: string
        }
        Update: {
          admin_confirm_phrase?: string | null
          admin_confirmed_at?: string | null
          audience_filter?: Json
          audience_source?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          daily_cap?: number
          id?: string
          integration_id?: string
          last_error?: string | null
          name?: string
          optin_template_language?: string
          optin_template_name?: string
          started_at?: string | null
          stats?: Json
          status?: string
          tenant_id?: string
          thanks_text?: string
          throttle_max_seconds?: number
          throttle_min_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_warm_campaigns_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_warm_campaigns_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_warm_opt_ins: {
        Row: {
          campaign_id: string | null
          contact_name: string | null
          created_at: string
          id: string
          integration_id: string
          last_auto_reply_at: string | null
          opted_in_at: string
          phone: string
          source: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          campaign_id?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          integration_id: string
          last_auto_reply_at?: string | null
          opted_in_at?: string
          phone: string
          source?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string | null
          contact_name?: string | null
          created_at?: string
          id?: string
          integration_id?: string
          last_auto_reply_at?: string | null
          opted_in_at?: string
          phone?: string
          source?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_warm_opt_ins_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "wa_warm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_warm_opt_ins_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_warm_opt_ins_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_warm_recipients: {
        Row: {
          attempts: number
          campaign_id: string
          contact_name: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          error: string | null
          id: string
          opted_in_at: string | null
          phone: string
          provider_message_id: string | null
          replied_at: string | null
          sent_at: string | null
          status: string
          tenant_id: string
          thanked_at: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          campaign_id: string
          contact_name?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          error?: string | null
          id?: string
          opted_in_at?: string | null
          phone: string
          provider_message_id?: string | null
          replied_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id: string
          thanked_at?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          campaign_id?: string
          contact_name?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          error?: string | null
          id?: string
          opted_in_at?: string | null
          phone?: string
          provider_message_id?: string | null
          replied_at?: string | null
          sent_at?: string | null
          status?: string
          tenant_id?: string
          thanked_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_warm_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "wa_warm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_warm_recipients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_groups: {
        Row: {
          agency_id: string | null
          created_at: string
          description: string | null
          group_chat_id: string
          group_name: string
          id: string
          invite_link: string | null
          is_blocked: boolean
          tenant_id: string
          updated_at: string
          whatsapp_avatar_url: string | null
        }
        Insert: {
          agency_id?: string | null
          created_at?: string
          description?: string | null
          group_chat_id: string
          group_name: string
          id?: string
          invite_link?: string | null
          is_blocked?: boolean
          tenant_id: string
          updated_at?: string
          whatsapp_avatar_url?: string | null
        }
        Update: {
          agency_id?: string | null
          created_at?: string
          description?: string | null
          group_chat_id?: string
          group_name?: string
          id?: string
          invite_link?: string | null
          is_blocked?: boolean
          tenant_id?: string
          updated_at?: string
          whatsapp_avatar_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_groups_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_groups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_line_pacing: {
        Row: {
          integration_id: string
          last_send_at: string | null
          next_send_at: string
        }
        Insert: {
          integration_id: string
          last_send_at?: string | null
          next_send_at: string
        }
        Update: {
          integration_id?: string
          last_send_at?: string | null
          next_send_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_line_pacing_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbound_intents: {
        Row: {
          chat_key: string
          created_at: string
          expires_at: string
          id: string
          integration_id: string
          message_hash: string
          tenant_id: string
        }
        Insert: {
          chat_key: string
          created_at?: string
          expires_at?: string
          id?: string
          integration_id: string
          message_hash: string
          tenant_id: string
        }
        Update: {
          chat_key?: string
          created_at?: string
          expires_at?: string
          id?: string
          integration_id?: string
          message_hash?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbound_intents_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "tenant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_outbound_intents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_sessions: {
        Row: {
          chat_id: string
          conversation_history: Json | null
          created_at: string | null
          id: string
          last_message_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          chat_id: string
          conversation_history?: Json | null
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          chat_id?: string
          conversation_history?: Json | null
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      woocommerce_customers: {
        Row: {
          avatar_url: string | null
          billing: Json | null
          created_at: string | null
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          orders_count: number | null
          raw_data: Json | null
          role: string | null
          shipping: Json | null
          site_id: string
          synced_at: string | null
          tenant_id: string
          total_spent: number | null
          updated_at: string | null
          username: string | null
          woo_customer_id: number
        }
        Insert: {
          avatar_url?: string | null
          billing?: Json | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          orders_count?: number | null
          raw_data?: Json | null
          role?: string | null
          shipping?: Json | null
          site_id: string
          synced_at?: string | null
          tenant_id: string
          total_spent?: number | null
          updated_at?: string | null
          username?: string | null
          woo_customer_id: number
        }
        Update: {
          avatar_url?: string | null
          billing?: Json | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          orders_count?: number | null
          raw_data?: Json | null
          role?: string | null
          shipping?: Json | null
          site_id?: string
          synced_at?: string | null
          tenant_id?: string
          total_spent?: number | null
          updated_at?: string | null
          username?: string | null
          woo_customer_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "woocommerce_customers_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woocommerce_customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      woocommerce_orders: {
        Row: {
          attribution: Json | null
          billing: Json | null
          created_at: string | null
          currency: string | null
          customer_email: string | null
          customer_first_name: string | null
          customer_id: number | null
          customer_last_name: string | null
          customer_phone: string | null
          date_completed: string | null
          date_created: string | null
          date_modified: string | null
          date_paid: string | null
          discount_total: number | null
          id: string
          line_items: Json | null
          order_number: string | null
          payment_method: string | null
          payment_method_title: string | null
          raw_data: Json | null
          shipping: Json | null
          shipping_total: number | null
          site_id: string
          status: string | null
          subtotal: number | null
          synced_at: string | null
          tenant_id: string
          total: number | null
          total_tax: number | null
          updated_at: string | null
          woo_order_id: number
        }
        Insert: {
          attribution?: Json | null
          billing?: Json | null
          created_at?: string | null
          currency?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_id?: number | null
          customer_last_name?: string | null
          customer_phone?: string | null
          date_completed?: string | null
          date_created?: string | null
          date_modified?: string | null
          date_paid?: string | null
          discount_total?: number | null
          id?: string
          line_items?: Json | null
          order_number?: string | null
          payment_method?: string | null
          payment_method_title?: string | null
          raw_data?: Json | null
          shipping?: Json | null
          shipping_total?: number | null
          site_id: string
          status?: string | null
          subtotal?: number | null
          synced_at?: string | null
          tenant_id: string
          total?: number | null
          total_tax?: number | null
          updated_at?: string | null
          woo_order_id: number
        }
        Update: {
          attribution?: Json | null
          billing?: Json | null
          created_at?: string | null
          currency?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_id?: number | null
          customer_last_name?: string | null
          customer_phone?: string | null
          date_completed?: string | null
          date_created?: string | null
          date_modified?: string | null
          date_paid?: string | null
          discount_total?: number | null
          id?: string
          line_items?: Json | null
          order_number?: string | null
          payment_method?: string | null
          payment_method_title?: string | null
          raw_data?: Json | null
          shipping?: Json | null
          shipping_total?: number | null
          site_id?: string
          status?: string | null
          subtotal?: number | null
          synced_at?: string | null
          tenant_id?: string
          total?: number | null
          total_tax?: number | null
          updated_at?: string | null
          woo_order_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "woocommerce_orders_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woocommerce_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      woocommerce_products: {
        Row: {
          categories: Json | null
          created_at: string | null
          id: string
          images: Json | null
          name: string | null
          price: number | null
          raw_data: Json | null
          regular_price: number | null
          sale_price: number | null
          site_id: string
          sku: string | null
          slug: string | null
          status: string | null
          stock_quantity: number | null
          stock_status: string | null
          synced_at: string | null
          tenant_id: string
          total_sales: number | null
          type: string | null
          updated_at: string | null
          woo_product_id: number
        }
        Insert: {
          categories?: Json | null
          created_at?: string | null
          id?: string
          images?: Json | null
          name?: string | null
          price?: number | null
          raw_data?: Json | null
          regular_price?: number | null
          sale_price?: number | null
          site_id: string
          sku?: string | null
          slug?: string | null
          status?: string | null
          stock_quantity?: number | null
          stock_status?: string | null
          synced_at?: string | null
          tenant_id: string
          total_sales?: number | null
          type?: string | null
          updated_at?: string | null
          woo_product_id: number
        }
        Update: {
          categories?: Json | null
          created_at?: string | null
          id?: string
          images?: Json | null
          name?: string | null
          price?: number | null
          raw_data?: Json | null
          regular_price?: number | null
          sale_price?: number | null
          site_id?: string
          sku?: string | null
          slug?: string | null
          status?: string | null
          stock_quantity?: number | null
          stock_status?: string | null
          synced_at?: string | null
          tenant_id?: string
          total_sales?: number | null
          type?: string | null
          updated_at?: string | null
          woo_product_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "woocommerce_products_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woocommerce_products_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      woocommerce_sync_log: {
        Row: {
          created_at: string
          customers_synced: number | null
          error_message: string | null
          finished_at: string | null
          id: string
          orders_synced: number | null
          products_synced: number | null
          site_id: string
          started_at: string | null
          status: string
          sync_type: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          customers_synced?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          orders_synced?: number | null
          products_synced?: number | null
          site_id: string
          started_at?: string | null
          status?: string
          sync_type?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          customers_synced?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          orders_synced?: number | null
          products_synced?: number | null
          site_id?: string
          started_at?: string | null
          status?: string
          sync_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "woocommerce_sync_log_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woocommerce_sync_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wordpress_sites_shared_tenants: {
        Row: {
          id: string
          shared_at: string
          shared_by: string | null
          site_id: string
          tenant_id: string
        }
        Insert: {
          id?: string
          shared_at?: string
          shared_by?: string | null
          site_id: string
          tenant_id: string
        }
        Update: {
          id?: string
          shared_at?: string
          shared_by?: string | null
          site_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wordpress_sites_shared_tenants_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "social_media_wordpress_sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wordpress_sites_shared_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_artifacts: {
        Row: {
          created_at: string
          created_by: string | null
          folder: string
          id: string
          item_id: string
          kind: string
          meta: Json
          ref_id: string | null
          ref_table: string | null
          status: string
          tenant_id: string
          thumb_url: string | null
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          folder?: string
          id?: string
          item_id: string
          kind: string
          meta?: Json
          ref_id?: string | null
          ref_table?: string | null
          status?: string
          tenant_id: string
          thumb_url?: string | null
          title?: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          folder?: string
          id?: string
          item_id?: string
          kind?: string
          meta?: Json
          ref_id?: string | null
          ref_table?: string | null
          status?: string
          tenant_id?: string
          thumb_url?: string | null
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workshop_artifacts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_artifacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_assets: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          meta: Json
          source: string
          storage_path: string | null
          tenant_id: string
          text: string | null
          title: string
          updated_at: string
          url: string | null
          use_as_reference: boolean
        }
        Insert: {
          asset_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          meta?: Json
          source?: string
          storage_path?: string | null
          tenant_id: string
          text?: string | null
          title?: string
          updated_at?: string
          url?: string | null
          use_as_reference?: boolean
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          meta?: Json
          source?: string
          storage_path?: string | null
          tenant_id?: string
          text?: string | null
          title?: string
          updated_at?: string
          url?: string | null
          use_as_reference?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "workshop_assets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "marketing_work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      zoom_recording_summary_versions: {
        Row: {
          archived_at: string
          id: string
          recording_id: string
          summary_generated_at: string | null
          summary_md: string
          summary_model: string | null
          summary_short: string | null
          summary_tasks: Json | null
          tenant_id: string
        }
        Insert: {
          archived_at?: string
          id?: string
          recording_id: string
          summary_generated_at?: string | null
          summary_md: string
          summary_model?: string | null
          summary_short?: string | null
          summary_tasks?: Json | null
          tenant_id: string
        }
        Update: {
          archived_at?: string
          id?: string
          recording_id?: string
          summary_generated_at?: string | null
          summary_md?: string
          summary_model?: string | null
          summary_short?: string | null
          summary_tasks?: Json | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zoom_recording_summary_versions_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "zoom_recordings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recording_summary_versions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      zoom_recordings: {
        Row: {
          agency_id: string | null
          audio_file_path: string | null
          audio_file_paths: string[] | null
          calendar_event_id: string | null
          calendar_matched_at: string | null
          campaigner_ids: string[] | null
          client_id: string | null
          created_at: string
          duration: number | null
          file_path: string | null
          file_size: number | null
          folder_id: string | null
          host_email: string | null
          id: string
          lead_id: string | null
          meeting_id: string
          meeting_topic: string | null
          notes: string | null
          recording_password: string | null
          recording_type: string | null
          recording_url: string | null
          source: string
          start_time: string | null
          suggested_client_id: string | null
          summary_error: string | null
          summary_failed_at: string | null
          summary_file_url: string | null
          summary_generated_at: string | null
          summary_md: string | null
          summary_model: string | null
          summary_scope: string | null
          summary_short: string | null
          summary_tasks: Json | null
          tenant_id: string
          thumbnail_path: string | null
          topic_set_manually: boolean
          transcription: string | null
          transcription_error: string | null
          transcription_status: string | null
          updated_at: string
        }
        Insert: {
          agency_id?: string | null
          audio_file_path?: string | null
          audio_file_paths?: string[] | null
          calendar_event_id?: string | null
          calendar_matched_at?: string | null
          campaigner_ids?: string[] | null
          client_id?: string | null
          created_at?: string
          duration?: number | null
          file_path?: string | null
          file_size?: number | null
          folder_id?: string | null
          host_email?: string | null
          id?: string
          lead_id?: string | null
          meeting_id: string
          meeting_topic?: string | null
          notes?: string | null
          recording_password?: string | null
          recording_type?: string | null
          recording_url?: string | null
          source?: string
          start_time?: string | null
          suggested_client_id?: string | null
          summary_error?: string | null
          summary_failed_at?: string | null
          summary_file_url?: string | null
          summary_generated_at?: string | null
          summary_md?: string | null
          summary_model?: string | null
          summary_scope?: string | null
          summary_short?: string | null
          summary_tasks?: Json | null
          tenant_id: string
          thumbnail_path?: string | null
          topic_set_manually?: boolean
          transcription?: string | null
          transcription_error?: string | null
          transcription_status?: string | null
          updated_at?: string
        }
        Update: {
          agency_id?: string | null
          audio_file_path?: string | null
          audio_file_paths?: string[] | null
          calendar_event_id?: string | null
          calendar_matched_at?: string | null
          campaigner_ids?: string[] | null
          client_id?: string | null
          created_at?: string
          duration?: number | null
          file_path?: string | null
          file_size?: number | null
          folder_id?: string | null
          host_email?: string | null
          id?: string
          lead_id?: string | null
          meeting_id?: string
          meeting_topic?: string | null
          notes?: string | null
          recording_password?: string | null
          recording_type?: string | null
          recording_url?: string | null
          source?: string
          start_time?: string | null
          suggested_client_id?: string | null
          summary_error?: string | null
          summary_failed_at?: string | null
          summary_file_url?: string | null
          summary_generated_at?: string | null
          summary_md?: string | null
          summary_model?: string | null
          summary_scope?: string | null
          summary_short?: string | null
          summary_tasks?: Json | null
          tenant_id?: string
          thumbnail_path?: string | null
          topic_set_manually?: boolean
          transcription?: string | null
          transcription_error?: string | null
          transcription_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "zoom_recordings_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recordings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recordings_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "recording_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recordings_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recordings_suggested_client_id_fkey"
            columns: ["suggested_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_recordings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      actor_may_manage_member: {
        Args: { p_actor: string; p_target: string; p_tenant_id: string }
        Returns: boolean
      }
      add_meeting_summary_task_to_board: {
        Args: {
          p_task: Database["public"]["Tables"]["meeting_summary_tasks"]["Row"]
        }
        Returns: undefined
      }
      advance_video_production: { Args: { p_item_id: string }; Returns: string }
      agent_storage_file_link: {
        Args: {
          p_path: string
          p_requested_by?: string
          p_tenant_id: string
          p_valid_days?: number
        }
        Returns: Json
      }
      agent_url_file_link: {
        Args: {
          p_file_name?: string
          p_requested_by?: string
          p_tenant_id: string
          p_url: string
          p_valid_days?: number
        }
        Returns: Json
      }
      agent_url_file_status: {
        Args: { p_file_id: string; p_tenant_id: string }
        Returns: Json
      }
      ai_conversation_stamp_messages: {
        Args: { p_new: Json; p_old: Json }
        Returns: Json
      }
      ai_conversations_said: {
        Args: { p_conversation_ids: string[]; p_word: string }
        Returns: {
          content: string
          created_at: string
          id: string
          position: number
          role: string
          surface: string
        }[]
      }
      ai_usage_summary: {
        Args: { p_days?: number }
        Returns: {
          calls: number
          cost_usd: number
          day: string
          model: string
          source: string
          tokens_in: number
          tokens_out: number
        }[]
      }
      aios_db_session_may_bypass_lead_guards: { Args: never; Returns: boolean }
      archive_leads: { Args: { p_lead_ids: string[] }; Returns: number }
      assign_role_by_email: {
        Args: { _email: string; _role: Database["public"]["Enums"]["app_role"] }
        Returns: string
      }
      attach_video_narration: {
        Args: {
          p_item_id: string
          p_lines?: Json
          p_meta?: Json
          p_run_id?: string
          p_url: string
        }
        Returns: {
          content: string | null
          created_at: string
          id: string
          item_id: string
          meta: Json
          run_id: string | null
          stage_id: string | null
          tenant_id: string
          type: string
          url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "marketing_assets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      attach_video_scene_asset: {
        Args: {
          p_kind: string
          p_meta?: Json
          p_run_id?: string
          p_scene_id: string
          p_url: string
        }
        Returns: {
          content: string | null
          created_at: string
          id: string
          item_id: string
          meta: Json
          run_id: string | null
          stage_id: string | null
          tenant_id: string
          type: string
          url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "marketing_assets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      broadcast_dispatch_candidates: {
        Args: { p_limit: number }
        Returns: {
          attachments: Json
          audience_filter: Json
          automation_id: string | null
          automation_step_key: string | null
          body_html: string | null
          body_text: string | null
          channel: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          daily_cap: number
          from_email: string | null
          from_name: string | null
          html_mode: boolean
          id: string
          integration_id: string | null
          last_error: string | null
          line_daily_cap: number | null
          media_url: string | null
          name: string
          origin: string
          provider: string
          reply_to: string | null
          scheduled_at: string | null
          started_at: string | null
          stats: Json
          status: string
          subject: string | null
          template_id: string | null
          tenant_id: string
          throttle_max_seconds: number
          throttle_min_seconds: number
          timezone: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "broadcasts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      broadcast_entity_matches: {
        Args: {
          p_entity_id: string
          p_entity_type: string
          p_filter: Json
          p_tenant_id: string
        }
        Returns: boolean
      }
      broadcast_filter_hit: {
        Args: { p_current: string; p_mode: string; p_values: Json }
        Returns: boolean
      }
      broadcast_is_unsubscribe_reply: {
        Args: { p_text: string }
        Returns: boolean
      }
      broadcast_line_sent_today: {
        Args: { p_integration_id: string }
        Returns: number
      }
      broadcast_list_add_members: {
        Args: { p_added_via?: string; p_list_id: string; p_rows: Json }
        Returns: number
      }
      broadcast_list_sync_entity: {
        Args: {
          p_entity_id: string
          p_entity_type: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      broadcast_lists_recipient: {
        Args: {
          p_address: string
          p_broadcast_id: string
          p_group_id?: string
          p_shape: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      broadcast_matching_entity_ids: {
        Args: { p_entity_type: string; p_filter: Json; p_tenant_id: string }
        Returns: string[]
      }
      broadcast_normalize_phone: { Args: { p: string }; Returns: string }
      broadcast_note_hidden_unsubscribe: {
        Args: {
          p_message: Database["public"]["Tables"]["chat_messages"]["Row"]
        }
        Returns: undefined
      }
      broadcast_reserve_automation_send: {
        Args: {
          p_automation_id: string
          p_channel: string
          p_min_interval_hours: number
          p_name: string
          p_provider: string
          p_step_key: string
          p_tenant_id: string
        }
        Returns: {
          broadcast_id: string
          reserved: boolean
        }[]
      }
      broadcast_tenant_has_synced_lists: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      bump_skill_usage_by_slug: {
        Args: { p_slugs: string[]; p_tenant_id: string }
        Returns: undefined
      }
      caller_can_manage_agency_link: {
        Args: {
          p_agency_id: string
          p_need_write: boolean
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      caller_can_read_tenant: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      caller_is_tenant_admin: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      caller_manages_tenant_permissions: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      caller_owns_tenant: { Args: { _tenant_id: string }; Returns: boolean }
      caller_owns_tenant_of_user: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_access_agency: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_client_auto_sends: {
        Args: { p_client_id: string }
        Returns: boolean
      }
      can_manage_lead_archive: {
        Args: { _tenant_id: string }
        Returns: boolean
      }
      can_manage_report_settings: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      can_manage_user_permissions: {
        Args: { target_user_id: string }
        Returns: boolean
      }
      can_view_cross_tenant_campaigner: {
        Args: { _campaigner_id: string; _user_id?: string }
        Returns: boolean
      }
      carmen_activate_system_graph: {
        Args: {
          p_expected_edges: number
          p_expected_nodes: number
          p_version: string
        }
        Returns: Json
      }
      carmen_app_assign_recording: {
        Args: {
          p_kind?: string
          p_recording_id: string
          p_target_id?: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      carmen_app_create_recording: {
        Args: { p_file_path: string; p_tenant_id: string; p_topic?: string }
        Returns: string
      }
      carmen_app_create_task: {
        Args: {
          p_campaigner_id?: string
          p_client_id: string
          p_due_date?: string
          p_tenant_id: string
          p_title: string
        }
        Returns: string
      }
      carmen_app_delete_recording: {
        Args: { p_recording_id: string; p_tenant_id: string }
        Returns: undefined
      }
      carmen_app_list_recordings: {
        Args: { p_limit?: number; p_tenant_id: string }
        Returns: {
          assigned_kind: string
          assigned_name: string
          created_at: string
          file_paths: string[]
          has_transcript: boolean
          id: string
          topic: string
          transcription_status: string
          updated_at: string
        }[]
      }
      carmen_app_list_tasks: {
        Args: {
          p_filter?: string
          p_limit?: number
          p_tenant_id: string
          p_today?: string
        }
        Returns: {
          client_name: string
          due_date: string
          due_time: string
          id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }[]
      }
      carmen_app_recording_targets: {
        Args: { p_kind: string; p_search?: string; p_tenant_id: string }
        Returns: {
          detail: string
          id: string
          name: string
        }[]
      }
      carmen_app_recording_transcript: {
        Args: { p_recording_id: string; p_tenant_id: string }
        Returns: string
      }
      carmen_app_recordings_folder: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      carmen_app_rename_recording: {
        Args: { p_recording_id: string; p_tenant_id: string; p_topic: string }
        Returns: undefined
      }
      carmen_app_set_task_status: {
        Args: {
          p_status: Database["public"]["Enums"]["task_status"]
          p_task_id: string
          p_tenant_id: string
        }
        Returns: string
      }
      carmen_app_task_campaigners: {
        Args: { p_search?: string; p_tenant_id: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      carmen_app_visible_targets: {
        Args: { p_ids?: string[]; p_kind?: string; p_tenant_id: string }
        Returns: {
          agency_id: string
          created_at: string
          detail: string
          id: string
          is_active: boolean
          kind: string
          name: string
        }[]
      }
      carmen_brain_secret_delete: {
        Args: { p_connection_id: string }
        Returns: undefined
      }
      carmen_brain_secret_get: {
        Args: { p_connection_id: string }
        Returns: string
      }
      carmen_brain_secret_set: {
        Args: { p_connection_id: string; p_secret: string }
        Returns: undefined
      }
      carmen_delivery_went_out: { Args: { p_status: string }; Returns: boolean }
      carmen_finding_apply_route: {
        Args: { p_decisions: Json; p_round_id: string; p_tenant_id: string }
        Returns: number
      }
      carmen_finding_claim_deliveries: {
        Args: { p_limit?: number; p_tenant_id: string }
        Returns: {
          attempted_at: string | null
          channel: string
          created_at: string
          error: string | null
          finding_id: string
          id: string
          level: number
          message_key: string | null
          not_before: string
          provider_message_id: string | null
          recipient_key: string
          recipient_name: string | null
          recipient_phone: string | null
          recipient_user_id: string | null
          round_id: string | null
          slot: string
          status: string
          tenant_id: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "carmen_finding_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      carmen_finding_confirm_contact: {
        Args: {
          p_content: string
          p_finding_id: string
          p_tenant_id: string
          p_update_type: string
          p_user_id: string
        }
        Returns: {
          entry_id: string
          inserted: boolean
          outcome: string
        }[]
      }
      carmen_finding_mark_missing: {
        Args: {
          p_after_misses?: number
          p_client_ids?: string[]
          p_fingerprints?: string[]
          p_kind: string
          p_round_id?: string
          p_seen: string[]
          p_tenant_id: string
        }
        Returns: {
          finding_id: string
          short_code: number
        }[]
      }
      carmen_finding_may_confirm: {
        Args: {
          p_agency_id: string
          p_attributed: boolean
          p_client_id: string
          p_owner_user_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      carmen_finding_record_brief: {
        Args: {
          p_error?: string
          p_finding_ids: string[]
          p_message_key: string
          p_provider_message_id?: string
          p_recipient: Json
          p_status: string
          p_tenant_id: string
        }
        Returns: number
      }
      carmen_finding_record_send: {
        Args: {
          p_delivery_ids: string[]
          p_error?: string
          p_message_key?: string
          p_not_before?: string
          p_provider_message_id?: string
          p_status: string
          p_tenant_id: string
        }
        Returns: number
      }
      carmen_finding_resolve: {
        Args: {
          p_collector: string
          p_items: Json
          p_round_id: string
          p_tenant_id: string
        }
        Returns: {
          finding_id: string
          short_code: number
        }[]
      }
      carmen_finding_resolve_card_written: {
        Args: {
          p_actor_user_id?: string
          p_entry_id: string
          p_finding_id: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      carmen_finding_role_of: {
        Args: {
          p_agency_id?: string
          p_client_id?: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string
      }
      carmen_finding_set_status: {
        Args: {
          p_feedback?: string
          p_finding_id: string
          p_note?: string
          p_status?: string
        }
        Returns: {
          feedback: string
          id: string
          resolution: string
          status: string
        }[]
      }
      carmen_finding_upsert: {
        Args: {
          p_candidates: Json
          p_collector: string
          p_detector_version: string
          p_round_id: string
          p_tenant_id: string
        }
        Returns: {
          finding_id: string
          fingerprint: string
          kind: string
          outcome: string
          short_code: number
        }[]
      }
      carmen_finding_viewer_role: {
        Args: { p_agency_id: string; p_client_id: string; p_tenant_id: string }
        Returns: string
      }
      carmen_fix_campaigner_access: {
        Args: { p_campaigner_id: string; p_client_id: string; p_tenant: string }
        Returns: Json
      }
      carmen_grok_webhook_url_allowed: {
        Args: { p_url: string }
        Returns: boolean
      }
      carmen_is_client_phone: {
        Args: { p_phone: string; p_tenant_id: string }
        Returns: boolean
      }
      carmen_is_tenant_owner: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      carmen_manager_changed_kinds: {
        Args: { p_new: Json; p_old: Json }
        Returns: string[]
      }
      carmen_manager_is_owner: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      carmen_manager_is_owner_of: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      carmen_manager_kind_sends: {
        Args: { p_kind: Json; p_mode: string }
        Returns: boolean
      }
      carmen_manager_kinds_without_stamps: {
        Args: { p_kinds: Json }
        Returns: Json
      }
      carmen_manager_mode_sends: { Args: { p_mode: string }; Returns: boolean }
      carmen_manager_reset_ladders: {
        Args: { p_kinds: string[]; p_tenant_id: string }
        Returns: number
      }
      carmen_manager_without_stamps: {
        Args: { p_manager: Json }
        Returns: Json
      }
      carmen_member_has_personal_key: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      carmen_memory_decay_episodes: {
        Args: { p_lambda?: number }
        Returns: number
      }
      carmen_normalize_staff_phone: { Args: { value: string }; Returns: string }
      carmen_org_avatar_style: {
        Args: { p_tenant_id: string }
        Returns: {
          setting_value: Json
        }[]
      }
      carmen_project_group_ids_valid: {
        Args: { p_groups: string[] }
        Returns: boolean
      }
      carmen_project_park_request: {
        Args: {
          p_error: string
          p_prompt: string
          p_request_id: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      carmen_project_replies: {
        Args: {
          p_after: string
          p_conversation_id: string
          p_tenant_id: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          project_label: string
        }[]
      }
      carmen_project_route_add_group: {
        Args: { p_group_chat_id: string; p_route_id: string }
        Returns: boolean
      }
      carmen_project_route_grok_secret_delete: {
        Args: { p_route_id: string }
        Returns: undefined
      }
      carmen_project_route_grok_secret_get: {
        Args: { p_route_id: string }
        Returns: string
      }
      carmen_project_route_grok_secret_set: {
        Args: { p_route_id: string; p_secret: string }
        Returns: undefined
      }
      carmen_project_route_grok_vault_owned: {
        Args: { p_route_id: string; p_secret_id: string }
        Returns: boolean
      }
      carmen_project_thread: {
        Args: { p_before?: string; p_limit?: number; p_route_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          surface: string
        }[]
      }
      carmen_query_system_graph: {
        Args: { p_depth?: number; p_limit?: number; p_query: string }
        Returns: {
          community_name: string
          connections: Json
          distance: number
          file_type: string
          label: string
          node_id: string
          source_file: string
          source_location: string
        }[]
      }
      carmen_report_client_phones: {
        Args: { p_tenant_id: string }
        Returns: string[]
      }
      carmen_report_staff: {
        Args: { p_tenant_id: string }
        Returns: {
          full_name: string
          is_owner: boolean
          phone: string
          user_id: string
        }[]
      }
      carmen_report_staff_rows: {
        Args: { p_tenant_id: string }
        Returns: {
          full_name: string
          is_owner: boolean
          phone: string
          user_id: string
        }[]
      }
      carmen_round_claim_slot: {
        Args: { p_key: string; p_slot: string; p_tenant_id: string }
        Returns: boolean
      }
      carmen_round_end_lease: {
        Args: { p_error?: string; p_tenant_id: string }
        Returns: undefined
      }
      carmen_round_try_lease: {
        Args: { p_seconds?: number; p_tenant_id: string }
        Returns: boolean
      }
      carmen_route_thread: {
        Args: {
          p_after: string
          p_before: string
          p_limit: number
          p_route_id: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          surface: string
        }[]
      }
      carmen_save_voice_conversation: {
        Args: {
          p_conversation_id?: string
          p_messages: Json
          p_tenant_id: string
          p_title?: string
        }
        Returns: string
      }
      carmen_send_activation: {
        Args: { p_integration: string; p_phone: string; p_tenant: string }
        Returns: Json
      }
      carmen_shared_memory_finish: {
        Args: {
          p_key: string
          p_outcome: string
          p_source_label: string
          p_source_route_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      carmen_shared_memory_max_items: { Args: never; Returns: number }
      carmen_user_choices_grok_secret_delete: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      carmen_user_choices_grok_secret_get: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      carmen_user_choices_grok_secret_set: {
        Args: { p_secret: string; p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      carmen_user_choices_grok_vault_owned: {
        Args: { p_secret_id: string; p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      chat_allowed_connection_user_ids: {
        Args: {
          p_provider?: Database["public"]["Enums"]["chat_provider"]
          p_tenant_id: string
          p_user_id: string
        }
        Returns: string[]
      }
      chat_message_sender_is_hidden: {
        Args: { p_raw: Json; p_sender_phone: string }
        Returns: boolean
      }
      check_circuit_breaker: {
        Args: { p_provider: string; p_tenant_id: string }
        Returns: boolean
      }
      check_idempotency: {
        Args: { p_event_key: string; p_tenant_id: string }
        Returns: boolean
      }
      check_rate_limit:
        | {
            Args: { p_resource_type: string; p_tenant_id: string }
            Returns: boolean
          }
        | {
            Args: {
              p_default_max?: number
              p_resource_type: string
              p_tenant_id: string
            }
            Returns: boolean
          }
      claim_broadcast_recipient: {
        Args: { p_broadcast_id: string }
        Returns: {
          attempts: number
          broadcast_id: string
          clicked_at: string | null
          contact_name: string | null
          created_at: string
          delivered_at: string | null
          email: string | null
          entity_id: string | null
          entity_type: string
          error: string | null
          group_chat_id: string | null
          id: string
          opened_at: string | null
          phone: string | null
          provider_message_id: string | null
          read_at: string | null
          sent_at: string | null
          status: string
          tenant_id: string
          updated_at: string
          vars: Json
        }[]
        SetofOptions: {
          from: "*"
          to: "broadcast_recipients"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_campaign_pulse_delivery: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      claim_campaign_pulse_refresh: {
        Args: {
          p_min_interval_seconds: number
          p_requested_by?: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      claim_carmen_persona_image_run: {
        Args: {
          p_cap: number
          p_kind: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      claim_claude_dev_dispatch: {
        Args: {
          p_agent_id?: string
          p_branch: string
          p_context: string
          p_request_text: string
          p_tenant_id: string
          p_window_seconds: number
        }
        Returns: {
          claimed: boolean
          dispatch_id: string
          existing_session_url: string
        }[]
      }
      claim_claude_session_message: {
        Args: { p_max_age_seconds?: number; p_worker?: string }
        Returns: {
          claimed_at: string | null
          cloud_session_id: string
          conversation_id: string
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          prompt: string | null
          status: string
          tenant_id: string
          via: string
          worker: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "claude_session_messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_client_retention_delivery: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      claim_health_digest_delivery: {
        Args: { p_tenant_id: string }
        Returns: boolean
      }
      claim_instant_pulse_alerts_run: {
        Args: { p_seconds?: number; p_tenant_id: string }
        Returns: boolean
      }
      claim_next_job: {
        Args: { p_job_types?: string[] }
        Returns: {
          attempts: number
          id: string
          job_type: string
          max_attempts: number
          payload: Json
          priority: number
          tenant_id: string
        }[]
      }
      claim_org_ai_key_use: {
        Args: { p_tenant_id: string; p_use: string }
        Returns: boolean
      }
      claim_org_key_trial: {
        Args: { p_tenant_id?: string; p_use: string; p_user_id: string }
        Returns: string
      }
      claim_org_voice_note: {
        Args: { p_daily_limit: number; p_tenant_id: string }
        Returns: boolean
      }
      claim_video_run: {
        Args: { p_kinds: string[]; p_worker?: string }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_voice_transcription: {
        Args: { p_daily_limit: number; p_user_id: string }
        Returns: string
      }
      claude_fire_log_collect: { Args: never; Returns: number }
      claude_fire_try_jsonb: { Args: { p_body: string }; Returns: Json }
      claude_group_chat_claim: {
        Args: { p_group_chat_id: string; p_tenant_id: string }
        Returns: boolean
      }
      claude_group_chat_set: {
        Args: {
          p_connected: boolean
          p_group_chat_id: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      claude_group_connection_save: {
        Args: { p_fire_token: string; p_fire_url: string; p_tenant_id: string }
        Returns: undefined
      }
      claude_group_fire: {
        Args: { p_message: string; p_reply_whatsapp: Json }
        Returns: string
      }
      claude_group_request_chat: {
        Args: { p_reply_key: string; p_request_id: string }
        Returns: {
          group_chat_id: string
          tenant_id: string
        }[]
      }
      claude_group_request_reply: {
        Args: { p_reply_key: string; p_request_id: string }
        Returns: {
          reply_whatsapp: Json
        }[]
      }
      claude_group_request_work: {
        Args: { p_reply_key: string; p_request_id: string }
        Returns: {
          group_chat_id: string
          message: string
          reply_whatsapp: Json
          tenant_id: string
          work_route_id: string
        }[]
      }
      claude_log_keep: {
        Args: {
          p_answer: string
          p_label: string
          p_owner_text: string
          p_ref: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      claude_mcp_token_issue: {
        Args: { p_label: string; p_link_id: string; p_scope?: string }
        Returns: string
      }
      claude_mcp_token_resolve: {
        Args: { p_token_hash: string }
        Returns: {
          link_id: string
          scope: string
          tenant_id: string
          user_id: string
        }[]
      }
      claude_mcp_token_revoke: {
        Args: { p_token_id: string }
        Returns: boolean
      }
      claude_meeting_summary_attach: {
        Args: { p_session_id: string; p_tenant_id: string }
        Returns: Json
      }
      claude_meeting_transcript: {
        Args: { p_request_id: string }
        Returns: Json
      }
      claude_notify_david: {
        Args: { p_chat_id?: string; p_message: string; p_tenant?: string }
        Returns: Json
      }
      claude_oauth_access_token_hook: { Args: { event: Json }; Returns: Json }
      claude_oauth_consent_tenants: {
        Args: never
        Returns: {
          tenant_id: string
          tenant_name: string
        }[]
      }
      claude_oauth_grant_record: {
        Args: { p_client_id: string; p_scope: string; p_tenant_id: string }
        Returns: string
      }
      claude_oauth_grant_resolve: {
        Args: { p_client_id: string; p_user_id: string }
        Returns: {
          scope: string
          tenant_id: string
          user_id: string
        }[]
      }
      claude_oauth_grant_revoke: {
        Args: { p_grant_id: string }
        Returns: boolean
      }
      claude_onboarding_attach: {
        Args: { p_session_id: string; p_tenant_id: string }
        Returns: Json
      }
      claude_project_attach: {
        Args: { p_route_id: string; p_session_id: string }
        Returns: Json
      }
      claude_project_chat_route: {
        Args: { p_project_id: string }
        Returns: {
          active: boolean
          aliases: string[]
          allowed_groups: string[]
          allowed_phones: string[]
          claude_project_id: string | null
          cloud_session_id: string
          created_at: string
          description: string | null
          emoji: string | null
          engine: string
          grok_webhook_auth: string | null
          grok_webhook_secret_id: string | null
          grok_webhook_secret_last4: string | null
          grok_webhook_signature_header: string | null
          grok_webhook_url: string | null
          id: string
          is_default: boolean
          label: string
          owner_user_id: string
          purpose: string
          session_failed_at: string | null
          tenant_id: string
          trigger_word: string
          updated_at: string
          voice: string | null
        }
        SetofOptions: {
          from: "*"
          to: "carmen_project_routes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claude_project_finish: {
        Args: { p_key: string; p_outcome: string; p_project_id: string }
        Returns: Json
      }
      claude_project_follow: {
        Args: { p_project_id: string; p_session_id: string }
        Returns: Json
      }
      claude_project_forget: {
        Args: { p_key: string; p_project_id: string }
        Returns: Json
      }
      claude_project_log: {
        Args: {
          p_answer: string
          p_owner_text: string
          p_project_id: string
          p_ref: string
        }
        Returns: Json
      }
      claude_project_memory: { Args: { p_project_id: string }; Returns: Json }
      claude_project_notify: {
        Args: { p_content: string; p_route_id: string; p_voice?: boolean }
        Returns: Json
      }
      claude_project_owner_request: {
        Args: { p_route_id: string }
        Returns: string
      }
      claude_project_remember: {
        Args: {
          p_content: string
          p_key: string
          p_project_id: string
          p_scope: string
        }
        Returns: Json
      }
      claude_project_reply:
        | { Args: { p_content: string; p_request_id: string }; Returns: Json }
        | {
            Args: { p_content: string; p_files: string[]; p_request_id: string }
            Returns: Json
          }
        | {
            Args: {
              p_content: string
              p_files: string[]
              p_request_id: string
              p_voice: boolean
            }
            Returns: Json
          }
      claude_project_reply_next: {
        Args: { p_request_id: string }
        Returns: Json
      }
      claude_project_set_voice: {
        Args: { p_route_id: string; p_voice: string }
        Returns: string
      }
      claude_project_thread: {
        Args: { p_after?: string; p_limit?: number; p_project_id: string }
        Returns: {
          content: string
          created_at: string
          role: string
          surface: string
        }[]
      }
      claude_queue_group_send_as_david: {
        Args: {
          p_group_chat_id: string
          p_message: string
          p_requested_by?: string
        }
        Returns: Json
      }
      claude_routine_fire: {
        Args: { p_link_id: string; p_source?: string; p_text: string }
        Returns: string
      }
      claude_send_as: {
        Args: {
          p_content: string
          p_files?: string[]
          p_recipient: string
          p_requested_by?: string
          p_sender: string
        }
        Returns: Json
      }
      claude_send_as_chat_id: { Args: { p_recipient: string }; Returns: string }
      claude_send_as_david: {
        Args: {
          p_content: string
          p_files?: string[]
          p_recipient: string
          p_requested_by?: string
        }
        Returns: Json
      }
      claude_send_as_status: { Args: { p_log_id: string }; Returns: Json }
      claude_session_worker_busy: { Args: never; Returns: boolean }
      cleanup_old_events: { Args: never; Returns: number }
      cleanup_old_jobs: { Args: never; Returns: number }
      client_access_card: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      client_agency_in_tenant: {
        Args: { p_agency_id: string; p_tenant_id: string }
        Returns: boolean
      }
      client_auto_send_allowed: {
        Args: {
          p_client_id: string
          p_kind: Database["public"]["Enums"]["client_auto_send_kind"]
          p_target: Database["public"]["Enums"]["client_auto_send_target"]
          p_tenant_id: string
        }
        Returns: boolean
      }
      client_auto_send_targets: {
        Args: { p_client_id: string }
        Returns: {
          email: boolean
          whatsapp_direct: boolean
          whatsapp_group: boolean
        }[]
      }
      client_belongs_to_tenant: {
        Args: { p_client_id: string; p_tenant_id: string }
        Returns: boolean
      }
      client_card_logs_system_sends: {
        Args: { p_tenant: string }
        Returns: boolean
      }
      client_card_profile_or_null: { Args: { p_user: string }; Returns: string }
      client_update_reports_contact: {
        Args: { p_content: string }
        Returns: boolean
      }
      close_client_group_events: {
        Args: {
          p_card_entry?: string
          p_event_ids: string[]
          p_status: string
          p_tenant: string
        }
        Returns: number
      }
      complete_job: {
        Args: { p_error?: string; p_job_id: string; p_success: boolean }
        Returns: undefined
      }
      copy_custom_fields_to_tenant: {
        Args: { _source_tenant_id: string; _target_tenant_id: string }
        Returns: undefined
      }
      copy_tenant_template: {
        Args: { _source_tenant_id: string; _target_tenant_id: string }
        Returns: undefined
      }
      count_leads_by_tags: {
        Args: {
          p_agency_ids?: string[]
          p_end_date?: string
          p_follow_up_from?: string
          p_follow_up_overdue?: boolean
          p_follow_up_to?: string
          p_follow_up_today?: boolean
          p_start_date?: string
          p_tag_ids: string[]
          p_tenant_id: string
        }
        Returns: number
      }
      create_client_with_assignment: {
        Args: {
          p_agency_id: string
          p_contact_name?: string
          p_email?: string
          p_folder_link?: string
          p_google_ads_account_id?: string
          p_is_seo_client?: boolean
          p_meta_ads_account_id?: string
          p_monthly_budget?: number
          p_name: string
          p_notes?: string
          p_phone?: string
          p_retainer?: number
          p_services?: string[]
          p_tenant_id: string
          p_website?: string
        }
        Returns: string
      }
      cursor_handoff_reply: {
        Args: {
          p_handoff_id: string
          p_pr_url?: string
          p_target_status?: string
          p_tenant_id: string
          p_text: string
        }
        Returns: Json
      }
      decide_client_access_request: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: boolean
      }
      decline_signature_by_token:
        | { Args: { _token: string }; Returns: Json }
        | { Args: { _ip: string; _token: string }; Returns: Json }
      decoded_integration_settings: {
        Args: { p_settings: Json }
        Returns: Json
      }
      deliver_route_session_message: {
        Args: {
          p_conversation_id: string
          p_prompt: string
          p_reply_session: string
          p_route_id: string
          p_tenant_id: string
        }
        Returns: string
      }
      enqueue_job: {
        Args: {
          p_job_type: string
          p_max_attempts?: number
          p_payload?: Json
          p_priority?: number
          p_tenant_id: string
        }
        Returns: string
      }
      extract_report_table_account_id: {
        Args: { p_integration_type: string; p_settings: Json }
        Returns: string
      }
      find_campaign_tables: {
        Args: { p_client_ids: string[] }
        Returns: {
          client_id: string
          integration_type: string
          name: string
          slug: string
          table_id: string
        }[]
      }
      find_phone_owner: {
        Args: { p_match_key: string; p_tenant_id: string }
        Returns: {
          client_id: string
          lead_id: string
        }[]
      }
      find_similar_clients: {
        Args: {
          p_email?: string
          p_name: string
          p_phone?: string
          p_tenant_id: string
        }
        Returns: {
          agency_name: string
          id: string
          name: string
          status: Database["public"]["Enums"]["client_status"]
        }[]
      }
      format_client_mood_status_label: {
        Args: { status: Database["public"]["Enums"]["client_mood_status"] }
        Returns: string
      }
      generate_tracking_id: { Args: never; Returns: string }
      get_carmen_memory_counts: {
        Args: { p_tenant_id: string }
        Returns: {
          episode_count: number
          pointer_count: number
          total_count: number
        }[]
      }
      get_channel_invite_by_token: { Args: { _token: string }; Returns: Json }
      get_chat_contacts:
        | {
            Args: never
            Returns: {
              active_chat_provider: Database["public"]["Enums"]["chat_provider"]
              agency_id: string
              agency_name: string
              contact_id: string
              contact_name: string
              contact_type: string
              email: string
              is_blocked: boolean
              last_message_at: string
              manychat_subscriber_id: string
              name: string
              phone: string
              unread_count: number
            }[]
          }
        | {
            Args: { p_tenant_id?: string }
            Returns: {
              active_chat_provider: Database["public"]["Enums"]["chat_provider"]
              agency_id: string
              agency_name: string
              contact_id: string
              contact_name: string
              contact_type: string
              email: string
              is_blocked: boolean
              last_message_at: string
              manychat_subscriber_id: string
              name: string
              phone: string
              unread_count: number
              whatsapp_avatar_url: string
            }[]
          }
        | {
            Args: {
              p_connection_user_ids: string[]
              p_provider: Database["public"]["Enums"]["chat_provider"]
              p_tenant_id: string
            }
            Returns: {
              active_chat_provider: Database["public"]["Enums"]["chat_provider"]
              agency_id: string
              agency_name: string
              contact_id: string
              contact_name: string
              contact_type: string
              email: string
              is_blocked: boolean
              last_message_at: string
              manychat_subscriber_id: string
              name: string
              phone: string
              sender_phone: string
              unread_count: number
              whatsapp_avatar_url: string
            }[]
          }
      get_client_contact_evidence: {
        Args: {
          p_client_ids?: string[]
          p_contact_since?: string
          p_min_call_seconds: number
          p_since: string
          p_tenant_id: string
        }
        Returns: {
          agency_id: string
          client_id: string
          client_name: string
          client_since: string
          last_contact_at: string
          last_log_at: string
          unlogged_call_at: string
          unlogged_call_id: string
          unlogged_call_resolution: string
          unlogged_call_seconds: number
          unlogged_call_user_id: string
          unlogged_call_user_name: string
          unlogged_meeting_at: string
          unlogged_meeting_id: string
          unlogged_meeting_key: string
          unlogged_meeting_source: string
          unlogged_meeting_summary: string
        }[]
      }
      get_client_group_digest_messages: {
        Args: {
          p_client_ids?: string[]
          p_collector: string
          p_connection_user_ids: string[]
          p_per_group?: number
          p_provider?: Database["public"]["Enums"]["chat_provider"]
          p_since: string
          p_tenant_id: string
        }
        Returns: {
          client_id: string
          client_name: string
          client_tenant_id: string
          group_chat_id: string
          group_id: string
          group_name: string
          messages: Json
        }[]
      }
      get_client_tenant_id: { Args: { _client_id: string }; Returns: string }
      get_client_thread_activity: {
        Args: {
          p_after_thread_key?: string
          p_client_ids?: string[]
          p_collector: string
          p_connection_user_ids: string[]
          p_per_thread?: number
          p_person_send_kinds: string[]
          p_provider?: Database["public"]["Enums"]["chat_provider"]
          p_since: string
          p_tenant_id: string
        }
        Returns: {
          client_id: string
          client_name: string
          client_tenant_id: string
          created_at: string
          direction: string
          group_id: string
          message_id: string
          message_text: string
          sender_lid_unmapped: boolean
          sender_match_key: string
          sent_by_user_id: string
          thread_key: string
          thread_kind: string
        }[]
      }
      get_cron_job_history: {
        Args: { p_jobid: number; p_limit?: number }
        Returns: {
          duration_ms: number
          end_time: string
          return_message: string
          runid: number
          start_time: string
          status: string
        }[]
      }
      get_cross_tenant_campaigner_ids: {
        Args: { p_user_id: string }
        Returns: string[]
      }
      get_effective_setting: {
        Args: { _setting_key: string; _tenant_id: string }
        Returns: Json
      }
      get_effective_tenant_id: { Args: never; Returns: string }
      get_latest_client_call_updates: {
        Args: { p_client_ids: string[] }
        Returns: {
          client_id: string
          last_client_call_at: string
          last_client_call_by: string
        }[]
      }
      get_lead_visitor_journey: {
        Args: { p_lead_id: string }
        Returns: {
          device_type: string
          duration_seconds: number
          events: Json
          landing_page: string
          page_count: number
          pages: Json
          referrer: string
          session_id: string
          started_at: string
          utm_campaign: string
          utm_medium: string
          utm_source: string
        }[]
      }
      get_leads_by_stages: {
        Args: {
          p_agency_ids?: string[]
          p_end_date?: string
          p_follow_up_from?: string
          p_follow_up_overdue?: boolean
          p_follow_up_to?: string
          p_follow_up_today?: boolean
          p_from_date?: string
          p_hide_response_statuses?: string[]
          p_limit_per_stage?: number
          p_offset_per_stage?: number
          p_response_statuses?: string[]
          p_sales_person_ids?: string[]
          p_search_query?: string
          p_stages?: string[]
          p_start_date?: string
          p_tag_ids?: string[]
          p_tenant_id: string
          p_to_date?: string
        }
        Returns: Json
      }
      get_leads_by_tags: {
        Args: {
          p_agency_ids?: string[]
          p_end_date?: string
          p_follow_up_from?: string
          p_follow_up_overdue?: boolean
          p_follow_up_to?: string
          p_follow_up_today?: boolean
          p_limit?: number
          p_offset?: number
          p_start_date?: string
          p_tag_ids: string[]
          p_tenant_id: string
        }
        Returns: {
          active_chat_provider:
            | Database["public"]["Enums"]["chat_provider"]
            | null
          agency_id: string | null
          agent_first_message_at: string | null
          agent_follow_up_step: number
          agent_meeting_reminder_for: string | null
          archived_at: string | null
          archived_by: string | null
          attachments: Json
          campaign_name: string | null
          client_id: string | null
          closing_date: string | null
          company_name: string
          contact_name: string | null
          created_at: string
          email: string | null
          estimated_deal_value: number | null
          facebook_form_id: string | null
          facebook_leadgen_id: string | null
          first_created_at: string | null
          first_source: string | null
          folder_link: string | null
          folder_links: Json
          follow_up_date: string | null
          form_data: Json
          form_qa_summary: string | null
          general_status: string | null
          id: string
          industry: string | null
          itai_meeting_date: string | null
          lost_reason: string | null
          manychat_subscriber_id: string | null
          meeting_date: string | null
          meeting_location: string | null
          meeting_reminder_day_after_sent_at: string | null
          meeting_reminder_same_day_sent_at: string | null
          meeting_set_date: string | null
          meeting_time: string | null
          monthly_budget: number | null
          notes: string | null
          phone: string | null
          products: string | null
          proposal_date: string | null
          proposal_sent_date: string | null
          response_status: string | null
          sale_date: string | null
          sales_person_id: string | null
          source: string
          status: string
          tenant_id: string | null
          three_month_budget: number | null
          updated_at: string
          whatsapp_avatar_url: string | null
          won_date: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "leads"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_signature_by_token: { Args: { _token: string }; Returns: Json }
      get_tenant_home_agency_id: {
        Args: { _tenant_id: string }
        Returns: string
      }
      get_unknown_chat_contacts:
        | {
            Args: never
            Returns: {
              agency_id: string
              agency_name: string
              contact_type: string
              id: string
              is_blocked: boolean
              last_message_at: string
              name: string
              sender_phone: string
              unread_count: number
              whatsapp_avatar_url: string
              wid: string
            }[]
          }
        | {
            Args: { p_tenant_id: string }
            Returns: {
              agency_id: string
              agency_name: string
              contact_type: string
              id: string
              is_blocked: boolean
              last_message_at: string
              name: string
              sender_phone: string
              unread_count: number
              whatsapp_avatar_url: string
              wid: string
            }[]
          }
      get_unlinked_client_groups: {
        Args: {
          p_connection_user_ids: string[]
          p_min_messages?: number
          p_provider?: Database["public"]["Enums"]["chat_provider"]
          p_since: string
          p_tenant_id: string
        }
        Returns: {
          client_id: string
          client_name: string
          group_chat_id: string
          group_id: string
          group_name: string
          last_message_at: string
          message_count: number
        }[]
      }
      get_user_agency_ids: { Args: { _user_id: string }; Returns: string[] }
      get_user_campaigner_id: { Args: { _user_id: string }; Returns: string }
      get_user_client_ids: { Args: { _user_id: string }; Returns: string[] }
      get_user_gmail_connection: {
        Args: never
        Returns: {
          google_email: string
        }[]
      }
      get_user_sales_person_agency_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      get_user_sales_person_id: { Args: { _user_id: string }; Returns: string }
      get_user_tenant_id: { Args: { _user_id: string }; Returns: string }
      get_wa_gateway_tenant_for_auth_user: {
        Args: { auth_user_id: string }
        Returns: string
      }
      github_agent_token: { Args: { p_tenant_id: string }; Returns: string }
      github_agent_token_marker: { Args: never; Returns: string }
      github_agent_token_secret_name: {
        Args: { p_tenant_id: string }
        Returns: string
      }
      google_integration_tokens: {
        Args: { p_integration_ids: string[] }
        Returns: {
          access_token: string
          integration_id: string
          refresh_token: string
        }[]
      }
      google_token_secret_name: {
        Args: { p_integration_id: string; p_kind: string }
        Returns: string
      }
      graphify_group_subgraph: {
        Args: { p_group: string; p_limit?: number }
        Returns: Json
      }
      graphify_is_admin: { Args: never; Returns: boolean }
      graphify_node_group: {
        Args: { p_community_name: string; p_source_file: string }
        Returns: string
      }
      graphify_overview: { Args: never; Returns: Json }
      graphify_search: {
        Args: { p_depth?: number; p_limit?: number; p_query: string }
        Returns: Json
      }
      green_api_webhook_secret_name: {
        Args: { p_integration_id: string; p_kind: string }
        Returns: string
      }
      green_api_webhook_tokens: {
        Args: { p_integration_id: string }
        Returns: {
          current_token: string
          previous_token: string
          set_at: string
        }[]
      }
      grok_handoff: {
        Args: {
          p_context?: string
          p_from: string
          p_reply_session?: string
          p_task: string
        }
        Returns: Json
      }
      grok_handoff_reply: {
        Args: { p_answer: string; p_request_id: string }
        Returns: Json
      }
      has_finance_permission: { Args: { _user_id: string }; Returns: boolean }
      has_finance_write_permission: {
        Args: { _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_skill_usage: {
        Args: { skill_ids: string[] }
        Returns: undefined
      }
      initialize_all_tenants_menu_items: { Args: never; Returns: undefined }
      initialize_default_custom_fields: {
        Args: { _tenant_id: string }
        Returns: undefined
      }
      initialize_default_pipeline_stages: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_lead_statuses: {
        Args: { _tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_menu_items: {
        Args: { _tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_pipeline_stages: {
        Args: { _tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_terminology: {
        Args: { _business_type?: string; _tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_terminology_from_preset: {
        Args: { _preset_id: string; _tenant_id: string }
        Returns: undefined
      }
      integration_display_label: { Args: { p_type: string }; Returns: string }
      integration_needs_reauth: { Args: { p_settings: Json }; Returns: boolean }
      is_automation_shared_to_tenant: {
        Args: { _automation_id: string; _tenant_id: string }
        Returns: boolean
      }
      is_channel_admin: {
        Args: { p_channel_id: string; p_user_id: string }
        Returns: boolean
      }
      is_channel_member: {
        Args: { p_channel_id: string; p_user_id: string }
        Returns: boolean
      }
      is_google_integration_type: { Args: { p_type: string }; Returns: boolean }
      is_passed_on_line: {
        Args: { p_content: string; p_role: string }
        Returns: boolean
      }
      is_public_team_channel: {
        Args: { p_channel_id: string; p_user_id: string }
        Returns: boolean
      }
      is_root_tenant: { Args: { tenant_id: string }; Returns: boolean }
      is_seo_staff: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_user_admin_of_automation_source_tenant: {
        Args: { _automation_id: string; _user_id: string }
        Returns: boolean
      }
      is_user_in_automation_source_tenant: {
        Args: { _automation_id: string; _user_id: string }
        Returns: boolean
      }
      kb_match_pointers: {
        Args: {
          p_category?: string
          p_limit?: number
          p_query_embedding: string
          p_since_days?: number
          p_tenant_id: string
        }
        Returns: {
          category: string
          entity_id: string
          entity_type: string
          id: string
          path: string
          ref_date: string
          similarity: number
          subcategory: string
          summary: string
          title: string
        }[]
      }
      kick_internal_function: {
        Args: { p_body: Json; p_function: string }
        Returns: number
      }
      landing_page_client_matches: {
        Args: { p_client_id: string; p_tenant_id: string }
        Returns: boolean
      }
      landing_page_save_settings: {
        Args: {
          p_item_id: string
          p_lead_to_crm: boolean
          p_lead_to_webhook: boolean
          p_slug: string
          p_subdomain: string
          p_webhook_url?: string
        }
        Returns: string
      }
      landing_site_of_project: {
        Args: { p_item_id: string }
        Returns: {
          site_id: string
          tenant_id: string
        }[]
      }
      landing_site_save_domain: {
        Args: { p_domain: string; p_item_id: string }
        Returns: undefined
      }
      landing_site_save_tracking: {
        Args: {
          p_ga4_id: string
          p_gtm_id: string
          p_item_id: string
          p_meta_pixel_id: string
        }
        Returns: undefined
      }
      lead_origin_tag_names: {
        Args: { p_campaign_name: string; p_source: string }
        Returns: string[]
      }
      lead_pipeline_kanban_orphan_stage_key: { Args: never; Returns: string }
      lead_response_status_value: {
        Args: { p_status: string }
        Returns: string
      }
      lead_source_compact: { Args: { p_source: string }; Returns: string }
      lead_source_is_given: { Args: { p_source: string }; Returns: boolean }
      lead_source_key: { Args: { p_source: string }; Returns: string }
      lead_source_matches: {
        Args: { p_source: string; p_wanted: string }
        Returns: boolean
      }
      lead_source_tag_name: { Args: { p_source: string }; Returns: string }
      lead_status_label: {
        Args: { p_field: string; p_key: string; p_tenant_id: string }
        Returns: string
      }
      line_text_recipients: {
        Args: {
          p_except_broadcast_id?: string
          p_include_waiting: boolean
          p_integration_id: string
          p_tenant_id: string
          p_text: string
        }
        Returns: {
          phone: string
        }[]
      }
      link_visitor_to_lead: {
        Args: {
          p_lead_id: string
          p_tracking_id: string
          p_visitor_fingerprint: string
        }
        Returns: string
      }
      list_report_whatsapp_senders: {
        Args: { p_tenant_id: string; p_user_id?: string }
        Returns: {
          caller_can_manage: boolean
          carmen_role: string
          display_name: string
          group_chat_ids: string[]
          id: string
          integration_type: string
          is_shared: boolean
          last4: string
          org_wide: boolean
          owner_name: string
          owner_tenant_id: string
          owner_tenant_name: string
          owner_user_id: string
          ready: boolean
        }[]
      }
      list_system_cron_jobs: {
        Args: never
        Returns: {
          active: boolean
          command: string
          fail_count_7d: number
          jobid: number
          jobname: string
          last_duration_ms: number
          last_return_message: string
          last_run_at: string
          last_status: string
          schedule: string
          success_count_7d: number
        }[]
      }
      log_signature_event: {
        Args: {
          _document_id: string
          _event_type: string
          _ip?: string
          _metadata?: Json
          _recipient_id: string
        }
        Returns: undefined
      }
      make_settings_status: { Args: { p_tenant_id: string }; Returns: Json }
      mark_all_chats_read: { Args: { p_tenant_id: string }; Returns: number }
      mark_automation_log_delivery_failure: {
        Args: { p_error: Json; p_provider_message_id: string }
        Returns: boolean
      }
      match_agent_memory: {
        Args: {
          p_agent_id: string
          p_limit?: number
          p_query_embedding: string
        }
        Returns: {
          category: string
          id: string
          importance: number
          similarity: number
          summary: string
          title: string
        }[]
      }
      match_agent_tools: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          similarity: number
          tool_name: string
        }[]
      }
      meeting_summary_task_campaigner: {
        Args: { p_owner: string; p_tenant_id: string }
        Returns: string
      }
      meeting_summary_task_note: {
        Args: { p_due_text: string; p_owner: string }
        Returns: string
      }
      member_outranks: {
        Args: { p_actor: string; p_target: string; p_tenant_id: string }
        Returns: boolean
      }
      merge_assigned_campaigner_duplicate: {
        Args: { p_canonical: string; p_duplicate: string }
        Returns: string
      }
      merge_duplicate_campaigner_pair: {
        Args: { p_left: string; p_right: string }
        Returns: string
      }
      merge_orphan_profile_by_email: {
        Args: { _auth_user_id: string; _email: string }
        Returns: undefined
      }
      migrate_storyboard_to_video_scenes: {
        Args: { p_item_id?: string }
        Returns: number
      }
      my_chat_line_ids: { Args: never; Returns: string[] }
      next_task_recurrence_date: {
        Args: {
          as_of_date?: string
          base_date: string
          frequency: string
          frequency_interval: number
          monthday?: number
          weekday?: number
        }
        Returns: string
      }
      normalize_client_update_type: {
        Args: { p_type: string }
        Returns: string
      }
      normalize_google_customer_id: { Args: { raw: string }; Returns: string }
      normalize_meta_ad_account_id: { Args: { raw: string }; Returns: string }
      offboard_tenant_member: {
        Args: {
          p_actor: string
          p_status: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          account_deleted: boolean
          remaining_tenants: number
        }[]
      }
      onboarding_add_card_links: {
        Args: {
          p_client_id?: string
          p_lead_id?: string
          p_links?: Json
          p_tenant_id: string
        }
        Returns: undefined
      }
      onboarding_claim_public_link: {
        Args: {
          p_ip_hash: string
          p_max_ip_links_hour: number
          p_max_tenant_links_day: number
          p_question_set_id: string
          p_tenant_id: string
          p_token_hash: string
        }
        Returns: string
      }
      onboarding_claim_transcription: {
        Args: { p_max: number; p_token_hash: string }
        Returns: Json
      }
      onboarding_claim_turn: {
        Args: { p_content: string; p_max_turns: number; p_token_hash: string }
        Returns: Json
      }
      onboarding_merged_links: {
        Args: { p_card: Json; p_new: Json }
        Returns: Json
      }
      own_claude_label: { Args: { p_tenant_id: string }; Returns: string }
      own_claude_messages: {
        Args: {
          p_after: string
          p_before: string
          p_limit: number
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          surface: string
        }[]
      }
      own_claude_phone: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      own_claude_routes: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: {
          allowed_phones: string[]
          integration_id: string
          is_first: boolean
          label: string
          route_id: string
        }[]
      }
      own_claude_thread: {
        Args: { p_before?: string; p_limit?: number; p_tenant_id: string }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
          surface: string
        }[]
      }
      own_claude_thread_for_message: {
        Args: { p_phone?: string; p_tenant_id: string; p_user_id: string }
        Returns: {
          content: string
          created_at: string
          role: string
          surface: string
        }[]
      }
      own_claude_thread_log: {
        Args: {
          p_answer: string
          p_owner_text: string
          p_ref: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      own_claude_thread_open: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: string
      }
      own_claude_thread_read: {
        Args: {
          p_after?: string
          p_limit?: number
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          content: string
          created_at: string
          role: string
          surface: string
        }[]
      }
      own_claude_whatsapp: {
        Args: {
          p_after: string
          p_before: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          role: string
        }[]
      }
      patch_marketing_work_item: {
        Args: {
          p_item_id: string
          p_payload_patch?: Json
          p_status?: string
          p_tenant_id: string
          p_title?: string
        }
        Returns: {
          id: string
          status: Database["public"]["Enums"]["marketing_item_status"]
          title: string
        }[]
      }
      permanently_delete_archived_leads: {
        Args: { p_lead_ids: string[] }
        Returns: number
      }
      phone_match_key: { Args: { p_phone: string }; Returns: string }
      phone_request_add: {
        Args: {
          p_arguments: Json
          p_needs: string
          p_tenant_id: string
          p_tool: string
          p_user_id: string
        }
        Returns: Json
      }
      phone_request_take: {
        Args: { p_device_id: string; p_id: string }
        Returns: Json
      }
      phone_requests_open: {
        Args: { p_device_id: string; p_tenant_id: string; p_tools: string[] }
        Returns: Json
      }
      phone_ring_state: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      phone_ring_sync: {
        Args: {
          p_app: string
          p_app_version: string
          p_calendar_allowed: boolean
          p_device_id: string
          p_done?: Json
          p_sounds_allowed: boolean
          p_tenant_id: string
        }
        Returns: Json
      }
      phone_rings_active: {
        Args: { p_tenant_ids: string[]; p_user_id: string }
        Returns: {
          id: string
          rings_at: string
          sound: string
          task_id: string
          tenant_id: string
          text: string
        }[]
      }
      produce_video:
        | {
            Args: {
              p_aspect?: string
              p_estimate?: Json
              p_generate_audio?: boolean
              p_item_id: string
              p_music_prompt?: string
              p_provider?: string
              p_redo_preview?: boolean
              p_stage_id?: string
              p_voice_id?: string
              p_with_music?: boolean
              p_with_voice?: boolean
            }
            Returns: Json
          }
        | { Args: { p_item_id: string; p_options: Json }; Returns: Json }
      prune_orphan_sales_person_agencies: {
        Args: { p_sales_person_id: string }
        Returns: number
      }
      prune_orphan_user_managed_agencies: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: number
      }
      pulse_campaign_records: {
        Args: {
          p_after_day?: string
          p_after_id?: string
          p_after_table_id?: string
          p_from: string
          p_limit?: number
          p_table_ids: string[]
          p_to: string
        }
        Returns: {
          data: Json
          day: string
          id: string
          table_id: string
        }[]
      }
      pulse_open_integration_disconnects: {
        Args: { p_tenant_id: string }
        Returns: {
          account_label: string
          disconnected_at: string
          event_id: string
          integration_id: string
          integration_type: string
          provider_label: string
          report_tables: number
          shared_with_tenants: string[]
        }[]
      }
      queue_narration_guide: {
        Args: {
          p_estimate?: Json
          p_guide: Json
          p_item_id: string
          p_stage_id?: string
          p_voice_id: string
        }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      queue_video_clips: {
        Args: {
          p_aspect?: string
          p_estimate?: Json
          p_generate_audio?: boolean
          p_item_id: string
          p_provider?: string
          p_scene_ids: string[]
          p_stage_id?: string
        }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      queue_video_lipsync: {
        Args: {
          p_estimate?: Json
          p_item_id: string
          p_retry?: boolean
          p_scene_ids: string[]
          p_stage_id?: string
        }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      queue_video_render: {
        Args: { p_aspect?: string; p_item_id: string; p_stage_id?: string }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      queue_video_sound: {
        Args: {
          p_estimate?: Json
          p_item_id: string
          p_kind: string
          p_prompt?: string
          p_provider?: string
          p_scene_ids?: string[]
          p_stage_id?: string
          p_voice_id?: string
        }
        Returns: {
          attempts: number
          cost_usd: number
          created_at: string
          created_by: string | null
          credits: number | null
          error: string | null
          finished_at: string | null
          id: string
          input: Json
          item_id: string | null
          kind: string | null
          model: string | null
          output: Json
          provider: string | null
          provider_job_id: string | null
          scene_id: string | null
          stage_id: string | null
          started_at: string | null
          status: string
          tenant_id: string
          tokens_in: number
          tokens_out: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reactivate_tenant_member: {
        Args: { p_actor: string; p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      record_client_card_entry: {
        Args: {
          p_attributed_user?: string
          p_client: string
          p_content: string
          p_counts_as_contact?: boolean
          p_metadata?: Json
          p_source?: string
          p_source_ref?: string
          p_tenant: string
          p_update_type?: string
        }
        Returns: {
          attributed_user_id: string
          attribution: string
          entry_id: string
          inserted: boolean
        }[]
      }
      record_client_group_event: {
        Args: {
          p_client: string
          p_happened_at: string
          p_kind: string
          p_source_ref: string
          p_summary: string
          p_tenant: string
        }
        Returns: {
          event_id: string
          inserted: boolean
        }[]
      }
      record_integration_failure: {
        Args: { p_provider: string; p_tenant_id: string }
        Returns: undefined
      }
      record_integration_result: {
        Args: {
          p_cooldown_minutes?: number
          p_failure_threshold?: number
          p_provider: string
          p_success: boolean
          p_tenant_id: string
        }
        Returns: undefined
      }
      record_integration_success: {
        Args: { p_provider: string; p_tenant_id: string }
        Returns: undefined
      }
      release_instant_pulse_alerts_run: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      release_manychat_destination_lock: {
        Args: { p_destination_key: string }
        Returns: undefined
      }
      replace_sales_person_agencies: {
        Args: { p_agency_ids?: string[]; p_sales_person_id: string }
        Returns: undefined
      }
      replace_user_managed_agencies: {
        Args: { p_agency_ids?: string[]; p_user_id: string }
        Returns: undefined
      }
      report_agency_shared_with_caller: {
        Args: { _table_id: string }
        Returns: boolean
      }
      report_whatsapp_sender_usable: {
        Args: {
          p_integration_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      request_client_access: {
        Args: {
          p_email?: string
          p_name: string
          p_phone?: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          outcome: string
          request_ids: string[]
        }[]
      }
      require_tenant_reader: { Args: { p_tenant_id: string }; Returns: boolean }
      reserve_line_send_slot: {
        Args: {
          p_integration_id: string
          p_max_gap_seconds: number
          p_max_wait_ms: number
          p_min_gap_seconds: number
        }
        Returns: number
      }
      reserve_unofficial_line_send: {
        Args: { p_line_key: string; p_max_wait_ms: number }
        Returns: number
      }
      resolve_managed_agencies_tenant: {
        Args: { p_user_id: string }
        Returns: string
      }
      resolve_send_recipient: {
        Args: {
          p_address: string
          p_group_id?: string
          p_shape: string
          p_tenant_id: string
        }
        Returns: {
          ambiguous: boolean
          client_ids: string[]
          group_id: string
          lead_id: string
          recipient_kind: string
          sender_staff: boolean
        }[]
      }
      resolve_whatsapp_group_client: {
        Args: { p_group: string }
        Returns: string
      }
      restore_archived_leads: {
        Args: { p_lead_ids: string[] }
        Returns: number
      }
      run_ddl_once: { Args: { sql: string }; Returns: string }
      run_system_cron_job_now: { Args: { p_jobid: number }; Returns: string }
      save_github_agent_token: {
        Args: { p_repo: string; p_tenant_id: string; p_token: string }
        Returns: undefined
      }
      save_video_storyboard: {
        Args: { p_item_id: string; p_scenes: Json }
        Returns: {
          clip_asset_id: string | null
          clip_stale: boolean
          created_at: string
          created_by: string | null
          duration_s: number
          focal_x: number
          id: string
          item_id: string
          locked: boolean
          meta: Json
          motion_prompt: string
          overlay_text: string
          position: number
          shot: string
          status: Database["public"]["Enums"]["marketing_video_scene_status"]
          still_asset_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          visual_prompt: string
          voice_asset_id: string | null
          voiceover_text: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_video_scenes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_contacts_for_chat:
        | {
            Args: { p_search_term: string }
            Returns: {
              active_chat_provider: Database["public"]["Enums"]["chat_provider"]
              agency_id: string
              agency_name: string
              contact_id: string
              contact_name: string
              contact_type: string
              email: string
              has_messages: boolean
              is_blocked: boolean
              last_message_at: string
              manychat_subscriber_id: string
              name: string
              phone: string
              unread_count: number
            }[]
          }
        | {
            Args: { p_search_term: string; p_tenant_id?: string }
            Returns: {
              active_chat_provider: Database["public"]["Enums"]["chat_provider"]
              agency_id: string
              agency_name: string
              contact_id: string
              contact_name: string
              contact_type: string
              email: string
              has_messages: boolean
              is_blocked: boolean
              last_message_at: string
              manychat_subscriber_id: string
              name: string
              phone: string
              sender_phone: string
              unread_count: number
              whatsapp_avatar_url: string
            }[]
          }
      send_scope_tenant_ids: { Args: { p_tenant: string }; Returns: string[] }
      set_report_whatsapp_sender: {
        Args: { p_integration_id?: string; p_tenant_id: string }
        Returns: undefined
      }
      set_video_production: {
        Args: { p_item_id: string; p_patch: Json }
        Returns: Json
      }
      signature_field_value_is_valid: {
        Args: { _type: string; _value: string }
        Returns: boolean
      }
      signature_png_is_valid: { Args: { _value: string }; Returns: boolean }
      similar_client_exists: {
        Args: {
          p_email?: string
          p_known?: string[]
          p_name: string
          p_phone?: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      site_assert_editor: {
        Args: { _actor_id: string; _actor_kind: string; _tenant_id: string }
        Returns: undefined
      }
      site_chat_claim_lead: {
        Args: {
          p_duplicate_days: number
          p_max_alerts_day: number
          p_max_ip_leads_hour: number
          p_phone: string
          p_session_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      site_chat_claim_turn: {
        Args: {
          p_content: string
          p_ip_hash: string
          p_max_ip_turns_hour: number
          p_max_session_turns: number
          p_max_tenant_turns_day: number
          p_page: string
          p_retention_days: number
          p_session_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      site_publish: {
        Args: {
          _actor_id: string
          _actor_kind: string
          _document_id: string
          _expected_version: number
          _tenant_id: string
        }
        Returns: {
          created_at: string
          draft: Json
          id: string
          kind: string
          published: Json | null
          published_at: string | null
          published_by: string | null
          published_version: number | null
          site_id: string
          slug: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "site_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      site_raise_missing_or_conflict: {
        Args: { _document_id: string; _tenant_id: string }
        Returns: undefined
      }
      site_rollback: {
        Args: {
          _actor_id: string
          _actor_kind: string
          _document_id: string
          _expected_version: number
          _tenant_id: string
          _to_version: number
        }
        Returns: {
          created_at: string
          draft: Json
          id: string
          kind: string
          published: Json | null
          published_at: string | null
          published_by: string | null
          published_version: number | null
          site_id: string
          slug: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "site_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      site_save_draft: {
        Args: {
          _actor_id: string
          _actor_kind: string
          _content: Json
          _expected_version: number
          _kind: string
          _site_id: string
          _slug: string
          _tenant_id: string
        }
        Returns: {
          created_at: string
          draft: Json
          id: string
          kind: string
          published: Json | null
          published_at: string | null
          published_by: string | null
          published_version: number | null
          site_id: string
          slug: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "site_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      store_github_agent_token: {
        Args: { p_tenant_id: string; p_token: string }
        Returns: undefined
      }
      store_google_token_in_vault: {
        Args: { p_integration_id: string; p_kind: string; p_token: string }
        Returns: undefined
      }
      store_green_api_webhook_token: {
        Args: { p_integration_id: string; p_token: string }
        Returns: undefined
      }
      submit_signature_by_token:
        | {
            Args: { _ip?: string; _signature_data: string; _token: string }
            Returns: Json
          }
        | {
            Args: {
              _field_values?: Json
              _ip?: string
              _signature_data: string
              _token: string
            }
            Returns: Json
          }
      sunday_digest_slot_open: {
        Args: { p_last_sent_at: string; p_now: string; p_window_end: string }
        Returns: boolean
      }
      sync_lead_origin_tags_for_lead: {
        Args: { p_lead_id: string }
        Returns: undefined
      }
      team_memory_finish: {
        Args: {
          p_key: string
          p_outcome: string
          p_source_label: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      team_memory_read: {
        Args: {
          p_key?: string
          p_scope?: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      team_memory_write: {
        Args: {
          p_content: string
          p_key: string
          p_scope: string
          p_source_label: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: Json
      }
      telegram_bot_state_source_tenant: {
        Args: { _state_id: string }
        Returns: string
      }
      tenant_ancestors: { Args: { p_tenant_id: string }; Returns: string[] }
      tenant_can_use_integration: {
        Args: { p_integration_id: string; p_tenant_id: string }
        Returns: boolean
      }
      tenant_can_write_client: {
        Args: { p_client: string; p_tenant: string }
        Returns: boolean
      }
      tenant_claude_app_fire: {
        Args: {
          p_conversation_id: string
          p_message: string
          p_sender_name?: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          label: string
          request_id: string
        }[]
      }
      tenant_claude_app_reply: {
        Args: {
          p_reply_key: string
          p_request_id: string
          p_tenant_id: string
          p_text: string
          p_user_id: string
        }
        Returns: string
      }
      tenant_claude_connection_save: {
        Args: {
          p_allowed_phones?: string[]
          p_fire_token: string
          p_fire_url: string
          p_for_user_id?: string
          p_integration_id?: string
          p_tenant_id: string
          p_wake_word: string
        }
        Returns: string
      }
      tenant_claude_connections: {
        Args: { p_tenant_id: string }
        Returns: {
          active: boolean
          allowed_phones: string[]
          integration_id: string
          link_id: string
          user_id: string
          wake_word: string
        }[]
      }
      tenant_claude_link_move: {
        Args: {
          p_integration_id?: string
          p_link_id: string
          p_tenant_id: string
        }
        Returns: string
      }
      tenant_claude_link_save: {
        Args: {
          p_fire_token: string
          p_fire_url: string
          p_for_user_id?: string
          p_integration_id?: string
          p_tenant_id: string
        }
        Returns: string
      }
      tenant_claude_member_list: {
        Args: { p_tenant_id: string }
        Returns: {
          connected: boolean
          email: string
          full_name: string
          phone: string
          user_id: string
        }[]
      }
      tenant_claude_member_remove: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      tenant_claude_member_save: {
        Args: { p_phone: string; p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      tenant_claude_my_connections: {
        Args: { p_tenant_id: string }
        Returns: {
          integration_id: string
          link_id: string
          wake_word: string
        }[]
      }
      tenant_claude_phone: { Args: { p_phone: string }; Returns: string }
      tenant_claude_phone_set: {
        Args: {
          p_allowed: boolean
          p_link_id: string
          p_phone: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      tenant_claude_request_reply: {
        Args: {
          p_reply_key: string
          p_request_id: string
          p_tenant_id: string
          p_user_id: string
        }
        Returns: {
          chat_phone: string
          integration_id: string
        }[]
      }
      tenant_claude_route_save: {
        Args: {
          p_allowed_phones?: string[]
          p_for_user_id?: string
          p_integration_id?: string
          p_tenant_id: string
          p_wake_word: string
        }
        Returns: string
      }
      tenant_claude_save_user: {
        Args: { p_for_user_id: string; p_tenant_id: string }
        Returns: string
      }
      tenant_claude_sender_label: {
        Args: { p_phone: string; p_tenant_id: string; p_whatsapp_name: string }
        Returns: string
      }
      tenant_claude_user_is_admin: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      tenant_claude_whatsapp_fire: {
        Args: {
          p_chat_phone: string
          p_integration_id: string
          p_message: string
          p_route_id: string
          p_sender_name?: string
        }
        Returns: string
      }
      tenant_departed_members: {
        Args: { p_tenant_ids: string[] }
        Returns: {
          full_name: string
          status: string
          tenant_id: string
          user_id: string
        }[]
      }
      tenant_holds_agency: {
        Args: { _agency_id: string; _need_write: boolean; _tenant_id: string }
        Returns: boolean
      }
      tenant_integration_api_key: {
        Args: { p_integration_id: string }
        Returns: string
      }
      tenant_member_is_owner: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      tenant_member_known_phones: {
        Args: { p_tenant_id: string }
        Returns: {
          phone: string
          source: string
          user_id: string
        }[]
      }
      tenant_member_names: {
        Args: { p_tenant_id: string }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      tenant_member_phone_list: {
        Args: { p_tenant_id: string }
        Returns: {
          email: string
          full_name: string
          is_admin: boolean
          is_owner: boolean
          known_phone: string
          known_source: string
          phone: string
          user_id: string
        }[]
      }
      tenant_member_phone_remove: {
        Args: { p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      tenant_member_phone_save: {
        Args: { p_phone: string; p_tenant_id: string; p_user_id: string }
        Returns: undefined
      }
      try_acquire_manychat_destination_lock: {
        Args: { p_destination_key: string; p_ttl_seconds?: number }
        Returns: boolean
      }
      update_make_settings: {
        Args: { p_integration_id: string; p_settings: Json }
        Returns: undefined
      }
      update_system_cron_job: {
        Args: { p_active?: boolean; p_jobid: number; p_schedule?: string }
        Returns: undefined
      }
      user_can_access_client: {
        Args: { _client_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_access_crm_table: {
        Args: { _table_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_annotate_lead: { Args: { _lead_id: string }; Returns: boolean }
      user_can_delete_users_for_tenant: {
        Args: { check_tenant_id: string }
        Returns: boolean
      }
      user_can_edit_site: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_link_whatsapp_chat: {
        Args: {
          p_channel_id: string
          p_tenant_id: string
          p_whatsapp_chat_id: string
          p_whatsapp_group_id: string
        }
        Returns: boolean
      }
      user_can_manage_campaigners_for_tenant: {
        Args: { check_tenant_id: string }
        Returns: boolean
      }
      user_can_manage_client_card_entries: {
        Args: { check_tenant_id: string }
        Returns: boolean
      }
      user_can_manage_crm_dashboard: {
        Args: {
          _agency_id: string
          _client_id: string
          _tenant_id: string
          _user_id: string
        }
        Returns: boolean
      }
      user_can_update_task_in_tenant: {
        Args: {
          p_tenant_id: string
          t: Database["public"]["Tables"]["tasks"]["Row"]
        }
        Returns: boolean
      }
      user_can_view_campaigner: {
        Args: { _campaigner_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_view_client_send_refusal: {
        Args: { p_client_id: string; p_tenant_id: string }
        Returns: boolean
      }
      user_has_agency_access: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      user_has_app_role_in_tenant: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _tenant_id: string
          _user_id: string
        }
        Returns: boolean
      }
      user_has_calendar_access: {
        Args: {
          _accessor_user_id: string
          _owner_user_id: string
          _required_permission?: string
        }
        Returns: boolean
      }
      user_has_cross_tenant_agency_access: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      user_has_cross_tenant_client_access: {
        Args: { p_client_id: string; p_user_id: string }
        Returns: boolean
      }
      user_has_cross_tenant_integration_access: {
        Args: { _integration_tenant_id: string; _user_id: string }
        Returns: boolean
      }
      user_has_integration_access: {
        Args: { p_integration_id: string }
        Returns: boolean
      }
      user_has_integration_permission: {
        Args: { p_integration_id: string; p_user_id: string }
        Returns: boolean
      }
      user_has_seo_scope: { Args: { _user_id: string }; Returns: boolean }
      user_is_restricted_client_viewer: {
        Args: { _user_id: string }
        Returns: boolean
      }
      user_is_tenant_member: {
        Args: { check_tenant_id: string }
        Returns: boolean
      }
      user_manages_agency: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      user_owns_agency: {
        Args: { _agency_id: string; _user_id: string }
        Returns: boolean
      }
      user_owns_integration: {
        Args: { p_integration_id: string }
        Returns: boolean
      }
      user_seo_shared_agency_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      user_seo_tenant_ids: { Args: { _user_id: string }; Returns: string[] }
      validate_crm_record: {
        Args: { p_data: Json; p_table_id: string }
        Returns: boolean
      }
      video_film_talks: { Args: { p_item_id: string }; Returns: boolean }
      video_narrated_scenes: {
        Args: { p_item_id: string }
        Returns: {
          line: string
          scene_id: string
          scene_position: number
          tenant_id: string
          voice_asset_id: string
        }[]
      }
      video_narration_line: {
        Args: { p_meta: Json; p_voiceover: string }
        Returns: string
      }
      video_narration_ready: { Args: { p_item_id: string }; Returns: boolean }
      video_project_voice: { Args: { p_payload: Json }; Returns: string }
      video_run_estimate: {
        Args: { p_estimate: Json; p_share: number }
        Returns: Json
      }
      video_scene_share: {
        Args: { p_scenes: number; p_seconds: number; p_total_seconds: number }
        Returns: number
      }
      video_take_current: {
        Args: { p_line: string; p_meta: Json; p_voice: string }
        Returns: boolean
      }
      video_talking_line: {
        Args: { p_meta: Json; p_voiceover: string }
        Returns: string
      }
      video_voice_matches: {
        Args: { p_meta: Json; p_voice: string }
        Returns: boolean
      }
      wa_gateway_aios_owner: { Args: never; Returns: number }
      wa_gateway_attach_number: {
        Args: {
          p_gateway_url: string
          p_instance_id: string
          p_tenant_id: string
          p_webhook_url: string
        }
        Returns: Json
      }
      wa_gateway_auto_attach: { Args: { p_instance_id: string }; Returns: Json }
      wa_gateway_client_belongs_to_tenant: {
        Args: { client_id: string; tenant_id: string }
        Returns: boolean
      }
      wa_gateway_cut_over_line: {
        Args: {
          p_gateway_url?: string
          p_instance_id: string
          p_integration_id: string
          p_webhook_url: string
        }
        Returns: Json
      }
      wa_gateway_instance_levels: {
        Args: { _auth_user_id: string; _tenant_id: string }
        Returns: {
          access_level: Database["public"]["Enums"]["wa_line_access_level"]
          instance_id: string
        }[]
      }
      wa_gateway_is_tenant_admin: {
        Args: { _auth_user_id: string; _tenant_id: string }
        Returns: boolean
      }
      wa_gateway_line_endpoints: {
        Args: never
        Returns: {
          gateway_url: string
          webhook_url: string
        }[]
      }
      wa_gateway_line_scan_token: {
        Args: {
          p_integration_id: string
          p_tenant_id: string
          p_ttl_hours?: number
        }
        Returns: Json
      }
      wa_gateway_media_add: {
        Args: {
          p_auth_user_id: string
          p_file_key: string
          p_mime_type: string
          p_name: string
          p_size: number
          p_tenant_id: string
          p_url: string
        }
        Returns: number
      }
      wa_gateway_media_list: {
        Args: {
          p_auth_user_id: string
          p_limit: number
          p_search: string
          p_tenant_id: string
        }
        Returns: {
          created_at: string
          id: number
          mime_type: string
          name: string
          size: number
          url: string
        }[]
      }
      wa_gateway_media_owner: {
        Args: { p_auth_user_id: string }
        Returns: number
      }
      wa_gateway_needs_line: { Args: { p_number: unknown }; Returns: boolean }
      wa_gateway_open_line: {
        Args: {
          p_country_code?: string
          p_gateway_url: string
          p_name: string
          p_tenant_id: string
          p_webhook_url: string
        }
        Returns: Json
      }
      wa_gateway_roll_back_line: {
        Args: { p_integration_id: string }
        Returns: Json
      }
      wa_gateway_super_admin_tenants: {
        Args: { _auth_user_id: string }
        Returns: {
          tenant_id: string
          tenant_name: string
        }[]
      }
      wa_line_access_level: {
        Args: { _integration_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["wa_line_access_level"]
      }
      wa_line_my_access_level: {
        Args: { _integration_id: string }
        Returns: Database["public"]["Enums"]["wa_line_access_level"]
      }
      wa_media_link: {
        Args: {
          p_message_id: string
          p_tenant_id: string
          p_valid_minutes?: number
        }
        Returns: string
      }
      whatsapp_group_client_ids: {
        Args: { p_group: string }
        Returns: string[]
      }
      whatsapp_group_link_tenant_ok: {
        Args: { p_group_tenant: string; p_link_tenant: string }
        Returns: boolean
      }
      workshop_archive_project: {
        Args: { p_item_id: string }
        Returns: undefined
      }
      workshop_assign_client: {
        Args: { p_client_id?: string; p_item_id: string }
        Returns: {
          client_id: string | null
          created_at: string
          created_by: string | null
          current_stage_id: string | null
          id: string
          links: Json
          payload: Json
          pipeline_id: string | null
          scheduled_date: string | null
          status: Database["public"]["Enums"]["marketing_item_status"]
          target_channel: string | null
          tenant_id: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "marketing_work_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workshop_budget_short: { Args: { p_run_id: string }; Returns: boolean }
      workshop_create_project: {
        Args: {
          p_client_id?: string
          p_kind: string
          p_tenant_id: string
          p_title: string
        }
        Returns: string
      }
      workshop_creative_stage: {
        Args: { p_client_id?: string; p_tenant_id: string }
        Returns: {
          pipeline_id: string
          stage_id: string
        }[]
      }
      workshop_department_stage: {
        Args: {
          p_client: string
          p_stage_type: string
          p_tenant: string
          p_track: string
        }
        Returns: string
      }
      workshop_edit_page: {
        Args: { p_artifact_id: string; p_beats?: Json; p_text?: string }
        Returns: {
          created_at: string
          created_by: string | null
          folder: string
          id: string
          item_id: string
          kind: string
          meta: Json
          ref_id: string | null
          ref_table: string | null
          status: string
          tenant_id: string
          thumb_url: string | null
          title: string
          updated_at: string
          url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "workshop_artifacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workshop_edit_scene_text: {
        Args: {
          p_dialogue?: string
          p_overlay_text?: string
          p_scene_id: string
          p_voiceover_text?: string
        }
        Returns: {
          clip_asset_id: string | null
          clip_stale: boolean
          created_at: string
          created_by: string | null
          duration_s: number
          focal_x: number
          id: string
          item_id: string
          locked: boolean
          meta: Json
          motion_prompt: string
          overlay_text: string
          position: number
          shot: string
          status: Database["public"]["Enums"]["marketing_video_scene_status"]
          still_asset_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          visual_prompt: string
          voice_asset_id: string | null
          voiceover_text: string
        }
        SetofOptions: {
          from: "*"
          to: "marketing_video_scenes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      workshop_list_projects: {
        Args: { p_client?: string; p_limit?: number; p_tenant_id: string }
        Returns: {
          client_id: string
          client_name: string
          department_hint: string
          format: string
          has_board: boolean
          has_copy: boolean
          has_creative: boolean
          has_seo_plan: boolean
          id: string
          project_type: string
          stage_type: string
          status: string
          target_channel: string
          title: string
          track: string
          updated_at: string
          workshop_edit: boolean
        }[]
      }
      workshop_narration_take: { Args: { p_item_id: string }; Returns: Json }
      workshop_pending_artifact: {
        Args: {
          p_item_id: string
          p_kind: string
          p_scene_id?: string
          p_tenant_id: string
        }
        Returns: string
      }
      workshop_rename_project: {
        Args: { p_item_id: string; p_title: string }
        Returns: undefined
      }
      workshop_set_mode: {
        Args: { p_item_id: string; p_mode: string }
        Returns: string
      }
      workshop_settle_pending_artifact: {
        Args: {
          p_add_meta: Json
          p_artifact_id: string
          p_asset_id: string
          p_drop_meta: string[]
          p_thumb_url: string
          p_url: string
        }
        Returns: undefined
      }
    }
    Enums: {
      agency_status: "active" | "paused" | "former"
      agent_memory_layer: "working" | "episodic" | "semantic" | "user_model"
      app_role:
        | "owner"
        | "agency_owner"
        | "team_manager"
        | "campaigner"
        | "sales_person"
        | "super_admin"
        | "seo"
      automation_action:
        | "webhook"
        | "email"
        | "notification"
        | "update_status"
        | "send_whatsapp"
        | "create_manychat_subscriber"
        | "send_greenapi_message"
        | "add_lead_update"
        | "add_client_update"
        | "send_greenapi_to_campaigner"
        | "create_task"
        | "create_lead"
        | "send_meta_whatsapp_message"
        | "send_signature"
        | "send_telegram"
        | "add_lead_tag"
        | "assign_agency"
      automation_trigger:
        | "task_assigned"
        | "task_status_changed"
        | "lead_status_changed"
        | "lead_created"
        | "client_created"
        | "client_status_changed"
        | "onboarding_status_changed"
        | "meeting_created"
        | "task_calendar_created"
        | "task_overdue"
        | "meeting_day_after"
        | "meeting_same_day"
        | "inbound_webhook_task"
        | "inbound_webhook_lead"
        | "manual_command"
        | "whatsapp_message_received"
        | "carmen_whatsapp_session"
        | "telegram_message_received"
        | "account_stopped_spending"
        | "ad_account_billing_issue"
        | "ad_account_blocked"
        | "integration_disconnected"
      chat_provider:
        | "manychat"
        | "green_api"
        | "internal"
        | "manus_wa"
        | "meta_whatsapp"
      client_auto_send_kind: "lead_alert" | "campaign_alert" | "automation"
      client_auto_send_target: "whatsapp_group" | "whatsapp_direct" | "email"
      client_mood_status:
        | "happy"
        | "wavering"
        | "churn_risk"
        | "not_progressing"
      client_status: "active" | "paused" | "ended" | "onboarding" | "inactive"
      client_tier: "A" | "B" | "C"
      communication_status: "normal" | "sensitive" | "complaint"
      finance_type: "income" | "expense"
      interaction_type:
        | "client_initiated"
        | "campaigner_initiated"
        | "call"
        | "whatsapp"
        | "meeting"
        | "other"
        | "system_alert"
      job_priority: "critical" | "high" | "medium" | "low"
      job_status: "queued" | "running" | "done" | "failed" | "dead_letter"
      job_type: "user_action" | "workflow" | "integration" | "heavy_job"
      lead_response_status:
        | "no_answer_1"
        | "no_answer_2"
        | "no_answer_3"
        | "no_answer_4"
        | "denies_contact"
        | "not_relevant"
        | "in_progress"
      lead_source:
        | "website"
        | "referral"
        | "social_media"
        | "paid_ads"
        | "cold_call"
        | "email_campaign"
        | "event"
        | "other"
        | "whatsapp"
      lead_status:
        | "new"
        | "contacted"
        | "follow_up"
        | "proposal_sent"
        | "closed"
        | "transferred_to_onboarding"
        | "meeting_scheduled"
      marketing_approval_mode: "manual" | "auto" | "hybrid"
      marketing_item_status:
        | "draft"
        | "in_progress"
        | "waiting_approval"
        | "approved"
        | "published"
        | "failed"
        | "archived"
      marketing_stage_type:
        | "strategy"
        | "copy"
        | "creative"
        | "target_paid"
        | "target_seo"
        | "target_organic"
        | "measurement"
      marketing_video_scene_status:
        | "draft"
        | "still_generating"
        | "still_ready"
        | "still_approved"
        | "clip_generating"
        | "clip_ready"
        | "clip_approved"
        | "failed"
      onboarding_status:
        | "research_meeting"
        | "receiving_access"
        | "setup_and_content"
        | "campaign_live"
      org_type: "root" | "organization" | "sub_organization"
      payment_method: "cash" | "card" | "wire" | "check"
      priority_level: "high" | "medium" | "low"
      seo_monthly_status: "up" | "stable" | "down"
      supplier_type:
        | "campaigner"
        | "media"
        | "design"
        | "creative"
        | "dev"
        | "other"
        | "software"
        | "advertising"
      task_status: "open" | "in_progress" | "done"
      task_type: "campaign" | "collection" | "creative" | "other"
      tenant_status: "active" | "inactive" | "suspended" | "trial"
      wa_line_access_level: "view" | "operate" | "admin"
      wa_line_assignment_scope:
        | "tenant"
        | "agency"
        | "campaigner"
        | "client_team"
        | "client"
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
    Enums: {
      agency_status: ["active", "paused", "former"],
      agent_memory_layer: ["working", "episodic", "semantic", "user_model"],
      app_role: [
        "owner",
        "agency_owner",
        "team_manager",
        "campaigner",
        "sales_person",
        "super_admin",
        "seo",
      ],
      automation_action: [
        "webhook",
        "email",
        "notification",
        "update_status",
        "send_whatsapp",
        "create_manychat_subscriber",
        "send_greenapi_message",
        "add_lead_update",
        "add_client_update",
        "send_greenapi_to_campaigner",
        "create_task",
        "create_lead",
        "send_meta_whatsapp_message",
        "send_signature",
        "send_telegram",
        "add_lead_tag",
        "assign_agency",
      ],
      automation_trigger: [
        "task_assigned",
        "task_status_changed",
        "lead_status_changed",
        "lead_created",
        "client_created",
        "client_status_changed",
        "onboarding_status_changed",
        "meeting_created",
        "task_calendar_created",
        "task_overdue",
        "meeting_day_after",
        "meeting_same_day",
        "inbound_webhook_task",
        "inbound_webhook_lead",
        "manual_command",
        "whatsapp_message_received",
        "carmen_whatsapp_session",
        "telegram_message_received",
        "account_stopped_spending",
        "ad_account_billing_issue",
        "ad_account_blocked",
        "integration_disconnected",
      ],
      chat_provider: [
        "manychat",
        "green_api",
        "internal",
        "manus_wa",
        "meta_whatsapp",
      ],
      client_auto_send_kind: ["lead_alert", "campaign_alert", "automation"],
      client_auto_send_target: ["whatsapp_group", "whatsapp_direct", "email"],
      client_mood_status: [
        "happy",
        "wavering",
        "churn_risk",
        "not_progressing",
      ],
      client_status: ["active", "paused", "ended", "onboarding", "inactive"],
      client_tier: ["A", "B", "C"],
      communication_status: ["normal", "sensitive", "complaint"],
      finance_type: ["income", "expense"],
      interaction_type: [
        "client_initiated",
        "campaigner_initiated",
        "call",
        "whatsapp",
        "meeting",
        "other",
        "system_alert",
      ],
      job_priority: ["critical", "high", "medium", "low"],
      job_status: ["queued", "running", "done", "failed", "dead_letter"],
      job_type: ["user_action", "workflow", "integration", "heavy_job"],
      lead_response_status: [
        "no_answer_1",
        "no_answer_2",
        "no_answer_3",
        "no_answer_4",
        "denies_contact",
        "not_relevant",
        "in_progress",
      ],
      lead_source: [
        "website",
        "referral",
        "social_media",
        "paid_ads",
        "cold_call",
        "email_campaign",
        "event",
        "other",
        "whatsapp",
      ],
      lead_status: [
        "new",
        "contacted",
        "follow_up",
        "proposal_sent",
        "closed",
        "transferred_to_onboarding",
        "meeting_scheduled",
      ],
      marketing_approval_mode: ["manual", "auto", "hybrid"],
      marketing_item_status: [
        "draft",
        "in_progress",
        "waiting_approval",
        "approved",
        "published",
        "failed",
        "archived",
      ],
      marketing_stage_type: [
        "strategy",
        "copy",
        "creative",
        "target_paid",
        "target_seo",
        "target_organic",
        "measurement",
      ],
      marketing_video_scene_status: [
        "draft",
        "still_generating",
        "still_ready",
        "still_approved",
        "clip_generating",
        "clip_ready",
        "clip_approved",
        "failed",
      ],
      onboarding_status: [
        "research_meeting",
        "receiving_access",
        "setup_and_content",
        "campaign_live",
      ],
      org_type: ["root", "organization", "sub_organization"],
      payment_method: ["cash", "card", "wire", "check"],
      priority_level: ["high", "medium", "low"],
      seo_monthly_status: ["up", "stable", "down"],
      supplier_type: [
        "campaigner",
        "media",
        "design",
        "creative",
        "dev",
        "other",
        "software",
        "advertising",
      ],
      task_status: ["open", "in_progress", "done"],
      task_type: ["campaign", "collection", "creative", "other"],
      tenant_status: ["active", "inactive", "suspended", "trial"],
      wa_line_access_level: ["view", "operate", "admin"],
      wa_line_assignment_scope: [
        "tenant",
        "agency",
        "campaigner",
        "client_team",
        "client",
      ],
    },
  },
} as const

