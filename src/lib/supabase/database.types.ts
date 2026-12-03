// Generated from Supabase migrations. Run pnpm db:types to regenerate.
export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json | undefined };
export type Database = {
  public: {
    Tables: {
      asset_history: {
        Row: {
          id: string;
          organizational_unit_id: string;
          asset_id: string;
          event_type: string;
          previous_data: Json | null;
          new_data: Json | null;
          inventory_session_id: string | null;
          performed_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          asset_id: string;
          event_type: string;
          previous_data?: Json | null;
          new_data?: Json | null;
          inventory_session_id?: string | null;
          performed_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          asset_id?: string;
          event_type?: string;
          previous_data?: Json | null;
          new_data?: Json | null;
          inventory_session_id?: string | null;
          performed_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "asset_history_asset_id_organizational_unit_id_fkey";
            columns: ["asset_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "asset_history_inventory_session_id_organizational_unit_id_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "asset_history_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asset_history_performed_by_fkey";
            columns: ["performed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      assets: {
        Row: {
          id: string;
          organizational_unit_id: string;
          responsible_unit_code: string;
          asset_number: string;
          previous_asset_number: string | null;
          description: string;
          original_conservation_state: string | null;
          acquisition_value: number;
          complex_id: string | null;
          room_id: string | null;
          co_responsible_id: string | null;
          current_conservation_state:
            Database["public"]["Enums"]["conservation"] | null;
          current_destination:
            Database["public"]["Enums"]["destination"] | null;
          current_identification_type:
            Database["public"]["Enums"]["identification"] | null;
          current_observations: string | null;
          active: boolean;
          last_verified_at: string | null;
          last_located: boolean | null;
          source_import_id: string;
          source_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          responsible_unit_code: string;
          asset_number: string;
          previous_asset_number?: string | null;
          description: string;
          original_conservation_state?: string | null;
          acquisition_value: number;
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          current_conservation_state?:
            Database["public"]["Enums"]["conservation"] | null;
          current_destination?:
            Database["public"]["Enums"]["destination"] | null;
          current_identification_type?:
            Database["public"]["Enums"]["identification"] | null;
          current_observations?: string | null;
          active?: boolean;
          last_verified_at?: string | null;
          last_located?: boolean | null;
          source_import_id: string;
          source_order: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          responsible_unit_code?: string;
          asset_number?: string;
          previous_asset_number?: string | null;
          description?: string;
          original_conservation_state?: string | null;
          acquisition_value?: number;
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          current_conservation_state?:
            Database["public"]["Enums"]["conservation"] | null;
          current_destination?:
            Database["public"]["Enums"]["destination"] | null;
          current_identification_type?:
            Database["public"]["Enums"]["identification"] | null;
          current_observations?: string | null;
          active?: boolean;
          last_verified_at?: string | null;
          last_located?: boolean | null;
          source_import_id?: string;
          source_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assets_co_responsible_id_organizational_unit_id_fkey";
            columns: ["co_responsible_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "assets_complex_id_organizational_unit_id_fkey";
            columns: ["complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "complexes";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "assets_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assets_room_id_complex_id_organizational_unit_id_fkey";
            columns: ["room_id", "complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id", "complex_id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "assets_source_import_id_organizational_unit_id_fkey";
            columns: ["source_import_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "import_batches";
            referencedColumns: ["id", "organizational_unit_id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          organizational_unit_id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          previous_data: Json | null;
          new_data: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          previous_data?: Json | null;
          new_data?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string;
          previous_data?: Json | null;
          new_data?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      complexes: {
        Row: {
          id: string;
          organizational_unit_id: string;
          name: string;
          is_default: boolean;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          name: string;
          is_default?: boolean;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          name?: string;
          is_default?: boolean;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "complexes_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      employees: {
        Row: {
          id: string;
          organizational_unit_id: string;
          full_name: string;
          department_label: string;
          room_id: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          full_name: string;
          department_label: string;
          room_id?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          full_name?: string;
          department_label?: string;
          room_id?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "employees_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employees_room_id_organizational_unit_id_fkey";
            columns: ["room_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id", "organizational_unit_id"];
          },
        ];
      };
      export_logs: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string | null;
          export_type: string;
          file_format: string;
          filename: string;
          applied_filters: Json | null;
          generated_by: string;
          generated_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id?: string | null;
          export_type: string;
          file_format: string;
          filename: string;
          applied_filters?: Json | null;
          generated_by?: string;
          generated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string | null;
          export_type?: string;
          file_format?: string;
          filename?: string;
          applied_filters?: Json | null;
          generated_by?: string;
          generated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "export_logs_generated_by_fkey";
            columns: ["generated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "export_logs_inventory_session_id_organizational_unit_id_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "export_logs_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      import_batches: {
        Row: {
          id: string;
          organizational_unit_id: string;
          filename: string;
          file_hash: string;
          status: string;
          total_rows: number;
          inserted_rows: number;
          updated_rows: number;
          skipped_rows: number;
          invalid_rows: number;
          imported_by: string;
          completed_at: string | null;
          error_details: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          filename: string;
          file_hash: string;
          status?: string;
          total_rows: number;
          inserted_rows?: number;
          updated_rows?: number;
          skipped_rows?: number;
          invalid_rows?: number;
          imported_by: string;
          completed_at?: string | null;
          error_details?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          filename?: string;
          file_hash?: string;
          status?: string;
          total_rows?: number;
          inserted_rows?: number;
          updated_rows?: number;
          skipped_rows?: number;
          invalid_rows?: number;
          imported_by?: string;
          completed_at?: string | null;
          error_details?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "import_batches_imported_by_fkey";
            columns: ["imported_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "import_batches_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_checklist_items: {
        Row: {
          id: string;
          organizational_unit_id: string;
          checklist_id: string;
          title: string;
          description: string | null;
          completed: boolean;
          assigned_user_id: string | null;
          due_at: string | null;
          completed_at: string | null;
          completed_by: string | null;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          checklist_id: string;
          title: string;
          description?: string | null;
          completed?: boolean;
          assigned_user_id?: string | null;
          due_at?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          checklist_id?: string;
          title?: string;
          description?: string | null;
          completed?: boolean;
          assigned_user_id?: string | null;
          due_at?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_checklist_items_assigned_user_id_organizational__fkey";
            columns: ["assigned_user_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "unit_memberships";
            referencedColumns: ["user_id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checklist_items_checklist_id_organizational_unit_fkey";
            columns: ["checklist_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_checklists";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checklist_items_completed_by_fkey";
            columns: ["completed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_checklist_items_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_checklists: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          title: string;
          description: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          title: string;
          description?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string;
          title?: string;
          description?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_checklists_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_checklists_inventory_session_id_organizational_u_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checklists_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_checks: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          inventory_session_asset_id: string;
          asset_id: string;
          located: boolean;
          conservation_state:
            Database["public"]["Enums"]["conservation"] | null;
          destination: Database["public"]["Enums"]["destination"] | null;
          identification_type:
            Database["public"]["Enums"]["identification"] | null;
          requires_reassessment: boolean | null;
          complex_id: string | null;
          room_id: string | null;
          co_responsible_id: string | null;
          observations: string | null;
          checked_by: string;
          checked_at: string;
          updated_by: string;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          inventory_session_asset_id: string;
          asset_id: string;
          located: boolean;
          conservation_state?:
            Database["public"]["Enums"]["conservation"] | null;
          destination?: Database["public"]["Enums"]["destination"] | null;
          identification_type?:
            Database["public"]["Enums"]["identification"] | null;
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          observations?: string | null;
          checked_by: string;
          checked_at?: string;
          updated_by: string;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string;
          inventory_session_asset_id?: string;
          asset_id?: string;
          located?: boolean;
          conservation_state?:
            Database["public"]["Enums"]["conservation"] | null;
          destination?: Database["public"]["Enums"]["destination"] | null;
          identification_type?:
            Database["public"]["Enums"]["identification"] | null;
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          observations?: string | null;
          checked_by?: string;
          checked_at?: string;
          updated_by?: string;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_checks_checked_by_fkey";
            columns: ["checked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_checks_co_responsible_id_organizational_unit_id_fkey";
            columns: ["co_responsible_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checks_complex_id_organizational_unit_id_fkey";
            columns: ["complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "complexes";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checks_inventory_session_asset_id_inventory_sess_fkey";
            columns: [
              "inventory_session_asset_id",
              "inventory_session_id",
              "asset_id",
              "organizational_unit_id",
            ];
            isOneToOne: false;
            referencedRelation: "inventory_session_assets";
            referencedColumns: [
              "id",
              "inventory_session_id",
              "asset_id",
              "organizational_unit_id",
            ];
          },
          {
            foreignKeyName: "inventory_checks_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_checks_room_id_complex_id_organizational_unit_id_fkey";
            columns: ["room_id", "complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id", "complex_id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_checks_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_reminders: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          title: string;
          description: string | null;
          due_at: string;
          assigned_user_id: string | null;
          priority: string;
          completed_at: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          title: string;
          description?: string | null;
          due_at: string;
          assigned_user_id?: string | null;
          priority?: string;
          completed_at?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string;
          title?: string;
          description?: string | null;
          due_at?: string;
          assigned_user_id?: string | null;
          priority?: string;
          completed_at?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_reminders_assigned_user_id_organizational_unit_i_fkey";
            columns: ["assigned_user_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "unit_memberships";
            referencedColumns: ["user_id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_reminders_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_reminders_inventory_session_id_organizational_un_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_reminders_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_session_assets: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          asset_id: string;
          asset_number_snapshot: string;
          previous_asset_number_snapshot: string | null;
          responsible_unit_code_snapshot: string;
          description_snapshot: string;
          original_conservation_state_snapshot: string | null;
          acquisition_value_snapshot: number;
          source_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id: string;
          asset_id: string;
          asset_number_snapshot: string;
          previous_asset_number_snapshot?: string | null;
          responsible_unit_code_snapshot: string;
          description_snapshot: string;
          original_conservation_state_snapshot?: string | null;
          acquisition_value_snapshot: number;
          source_order: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string;
          asset_id?: string;
          asset_number_snapshot?: string;
          previous_asset_number_snapshot?: string | null;
          responsible_unit_code_snapshot?: string;
          description_snapshot?: string;
          original_conservation_state_snapshot?: string | null;
          acquisition_value_snapshot?: number;
          source_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_session_assets_asset_id_organizational_unit_id_fkey";
            columns: ["asset_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_session_assets_inventory_session_id_organization_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "inventory_session_assets_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      inventory_sessions: {
        Row: {
          id: string;
          organizational_unit_id: string;
          title: string;
          reference_year: number;
          description: string | null;
          starts_at: string;
          deadline_at: string;
          completed_at: string | null;
          status: Database["public"]["Enums"]["inventory_status"];
          created_by: string;
          transition_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          title: string;
          reference_year: number;
          description?: string | null;
          starts_at: string;
          deadline_at: string;
          completed_at?: string | null;
          status?: Database["public"]["Enums"]["inventory_status"];
          created_by: string;
          transition_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          title?: string;
          reference_year?: number;
          description?: string | null;
          starts_at?: string;
          deadline_at?: string;
          completed_at?: string | null;
          status?: Database["public"]["Enums"]["inventory_status"];
          created_by?: string;
          transition_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_sessions_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      organizational_units: {
        Row: {
          id: string;
          name: string;
          acronym: string;
          responsible_unit_code: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          acronym: string;
          responsible_unit_code: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          acronym?: string;
          responsible_unit_code?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          organizational_unit_id: string;
          complex_id: string;
          name: string;
          description: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          complex_id: string;
          name: string;
          description?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          complex_id?: string;
          name?: string;
          description?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_complex_id_organizational_unit_id_fkey";
            columns: ["complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "complexes";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "rooms_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
        ];
      };
      unit_memberships: {
        Row: {
          id: string;
          organizational_unit_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["unit_role"];
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["unit_role"];
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          user_id?: string;
          role?: Database["public"]["Enums"]["unit_role"];
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "unit_memberships_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unit_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      unlisted_assets: {
        Row: {
          id: string;
          organizational_unit_id: string;
          inventory_session_id: string | null;
          found_location: string;
          has_identification: boolean;
          asset_number: string | null;
          description: string;
          conservation_state: Database["public"]["Enums"]["conservation"];
          complex_id: string | null;
          room_id: string | null;
          co_responsible_id: string | null;
          observations: string | null;
          status: string;
          registered_by: string;
          reconciled_asset_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organizational_unit_id: string;
          inventory_session_id?: string | null;
          found_location: string;
          has_identification: boolean;
          asset_number?: string | null;
          description: string;
          conservation_state: Database["public"]["Enums"]["conservation"];
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          observations?: string | null;
          status?: string;
          registered_by?: string;
          reconciled_asset_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organizational_unit_id?: string;
          inventory_session_id?: string | null;
          found_location?: string;
          has_identification?: boolean;
          asset_number?: string | null;
          description?: string;
          conservation_state?: Database["public"]["Enums"]["conservation"];
          complex_id?: string | null;
          room_id?: string | null;
          co_responsible_id?: string | null;
          observations?: string | null;
          status?: string;
          registered_by?: string;
          reconciled_asset_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "unlisted_assets_co_responsible_id_organizational_unit_id_fkey";
            columns: ["co_responsible_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "unlisted_assets_complex_id_organizational_unit_id_fkey";
            columns: ["complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "complexes";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "unlisted_assets_inventory_session_id_organizational_unit_i_fkey";
            columns: ["inventory_session_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "inventory_sessions";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "unlisted_assets_organizational_unit_id_fkey";
            columns: ["organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "organizational_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unlisted_assets_reconciled_asset_id_organizational_unit_id_fkey";
            columns: ["reconciled_asset_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id", "organizational_unit_id"];
          },
          {
            foreignKeyName: "unlisted_assets_registered_by_fkey";
            columns: ["registered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unlisted_assets_room_id_complex_id_organizational_unit_id_fkey";
            columns: ["room_id", "complex_id", "organizational_unit_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id", "complex_id", "organizational_unit_id"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      asset_totals: { Args: { unit_id: string | null }; Returns: Json };
      consume_operation_limit: {
        Args: { unit_id: string | null; operation: string | null };
        Returns: boolean;
      };
      create_inventory: {
        Args: {
          unit_id: string | null;
          name: string | null;
          year: number | null;
          notes: string | null;
          start_time: string | null;
          deadline: string | null;
        };
        Returns: string;
      };
      import_siad: {
        Args: {
          unit_id: string | null;
          file_name: string | null;
          digest: string | null;
          records: Json | null;
          errors?: Json | null;
          result_session?: string | null;
        };
        Returns: Database["public"]["Tables"]["import_batches"]["Row"];
      };
      inventory_totals: { Args: { session_id: string | null }; Returns: Json };
      log_access: {
        Args: { unit_id: string | null; event: string | null };
        Returns: undefined;
      };
      log_export: {
        Args: {
          unit_id: string | null;
          session_id: string | null;
          kind: string | null;
          format: string | null;
          file_name: string | null;
          filters: Json | null;
        };
        Returns: undefined;
      };
      official_export_rows: {
        Args: { unit_id: string | null; session_id: string | null };
        Returns: Json;
      };
      pending_assets: {
        Args: {
          unit_id: string | null;
          session_id: string | null;
          start_row: number | null;
        };
        Returns: Json;
      };
      preview_siad: {
        Args: { unit_id: string | null; records: Json | null };
        Returns: Json;
      };
      review_unlisted: {
        Args: {
          unit_id: string | null;
          record_id: string | null;
          target: string | null;
          match_id: string | null;
        };
        Returns: undefined;
      };
      save_inventory_check: {
        Args: {
          snapshot_id: string | null;
          expected_version: number | null;
          is_located: boolean | null;
          condition: Database["public"]["Enums"]["conservation"] | null;
          placement: Database["public"]["Enums"]["destination"] | null;
          label: Database["public"]["Enums"]["identification"] | null;
          complex: string | null;
          room: string | null;
          employee: string | null;
          notes: string | null;
        };
        Returns: number;
      };
      search_assets: {
        Args: {
          unit_id: string | null;
          f: Json | null;
          selected: string[] | null;
          start_row: number | null;
          page_size: number | null;
          include_totals: boolean | null;
        };
        Returns: Json;
      };
      set_membership_active: {
        Args: {
          unit_id: string | null;
          membership_id: string | null;
          enabled: boolean | null;
        };
        Returns: undefined;
      };
      transition_inventory: {
        Args: {
          session_id: string | null;
          target: Database["public"]["Enums"]["inventory_status"] | null;
          reason?: string | null;
        };
        Returns: undefined;
      };
      update_asset: {
        Args: {
          asset_key: string | null;
          complex: string | null;
          room: string | null;
          employee: string | null;
          condition: Database["public"]["Enums"]["conservation"] | null;
          placement: Database["public"]["Enums"]["destination"] | null;
          label: Database["public"]["Enums"]["identification"] | null;
          notes: string | null;
          enabled: boolean | null;
          expected_at: string | null;
        };
        Returns: undefined;
      };
    };
    Enums: {
      conservation: "GOOD" | "FAIR" | "POOR";
      destination: "IN_USE" | "RECOLLECTION";
      identification: "PLAQUE" | "BARCODE";
      inventory_status:
        "draft" | "active" | "paused" | "completed" | "archived";
      unit_role: "admin" | "checker" | "viewer";
    };
    CompositeTypes: Record<never, never>;
  };
};

export type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
