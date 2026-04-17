export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      clients: {
        Row: {
          id: string
          user_id: string | null
          client_name: string
          site_name: string | null
          entity: string | null
          contact_email: string | null
          contact_phone: string | null
          address: string | null
          brands: string | null
          equipment_references: string | null
          installation_date: string | null
          power_rating: string | null
          site_condition: string | null
          planned_preventive_maintenance: string | null
          completed_preventive_maintenance: string | null
          corrective_maintenance: string | null
          spare_parts: string | null
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          client_name: string
          site_name?: string | null
          entity?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          address?: string | null
          brands?: string | null
          equipment_references?: string | null
          installation_date?: string | null
          power_rating?: string | null
          site_condition?: string | null
          planned_preventive_maintenance?: string | null
          completed_preventive_maintenance?: string | null
          corrective_maintenance?: string | null
          spare_parts?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          client_name?: string
          site_name?: string | null
          entity?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          address?: string | null
          brands?: string | null
          equipment_references?: string | null
          installation_date?: string | null
          power_rating?: string | null
          site_condition?: string | null
          planned_preventive_maintenance?: string | null
          completed_preventive_maintenance?: string | null
          corrective_maintenance?: string | null
          spare_parts?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      client_equipment: {
        Row: {
          id: string
          client_id: string
          name: string
          brands: string | null
          equipment_references: string | null
          installation_date: string | null
          power_rating: string | null
          site_condition: string | null
          planned_preventive_maintenance: string | null
          completed_preventive_maintenance: string | null
          corrective_maintenance: string | null
          spare_parts: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          client_id: string
          name: string
          brands?: string | null
          equipment_references?: string | null
          installation_date?: string | null
          power_rating?: string | null
          site_condition?: string | null
          planned_preventive_maintenance?: string | null
          completed_preventive_maintenance?: string | null
          corrective_maintenance?: string | null
          spare_parts?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          client_id?: string
          name?: string
          brands?: string | null
          equipment_references?: string | null
          installation_date?: string | null
          power_rating?: string | null
          site_condition?: string | null
          planned_preventive_maintenance?: string | null
          completed_preventive_maintenance?: string | null
          corrective_maintenance?: string | null
          spare_parts?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          role: 'user' | 'admin' | 'client'
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          role: 'user' | 'admin' | 'client'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          role?: 'user' | 'admin' | 'client'
          created_at?: string
          updated_at?: string
        }
      }
      categories: {
        Row: {
          id: string
          name: string
          parent_id: string | null
          type: 'manufacturer' | 'equipment_type' | 'error_severity'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          parent_id?: string | null
          type: 'manufacturer' | 'equipment_type' | 'error_severity'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          parent_id?: string | null
          type?: 'manufacturer' | 'equipment_type' | 'error_severity'
          created_at?: string
          updated_at?: string
        }
      }
      content_items: {
        Row: {
          id: string
          title: string
          description: string | null
          content: string | null
          file_url: string | null
          thumbnail_url: string | null
          content_type: 'manufacturer_doc' | 'field_solution'
          status: 'draft' | 'pending' | 'published' | 'rejected'
          feedback: string | null
          language: string
          view_count: number
          created_at: string
          updated_at: string
          created_by: string | null
          approved_by: string | null
          embedding: unknown | null
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          content?: string | null
          file_url?: string | null
          thumbnail_url?: string | null
          content_type: 'manufacturer_doc' | 'field_solution'
          status?: 'draft' | 'pending' | 'published' | 'rejected'
          feedback?: string | null
          language?: string
          view_count?: number
          created_at?: string
          updated_at?: string
          created_by?: string | null
          approved_by?: string | null
          embedding?: unknown | null
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          content?: string | null
          file_url?: string | null
          thumbnail_url?: string | null
          content_type?: 'manufacturer_doc' | 'field_solution'
          status?: 'draft' | 'pending' | 'published' | 'rejected'
          feedback?: string | null
          language?: string
          view_count?: number
          created_at?: string
          updated_at?: string
          created_by?: string | null
          approved_by?: string | null
          embedding?: unknown | null
        }
      }
      content_categories: {
        Row: {
          content_id: string
          category_id: string
        }
        Insert: {
          content_id: string
          category_id: string
        }
        Update: {
          content_id?: string
          category_id?: string
        }
      }
      content_images: {
        Row: {
          id: string
          content_id: string
          url: string
          caption: string | null
          display_order: number
          created_at: string
        }
        Insert: {
          id?: string
          content_id: string
          url: string
          caption?: string | null
          display_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          content_id?: string
          url?: string
          caption?: string | null
          display_order?: number
          created_at?: string
        }
      }
      ai_interactions: {
        Row: {
          id: string
          user_id: string | null
          query: string
          response: string
          confidence_score: number | null
          sources: Json | null
          feedback: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          query: string
          response: string
          confidence_score?: number | null
          sources?: Json | null
          feedback?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          query?: string
          response?: string
          confidence_score?: number | null
          sources?: Json | null
          feedback?: string | null
          created_at?: string
        }
      }
      ocr_images: {
        Row: {
          id: string
          user_id: string | null
          file_url: string
          extracted_text: string | null
          ai_interaction_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          file_url: string
          extracted_text?: string | null
          ai_interaction_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          file_url?: string
          extracted_text?: string | null
          ai_interaction_id?: string | null
          created_at?: string
        }
      }
      user_activity: {
        Row: {
          id: string
          user_id: string | null
          activity_type: 'search' | 'view_content' | 'ai_query'
          content_id: string | null
          ai_interaction_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          activity_type: 'search' | 'view_content' | 'ai_query'
          content_id?: string | null
          ai_interaction_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          activity_type?: 'search' | 'view_content' | 'ai_query'
          content_id?: string | null
          ai_interaction_id?: string | null
          created_at?: string
        }
      }
      error_codes: {
        Row: {
          id: string
          content_id: string
          code: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          content_id: string
          code: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          content_id?: string
          code?: string
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
