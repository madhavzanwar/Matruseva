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
      care_events: {
        Row: {
          clinic_id: string
          completed_at: string | null
          created_at: string
          dates_edited_at: string | null
          dates_edited_by: string | null
          document_id: string | null
          due_from: string
          due_to: string
          id: string
          kind: string
          name: string
          patient_id: string
          skipped_reason: string | null
          template_item_id: string | null
        }
        Insert: {
          clinic_id: string
          completed_at?: string | null
          created_at?: string
          dates_edited_at?: string | null
          dates_edited_by?: string | null
          document_id?: string | null
          due_from: string
          due_to: string
          id?: string
          kind: string
          name: string
          patient_id: string
          skipped_reason?: string | null
          template_item_id?: string | null
        }
        Update: {
          clinic_id?: string
          completed_at?: string | null
          created_at?: string
          dates_edited_at?: string | null
          dates_edited_by?: string | null
          document_id?: string | null
          due_from?: string
          due_to?: string
          id?: string
          kind?: string
          name?: string
          patient_id?: string
          skipped_reason?: string | null
          template_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_events_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "care_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "schedule_template_items"
            referencedColumns: ["id"]
          },
        ]
      }
      clinics: {
        Row: {
          city: string | null
          created_at: string
          id: string
          message_templates: Json
          name: string
          phone: string | null
          risk_at_risk_days: number
          risk_lost_days: number
        }
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          message_templates?: Json
          name: string
          phone?: string | null
          risk_at_risk_days?: number
          risk_lost_days?: number
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          message_templates?: Json
          name?: string
          phone?: string | null
          risk_at_risk_days?: number
          risk_lost_days?: number
        }
        Relationships: []
      }
      contact_log: {
        Row: {
          channel: string
          client_request_id: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          follow_up_date: string | null
          id: string
          notes: string | null
          outcome: string
          patient_id: string
          reason: string | null
        }
        Insert: {
          channel: string
          client_request_id?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          follow_up_date?: string | null
          id?: string
          notes?: string | null
          outcome: string
          patient_id: string
          reason?: string | null
        }
        Update: {
          channel?: string
          client_request_id?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          follow_up_date?: string | null
          id?: string
          notes?: string | null
          outcome?: string
          patient_id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_log_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_log_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "contact_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_plans: {
        Row: { id: string; clinic_id: string; patient_id: string; hb: number | null; trimester: number | null; plan: string; source: string; reviewed_by: string; created_at: string }
        Insert: { id?: string; clinic_id: string; patient_id: string; hb: number | null; trimester: number | null; plan: string; source: string; reviewed_by: string; created_at?: string }
        Update: { plan?: string }
        Relationships: []
      }
      prescriptions: {
        Row: { id: string; clinic_id: string; patient_id: string; prescribed_by: string; prescribed_on: string; items: Json; consultation: Json; instructions: string[]; tests: string[]; notes: string | null; language: string; created_at: string; client_request_id: string | null }
        Insert: { id?: string; clinic_id: string; patient_id: string; prescribed_by: string; prescribed_on?: string; items: Json; consultation?: Json; instructions?: string[]; tests?: string[]; notes?: string | null; language?: string; created_at?: string; client_request_id?: string | null }
        Update: Record<string, never>
        Relationships: []
      }
      clinic_medicines: {
        Row: { id: string; clinic_id: string; name: string; name_key: string; form: string | null; dose_timing: string | null; food_timing: string | null; days: number | null; last_used_at: string; created_at: string }
        Insert: { id?: string; clinic_id: string; name: string; form?: string | null; dose_timing?: string | null; food_timing?: string | null; days?: number | null; last_used_at?: string; created_at?: string }
        Update: { clinic_id?: string; name?: string; form?: string | null; dose_timing?: string | null; food_timing?: string | null; days?: number | null; last_used_at?: string }
        Relationships: []
      }
      document_cleanup: {
        Row: { clinic_id: string; storage_path: string; created_at: string }
        Insert: { clinic_id: string; storage_path: string; created_at?: string }
        Update: { clinic_id?: string; storage_path?: string; created_at?: string }
        Relationships: []
      }
      documents: {
        Row: {
          care_event_id: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          doc_date: string | null
          doc_type: string
          id: string
          ocr_pages: Json | null
          ocr_reviewed_at: string | null
          ocr_reviewed_by: string | null
          ocr_status: string
          ocr_text: string | null
          patient_id: string | null
          search: unknown
          source: string
          storage_path: string
        }
        Insert: {
          care_event_id?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          doc_date?: string | null
          doc_type: string
          id?: string
          ocr_pages?: Json | null
          ocr_reviewed_at?: string | null
          ocr_reviewed_by?: string | null
          ocr_status?: string
          ocr_text?: string | null
          patient_id?: string | null
          search?: unknown
          source: string
          storage_path: string
        }
        Update: {
          care_event_id?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          doc_date?: string | null
          doc_type?: string
          id?: string
          ocr_pages?: Json | null
          ocr_reviewed_at?: string | null
          ocr_reviewed_by?: string | null
          ocr_status?: string
          ocr_text?: string | null
          patient_id?: string | null
          search?: unknown
          source?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_care_event_id_fkey"
            columns: ["care_event_id"]
            isOneToOne: false
            referencedRelation: "care_event_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_care_event_id_fkey"
            columns: ["care_event_id"]
            isOneToOne: false
            referencedRelation: "care_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      newborn_vaccinations: {
        Row: {
          batch_no: string | null
          clinic_id: string
          created_at: string
          given_elsewhere: boolean
          given_on: string | null
          id: string
          newborn_id: string
          patient_id: string
          recorded_by: string | null
          updated_at: string
          vaccine: string
        }
        Insert: {
          batch_no?: string | null
          clinic_id: string
          created_at?: string
          given_elsewhere?: boolean
          given_on?: string | null
          id?: string
          newborn_id: string
          patient_id: string
          recorded_by?: string | null
          updated_at?: string
          vaccine: string
        }
        Update: {
          batch_no?: string | null
          clinic_id?: string
          created_at?: string
          given_elsewhere?: boolean
          given_on?: string | null
          id?: string
          newborn_id?: string
          patient_id?: string
          recorded_by?: string | null
          updated_at?: string
          vaccine?: string
        }
        Relationships: [
          {
            foreignKeyName: "newborn_vaccinations_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newborn_vaccinations_newborn_id_fkey"
            columns: ["newborn_id", "patient_id", "clinic_id"]
            isOneToOne: false
            referencedRelation: "newborns"
            referencedColumns: ["id", "patient_id", "clinic_id"]
          },
          {
            foreignKeyName: "newborn_vaccinations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "newborn_vaccinations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newborn_vaccinations_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newborns: {
        Row: {
          birth_date: string
          birth_order: number
          birth_weight_kg: number
          clinic_id: string
          created_at: string
          gestational_age_weeks: number | null
          id: string
          name: string | null
          nicu_admission: boolean
          patient_id: string
          sex: string | null
          updated_at: string
        }
        Insert: {
          birth_date: string
          birth_order?: number
          birth_weight_kg: number
          clinic_id: string
          created_at?: string
          gestational_age_weeks?: number | null
          id?: string
          name?: string | null
          nicu_admission?: boolean
          patient_id: string
          sex?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string
          birth_order?: number
          birth_weight_kg?: number
          clinic_id?: string
          created_at?: string
          gestational_age_weeks?: number | null
          id?: string
          name?: string | null
          nicu_admission?: boolean
          patient_id?: string
          sex?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "newborns_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newborns_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "newborns_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          asha_name: string | null
          asha_phone: string | null
          address: string | null
          age: number | null
          alt_phone: string | null
          birth_weight_kg: number | null
          blood_group: string | null
          clinic_id: string
          clinic_patient_no: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          created_by: string | null
          delivery_date: string | null
          delivery_mode: string | null
          edd: string | null
          edd_source: string
          gravida: number | null
          id: string
          lmp: string | null
          name: string
          obstetric_questionnaire: Json | null
          para: number | null
          person_id: string
          phone: string | null
          phone_digits: string | null
          pregnancy_status: string
          rh_negative: boolean
          risk_flags: string[]
          status: string
          updated_at: string
        }
        Insert: {
          asha_name?: string | null
          asha_phone?: string | null
          address?: string | null
          age?: number | null
          alt_phone?: string | null
          birth_weight_kg?: number | null
          blood_group?: string | null
          clinic_id: string
          clinic_patient_no?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          delivery_mode?: string | null
          edd?: string | null
          edd_source?: string
          gravida?: number | null
          id?: string
          lmp?: string | null
          name: string
          obstetric_questionnaire?: Json | null
          para?: number | null
          person_id?: string
          phone?: string | null
          pregnancy_status?: string
          rh_negative?: boolean
          risk_flags?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          asha_name?: string | null
          asha_phone?: string | null
          address?: string | null
          age?: number | null
          alt_phone?: string | null
          birth_weight_kg?: number | null
          blood_group?: string | null
          clinic_id?: string
          clinic_patient_no?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          delivery_mode?: string | null
          edd?: string | null
          edd_source?: string
          gravida?: number | null
          id?: string
          lmp?: string | null
          name?: string
          obstetric_questionnaire?: Json | null
          para?: number | null
          person_id?: string
          phone?: string | null
          pregnancy_status?: string
          rh_negative?: boolean
          risk_flags?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      postnatal_visits: {
        Row: {
          baby_findings: Json
          clinic_id: string
          code: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          due_from: string
          due_to: string
          id: string
          mother_findings: Json
          notes: string | null
          patient_id: string
          updated_at: string
        }
        Insert: {
          baby_findings?: Json
          clinic_id: string
          code: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          due_from: string
          due_to: string
          id?: string
          mother_findings?: Json
          notes?: string | null
          patient_id: string
          updated_at?: string
        }
        Update: {
          baby_findings?: Json
          clinic_id?: string
          code?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          due_from?: string
          due_to?: string
          id?: string
          mother_findings?: Json
          notes?: string | null
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "postnatal_visits_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "postnatal_visits_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "postnatal_visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "postnatal_visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          clinic_id: string
          created_at: string
          degree: string | null
          full_name: string
          id: string
          role: string
          years_of_experience: number | null
        }
        Insert: {
          clinic_id: string
          created_at?: string
          degree?: string | null
          full_name: string
          id: string
          role: string
          years_of_experience?: number | null
        }
        Update: {
          clinic_id?: string
          created_at?: string
          degree?: string | null
          full_name?: string
          id?: string
          role?: string
          years_of_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_template_items: {
        Row: {
          code: string
          condition: string | null
          id: string
          is_critical: boolean
          kind: string
          name: string
          sort_order: number
          template_id: string
          window_end_week: number
          window_start_week: number
        }
        Insert: {
          code: string
          condition?: string | null
          id?: string
          is_critical?: boolean
          kind: string
          name: string
          sort_order?: number
          template_id: string
          window_end_week: number
          window_start_week: number
        }
        Update: {
          code?: string
          condition?: string | null
          id?: string
          is_critical?: boolean
          kind?: string
          name?: string
          sort_order?: number
          template_id?: string
          window_end_week?: number
          window_start_week?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "schedule_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_templates: {
        Row: {
          clinic_id: string
          created_at: string
          id: string
          is_default: boolean
          name: string
        }
        Insert: {
          clinic_id: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Update: {
          clinic_id?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_templates_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          bp_dia: number | null
          bp_sys: number | null
          client_request_id: string | null
          clinic_id: string
          created_at: string
          created_by: string | null
          fhr: number | null
          fundal_height: number | null
          ga_weeks: number | null
          hb: number | null
          id: string
          next_visit_date: string | null
          notes: string | null
          patient_id: string
          visit_date: string
          weight: number | null
        }
        Insert: {
          bp_dia?: number | null
          bp_sys?: number | null
          client_request_id?: string | null
          clinic_id: string
          created_at?: string
          created_by?: string | null
          fhr?: number | null
          fundal_height?: number | null
          ga_weeks?: number | null
          hb?: number | null
          id?: string
          next_visit_date?: string | null
          notes?: string | null
          patient_id: string
          visit_date?: string
          weight?: number | null
        }
        Update: {
          bp_dia?: number | null
          bp_sys?: number | null
          client_request_id?: string | null
          clinic_id?: string
          created_at?: string
          created_by?: string | null
          fhr?: number | null
          fundal_height?: number | null
          ga_weeks?: number | null
          hb?: number | null
          id?: string
          next_visit_date?: string | null
          notes?: string | null
          patient_id?: string
          visit_date?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "visits_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      care_event_status: {
        Row: {
          clinic_id: string | null
          completed_at: string | null
          created_at: string | null
          dates_edited_at: string | null
          document_id: string | null
          due_from: string | null
          due_to: string | null
          id: string | null
          kind: string | null
          name: string | null
          patient_id: string | null
          skipped_reason: string | null
          status: string | null
          template_item_id: string | null
        }
        Insert: {
          clinic_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          document_id?: string | null
          due_from?: string | null
          due_to?: string | null
          id?: string | null
          kind?: string | null
          name?: string | null
          patient_id?: string | null
          skipped_reason?: string | null
          status?: never
          template_item_id?: string | null
        }
        Update: {
          clinic_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          document_id?: string | null
          due_from?: string | null
          due_to?: string | null
          id?: string | null
          kind?: string | null
          name?: string | null
          patient_id?: string | null
          skipped_reason?: string | null
          status?: never
          template_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_events_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "care_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_events_template_item_id_fkey"
            columns: ["template_item_id"]
            isOneToOne: false
            referencedRelation: "schedule_template_items"
            referencedColumns: ["id"]
          },
        ]
      }
      latest_visits: {
        Row: {
          bp_dia: number | null
          bp_sys: number | null
          clinic_id: string | null
          created_at: string | null
          created_by: string | null
          fhr: number | null
          fundal_height: number | null
          ga_weeks: number | null
          hb: number | null
          id: string | null
          next_visit_date: string | null
          notes: string | null
          patient_id: string | null
          visit_date: string | null
          weight: number | null
        }
        Relationships: [
          {
            foreignKeyName: "visits_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patient_followup_risk"
            referencedColumns: ["patient_id"]
          },
          {
            foreignKeyName: "visits_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_contact_summary: {
        Row: {
          attempts_30d: number | null
          clinic_id: string | null
          last_channel: string | null
          last_contact_at: string | null
          last_outcome: string | null
          patient_id: string | null
        }
        Relationships: []
      }
      patient_followup_risk: {
        Row: {
          clinic_id: string | null
          next_visit_date: string | null
          no_answer_streak: number | null
          patient_id: string | null
          patient_status: string | null
          risk: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_clinic_id_fkey"
            columns: ["clinic_id"]
            isOneToOne: false
            referencedRelation: "clinics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      assign_document_atomic: {
        Args: { p_document_id: string; p_patient_id: string; p_doc_type: string; p_doc_date: string | null; p_care_event_id: string | null }
        Returns: undefined
      }
      reschedule_care_event: { Args: { p_care_event_id: string; p_due_from: string | null; p_due_to: string | null }; Returns: undefined }
      update_patient_and_schedule: { Args: { p_patient_id: string; p_expected_updated_at: string; p_changes: Json }; Returns: undefined }
      delete_document_queued: { Args: { p_document_id: string }; Returns: string }
      create_clinic_and_profile: {
        Args: { clinic_name: string; doctor_full_name: string }
        Returns: string
      }
      create_patient_with_schedule: {
        Args: { p_patient: Json; p_care_events: Json }
        Returns: string
      }
      record_delivery: {
        Args: {
          p_patient_id: string
          p_delivery: Json
          p_newborns: Json
          p_visits: Json
          p_vaccines: Json
        }
        Returns: undefined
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
