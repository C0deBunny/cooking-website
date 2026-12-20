export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      recipe_images: {
        Row: {
          id: number;
          is_primary: boolean;
          recipe_id: number;
          sort_order: number;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          is_primary?: boolean;
          recipe_id: number;
          sort_order?: number;
          storage_path: string;
        };
        Update: {
          id?: number;
          is_primary?: boolean;
          recipe_id?: number;
          sort_order?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_images_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_ingredients: {
        Row: {
          amount: number | null;
          id: number;
          name: string;
          recipe_id: number;
          sort_order: number;
          unit: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          id?: number;
          name: string;
          recipe_id: number;
          sort_order: number;
          unit?: string | null;
        };
        Update: {
          amount?: number | null;
          id?: number;
          name?: string;
          recipe_id?: number;
          sort_order?: number;
          unit?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_slug_history: {
        Row: {
          created_at: string;
          recipe_id: number;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          recipe_id: number;
          slug: string;
        };
        Update: {
          created_at?: string;
          recipe_id?: number;
          slug?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_slug_history_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_steps: {
        Row: {
          id: number;
          image_path: string | null;
          instruction: string;
          note: string | null;
          recipe_id: number;
          step_number: number;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          image_path?: string | null;
          instruction: string;
          note?: string | null;
          recipe_id: number;
          step_number: number;
        };
        Update: {
          id?: number;
          image_path?: string | null;
          instruction?: string;
          note?: string | null;
          recipe_id?: number;
          step_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_steps_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_tags: {
        Row: {
          recipe_id: number;
          tag_id: number;
        };
        ComputedFields: never;
        Insert: {
          recipe_id: number;
          tag_id: number;
        };
        Update: {
          recipe_id?: number;
          tag_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_tags_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recipe_tags_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
        ];
      };
      recipe_views: {
        Row: {
          day: string;
          recipe_id: number;
          views: number;
        };
        ComputedFields: never;
        Insert: {
          day?: string;
          recipe_id: number;
          views?: number;
        };
        Update: {
          day?: string;
          recipe_id?: number;
          views?: number;
        };
        Relationships: [
          {
            foreignKeyName: "recipe_views_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      recipes: {
        Row: {
          cook_minutes: number | null;
          created_at: string;
          description: string | null;
          difficulty: Database["public"]["Enums"]["recipe_difficulty"] | null;
          id: number;
          notes: string | null;
          prep_minutes: number | null;
          published: boolean;
          servings: number | null;
          slug: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cook_minutes?: number | null;
          created_at?: string;
          description?: string | null;
          difficulty?: Database["public"]["Enums"]["recipe_difficulty"] | null;
          id?: number;
          notes?: string | null;
          prep_minutes?: number | null;
          published?: boolean;
          servings?: number | null;
          slug: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          cook_minutes?: number | null;
          created_at?: string;
          description?: string | null;
          difficulty?: Database["public"]["Enums"]["recipe_difficulty"] | null;
          id?: number;
          notes?: string | null;
          prep_minutes?: number | null;
          published?: boolean;
          servings?: number | null;
          slug?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          created_at: string;
          id: number;
          label: string;
          locked: boolean;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          label: string;
          locked?: boolean;
          slug: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          label?: string;
          locked?: boolean;
          slug?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      recipe_view_totals: {
        Args: { p_days?: number };
        Returns: {
          recipe_id: number;
          views: number;
        }[];
      };
      record_recipe_view: { Args: { p_recipe_id: number }; Returns: undefined };
      save_recipe: { Args: { payload: Json }; Returns: number };
      unreferenced_image_paths: { Args: { paths: string[] }; Returns: string[] };
    };
    Enums: {
      recipe_difficulty: "easy" | "medium" | "hard";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      recipe_difficulty: ["easy", "medium", "hard"],
    },
  },
} as const;
