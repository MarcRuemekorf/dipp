
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "alerts": {
                  Row: {
                    "base_price": number,"created_at": string,"email": boolean,"enabled": boolean,"id": string,"item_id": string,"last_triggered_price": number | null,"threshold": number,"type": Database["public"]['Enums']["alert_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_price": number,"created_at"?: string,"email"?: boolean,"enabled"?: boolean,"id"?: string,"item_id": string,"last_triggered_price"?: number | null,"threshold": number,"type": Database["public"]['Enums']["alert_type"],"updated_at"?: string
                  }
                  Update: {
                    "base_price"?: number,"created_at"?: string,"email"?: boolean,"enabled"?: boolean,"id"?: string,"item_id"?: string,"last_triggered_price"?: number | null,"threshold"?: number,"type"?: Database["public"]['Enums']["alert_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_item_id_fkey"
      columns: ["item_id"]
isOneToOne: true
      referencedRelation: "items"
      referencedColumns: ["id"]
    }
                  ]
                },"item_offers": {
                  Row: {
                    "created_at": string,"item_id": string,"kind": string,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"item_id": string,"kind": string,"product_id": string
                  }
                  Update: {
                    "created_at"?: string,"item_id"?: string,"kind"?: string,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_offers_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "item_offers_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"items": {
                  Row: {
                    "added_at": string,"added_price": number,"id": string,"note": string | null,"position": number,"product_id": string,"wishlist_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_price": number,"id"?: string,"note"?: string | null,"position": number,"product_id": string,"wishlist_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_price"?: number,"id"?: string,"note"?: string | null,"position"?: number,"product_id"?: string,"wishlist_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_wishlist_id_fkey"
      columns: ["wishlist_id"]
isOneToOne: false
      referencedRelation: "wishlists"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"emailed_at": string | null,"id": string,"item_id": string,"kind": Database["public"]['Enums']["notification_kind"],"pct": number,"price": number,"product_id": string | null,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"emailed_at"?: string | null,"id"?: string,"item_id": string,"kind": Database["public"]['Enums']["notification_kind"],"pct": number,"price": number,"product_id"?: string | null,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"emailed_at"?: string | null,"id"?: string,"item_id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"pct"?: number,"price"?: number,"product_id"?: string | null,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"price_points": {
                  Row: {
                    "checked_at": string,"id": number,"price": number,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"id"?: never,"price": number,"product_id": string
                  }
                  Update: {
                    "checked_at"?: string,"id"?: never,"price"?: number,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "price_points_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "brand": string | null,"consecutive_failures": number,"created_at": string,"currency": string,"current_price": number | null,"gtin": string | null,"id": string,"image_url": string | null,"in_stock": boolean | null,"last_checked_at": string | null,"mpn": string | null,"name": string,"previous_price": number | null,"price_changed_at": string | null,"shop": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"consecutive_failures"?: number,"created_at"?: string,"currency"?: string,"current_price"?: number | null,"gtin"?: string | null,"id"?: string,"image_url"?: string | null,"in_stock"?: boolean | null,"last_checked_at"?: string | null,"mpn"?: string | null,"name": string,"previous_price"?: number | null,"price_changed_at"?: string | null,"shop": string,"url": string
                  }
                  Update: {
                    "brand"?: string | null,"consecutive_failures"?: number,"created_at"?: string,"currency"?: string,"current_price"?: number | null,"gtin"?: string | null,"id"?: string,"image_url"?: string | null,"in_stock"?: boolean | null,"last_checked_at"?: string | null,"mpn"?: string | null,"name"?: string,"previous_price"?: number | null,"price_changed_at"?: string | null,"shop"?: string,"url"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"daily_digest": boolean,"display_name": string | null,"email_alerts": boolean,"last_digest_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"daily_digest"?: boolean,"display_name"?: string | null,"email_alerts"?: boolean,"last_digest_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"daily_digest"?: boolean,"display_name"?: string | null,"email_alerts"?: boolean,"last_digest_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wishlists": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"share_token": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"share_token"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"share_token"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "item_best": {
                  Row: {
                    "counted": boolean | null,"counted_count": number | null,"item_id": string | null,"last_checked_at": string | null,"price": number | null,"product_id": string | null,"shop": string,"shop_count": number | null,"url": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"item_shops": {
                  Row: {
                    "counted": boolean | null,"item_id": string | null,"linked_at": string | null,"product_id": string | null,"source": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "owns_item":
{ Args: { "p_item_id": string }; Returns: boolean
                           },
"owns_wishlist":
{ Args: { "p_wishlist_id": string }; Returns: boolean
                           },
"products_to_check":
{ Args: { "p_max_failures": number,"p_stale_before": string }; Returns: {
              "id": string,"url": string
            }[]
                           },
"reorder_items":
{ Args: { "p_item_ids": (string)[],"p_wishlist_id": string }; Returns: undefined
                           },
"shared_list":
{ Args: { "p_token": string }; Returns: Json
                           },
"tracks_product":
{ Args: { "p_product_id": string }; Returns: boolean
                           }
          }
          Enums: {
            "alert_type": "target"|"percent","notification_kind": "drop"|"target"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "alert_type": ["target", "percent"],"notification_kind": ["drop", "target"]
          }
        }
} as const
