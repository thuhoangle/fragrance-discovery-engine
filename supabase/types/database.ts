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
      accords: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      families: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      fragrance_accords: {
        Row: {
          accord_id: string
          fragrance_id: string
          method: Database["public"]["Enums"]["accord_method"]
          source_id: string
          strength: number | null
        }
        ComputedFields: never
        Insert: {
          accord_id: string
          fragrance_id: string
          method?: Database["public"]["Enums"]["accord_method"]
          source_id: string
          strength?: number | null
        }
        Update: {
          accord_id?: string
          fragrance_id?: string
          method?: Database["public"]["Enums"]["accord_method"]
          source_id?: string
          strength?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fragrance_accords_accord_id_fkey"
            columns: ["accord_id"]
            isOneToOne: false
            referencedRelation: "accords"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrance_accords_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrance_accords_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      fragrance_features: {
        Row: {
          algo_version: string | null
          clean_sensual: number | null
          completeness: number | null
          fragrance_id: string
          fresh_warm: number | null
          light_heavy: number | null
          vector: Json | null
        }
        ComputedFields: never
        Insert: {
          algo_version?: string | null
          clean_sensual?: number | null
          completeness?: number | null
          fragrance_id: string
          fresh_warm?: number | null
          light_heavy?: number | null
          vector?: Json | null
        }
        Update: {
          algo_version?: string | null
          clean_sensual?: number | null
          completeness?: number | null
          fragrance_id?: string
          fresh_warm?: number | null
          light_heavy?: number | null
          vector?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fragrance_features_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: true
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
        ]
      }
      fragrance_notes: {
        Row: {
          confidence: number | null
          fragrance_id: string
          note_id: string
          position: Database["public"]["Enums"]["note_position"]
          source_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          fragrance_id: string
          note_id: string
          position?: Database["public"]["Enums"]["note_position"]
          source_id: string
        }
        Update: {
          confidence?: number | null
          fragrance_id?: string
          note_id?: string
          position?: Database["public"]["Enums"]["note_position"]
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fragrance_notes_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrance_notes_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrance_notes_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      fragrance_perfumers: {
        Row: {
          fragrance_id: string
          perfumer_id: string
        }
        ComputedFields: never
        Insert: {
          fragrance_id: string
          perfumer_id: string
        }
        Update: {
          fragrance_id?: string
          perfumer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fragrance_perfumers_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrance_perfumers_perfumer_id_fkey"
            columns: ["perfumer_id"]
            isOneToOne: false
            referencedRelation: "perfumers"
            referencedColumns: ["id"]
          },
        ]
      }
      fragrance_submissions: {
        Row: {
          base_notes: string[]
          brand: string | null
          created_at: string
          id: string
          name: string
          status: Database["public"]["Enums"]["submission_status"]
          submitted_accords: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_notes?: string[]
          brand?: string | null
          created_at?: string
          id?: string
          name: string
          status?: Database["public"]["Enums"]["submission_status"]
          submitted_accords?: string[]
          user_id?: string
        }
        Update: {
          base_notes?: string[]
          brand?: string | null
          created_at?: string
          id?: string
          name?: string
          status?: Database["public"]["Enums"]["submission_status"]
          submitted_accords?: string[]
          user_id?: string
        }
        Relationships: []
      }
      fragrances: {
        Row: {
          brand_id: string | null
          concentration: Database["public"]["Enums"]["concentration"] | null
          description: string | null
          extra: NonNullable<Json>
          first_source_id: string | null
          id: string
          marketed_gender: string | null
          name: string
          primary_family_id: string | null
          release_year: number | null
          slug: string
          status: Database["public"]["Enums"]["fragrance_status"]
        }
        ComputedFields: never
        Insert: {
          brand_id?: string | null
          concentration?: Database["public"]["Enums"]["concentration"] | null
          description?: string | null
          extra?: NonNullable<Json>
          first_source_id?: string | null
          id?: string
          marketed_gender?: string | null
          name: string
          primary_family_id?: string | null
          release_year?: number | null
          slug: string
          status?: Database["public"]["Enums"]["fragrance_status"]
        }
        Update: {
          brand_id?: string | null
          concentration?: Database["public"]["Enums"]["concentration"] | null
          description?: string | null
          extra?: NonNullable<Json>
          first_source_id?: string | null
          id?: string
          marketed_gender?: string | null
          name?: string
          primary_family_id?: string | null
          release_year?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["fragrance_status"]
        }
        Relationships: [
          {
            foreignKeyName: "fragrances_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrances_first_source_id_fkey"
            columns: ["first_source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fragrances_primary_family_id_fkey"
            columns: ["primary_family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      invite_allowlist: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string | null
          role_: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          role_?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          role_?: string
        }
        Relationships: []
      }
      note_accord_map: {
        Row: {
          accord_id: string
          note_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          accord_id: string
          note_id: string
          weight: number
        }
        Update: {
          accord_id?: string
          note_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "note_accord_map_accord_id_fkey"
            columns: ["accord_id"]
            isOneToOne: false
            referencedRelation: "accords"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_accord_map_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      note_aliases: {
        Row: {
          alias: string
          id: string
          note_id: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          id?: string
          note_id: string
        }
        Update: {
          alias?: string
          id?: string
          note_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_aliases_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          category: string | null
          id: string
          name: string
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          id?: string
          name: string
          parent_id?: string | null
        }
        Update: {
          category?: string | null
          id?: string
          name?: string
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      perfumers: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          fragrance_id: string
          perceived_tags: string[]
          score: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          fragrance_id: string
          perceived_tags?: string[]
          score: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          fragrance_id?: string
          perceived_tags?: string[]
          score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratings_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          id: string
          kind: Database["public"]["Enums"]["source_kind"]
          license: string | null
          name: string
          retrieved_at: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: Database["public"]["Enums"]["source_kind"]
          license?: string | null
          name: string
          retrieved_at?: string | null
          url?: string | null
        }
        Update: {
          id?: string
          kind?: Database["public"]["Enums"]["source_kind"]
          license?: string | null
          name?: string
          retrieved_at?: string | null
          url?: string | null
        }
        Relationships: []
      }
      wardrobe_items: {
        Row: {
          acquired_on: string | null
          created_at: string
          fragrance_id: string
          id: string
          status: Database["public"]["Enums"]["wardrobe_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_on?: string | null
          created_at?: string
          fragrance_id: string
          id?: string
          status: Database["public"]["Enums"]["wardrobe_status"]
          user_id?: string
        }
        Update: {
          acquired_on?: string | null
          created_at?: string
          fragrance_id?: string
          id?: string
          status?: Database["public"]["Enums"]["wardrobe_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wardrobe_items_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
        ]
      }
      wear_logs: {
        Row: {
          created_at: string
          fragrance_id: string
          id: string
          longevity_hours: number | null
          notes: string | null
          occasion: string | null
          projection: number | null
          rating: number | null
          season: string | null
          sprays: number | null
          temp_c: number | null
          user_id: string
          worn_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fragrance_id: string
          id?: string
          longevity_hours?: number | null
          notes?: string | null
          occasion?: string | null
          projection?: number | null
          rating?: number | null
          season?: string | null
          sprays?: number | null
          temp_c?: number | null
          user_id?: string
          worn_at?: string
        }
        Update: {
          created_at?: string
          fragrance_id?: string
          id?: string
          longevity_hours?: number | null
          notes?: string | null
          occasion?: string | null
          projection?: number | null
          rating?: number | null
          season?: string | null
          sprays?: number | null
          temp_c?: number | null
          user_id?: string
          worn_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wear_logs_fragrance_id_fkey"
            columns: ["fragrance_id"]
            isOneToOne: false
            referencedRelation: "fragrances"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      before_user_created_hook: { Args: { new_user: Json }; Returns: Json }
    }
    Enums: {
      accord_method: "sourced" | "derived_from_notes" | "manual"
      concentration: "EDT" | "EDP" | "parfum" | "extrait" | "cologne"
      fragrance_status: "active" | "pending" | "merged"
      note_position: "top" | "middle" | "base" | "unspecified"
      source_kind: "manual" | "api" | "dataset" | "user_submission"
      submission_status: "pending" | "approved" | "merged" | "rejected"
      wardrobe_status:
        | "owned"
        | "sample"
        | "decant"
        | "tried"
        | "wishlist"
        | "sold"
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
      accord_method: ["sourced", "derived_from_notes", "manual"],
      concentration: ["EDT", "EDP", "parfum", "extrait", "cologne"],
      fragrance_status: ["active", "pending", "merged"],
      note_position: ["top", "middle", "base", "unspecified"],
      source_kind: ["manual", "api", "dataset", "user_submission"],
      submission_status: ["pending", "approved", "merged", "rejected"],
      wardrobe_status: [
        "owned",
        "sample",
        "decant",
        "tried",
        "wishlist",
        "sold",
      ],
    },
  },
} as const
