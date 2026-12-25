export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'mother' | 'provider' | 'admin';
export type DatingMethod = 'lmp' | 'edd' | 'ultrasound';
export type AppointmentStatus =
  | 'scheduled'
  | 'completed'
  | 'cancelled'
  | 'missed'
  | 'requested'
  | 'awaiting_payment'
  | 'rejected';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';
export type VisitMode = 'in_person' | 'video';
export type RefundStatus = 'requested' | 'approved' | 'rejected' | 'processing' | 'refunded' | 'failed';
export type RefundPolicy = 'auto' | 'review';
export type WithdrawalStatus = 'pending' | 'processing' | 'successful' | 'failed';
export type ConnectionStatus = 'pending' | 'active' | 'revoked' | 'declined';
export type SosStatus = 'pending' | 'sent' | 'failed' | 'acknowledged';
export type PregnancyStatus = 'active' | 'delivered' | 'archived';
export type CaregiverInviteStatus = 'pending' | 'active' | 'revoked' | 'expired';
export type MessageChannel = 'sms' | 'whatsapp';
export type MessageDeliveryStatus = 'pending' | 'sent' | 'failed';
export type BabyCareItemStatus = 'upcoming' | 'done' | 'skipped';
export type BabySex = 'boy' | 'girl' | 'unspecified';
export type BabyFeedKind = 'breast' | 'expressed' | 'formula' | 'solids';
export type BabyFeedSide = 'left' | 'right' | 'both';
export type CycleRegularity = 'regular' | 'irregular' | 'unsure';
export type PregnancyIntention = 'trying' | 'avoiding' | 'unsure' | 'prefer_not_to_say';
export type CycleRegion = 'NG' | 'UK' | 'other';
export type FlowIntensity = 'none' | 'spotting' | 'light' | 'moderate' | 'heavy';
export type SymptomCategory = 'physical' | 'emotional' | 'sleep' | 'digestive' | 'other';
export type DischargeType = 'none' | 'sticky' | 'creamy' | 'watery' | 'egg_white' | 'spotting' | 'unusual';
export type PregnancyTestResult = 'positive' | 'negative' | 'faint_line' | 'not_taken';
export type OvulationTestResult = 'positive' | 'negative' | 'not_taken';
export type SexDrive = 'low' | 'medium' | 'high';
export type PredictionConfidence = 'low' | 'medium' | 'high';
export type CyclePhaseName = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export type CycleNotificationMode = 'daily_summary' | 'daily_tips' | 'phase_based' | 'important_only';
export type ScheduledNotificationStatus =
  | 'pending'
  | 'sending'
  | 'sent'
  | 'cancelled'
  | 'failed'
  | 'skipped';

export type MaternityCapability =
  | 'delivery'
  | 'c_section'
  | 'blood_bank'
  | 'antenatal'
  | 'postnatal'
  | 'nicu';

type TableDef<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown> = Partial<Insert>,
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<
        {
          id: string;
          role: UserRole;
          full_name: string | null;
          phone: string | null;
          date_of_birth: string | null;
          avatar_url: string | null;
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          role?: UserRole;
          full_name?: string | null;
          phone?: string | null;
          date_of_birth?: string | null;
          avatar_url?: string | null;
          onboarding_completed?: boolean;
        }
      >;
      pregnancies: TableDef<
        {
          id: string;
          user_id: string;
          dating_method: DatingMethod;
          last_menstrual_period: string | null;
          estimated_due_date: string;
          is_active: boolean;
          status: PregnancyStatus;
          birth_date: string | null;
          birth_weight_kg: number | null;
          birth_length_cm: number | null;
          baby_sex: BabySex | null;
          birth_hospital_id: string | null;
          birth_notes: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          dating_method: DatingMethod;
          last_menstrual_period?: string | null;
          estimated_due_date: string;
          is_active?: boolean;
          status?: PregnancyStatus;
          birth_date?: string | null;
          birth_weight_kg?: number | null;
          birth_length_cm?: number | null;
          baby_sex?: BabySex | null;
          birth_hospital_id?: string | null;
          birth_notes?: string | null;
          notes?: string | null;
        }
      >;
      pregnancy_week_content: TableDef<
        {
          week_number: number;
          baby_development: string;
          mother_changes: string;
          what_to_expect: string;
          guidance: string;
          nutrition: string;
          antenatal_care: string;
          warning_signs: string;
          preparation: string;
          clinically_reviewed: boolean;
          references_json: Json;
          updated_at: string;
        },
        {
          week_number: number;
          baby_development: string;
          mother_changes: string;
          what_to_expect: string;
          guidance: string;
          nutrition: string;
          antenatal_care: string;
          warning_signs: string;
          preparation: string;
          clinically_reviewed?: boolean;
          references_json?: Json;
        }
      >;
      appointments: TableDef<
        {
          id: string;
          pregnancy_id: string | null;
          user_id: string;
          title: string;
          scheduled_at: string;
          location: string | null;
          hospital_id: string | null;
          provider_id: string | null;
          notes: string | null;
          status: AppointmentStatus;
          reminder_hours_before: number[];
          duration_minutes: number | null;
          visit_mode: VisitMode | null;
          price_kobo: number | null;
          currency: string | null;
          payment_status: PaymentStatus;
          paystack_reference: string | null;
          payment_reference: string | null;
          flw_transaction_id: number | null;
          cancelled_by: 'patient' | 'provider' | null;
          paid_at: string | null;
          rejection_reason: string | null;
          responded_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          pregnancy_id?: string | null;
          user_id: string;
          title: string;
          scheduled_at: string;
          location?: string | null;
          hospital_id?: string | null;
          provider_id?: string | null;
          notes?: string | null;
          status?: AppointmentStatus;
          reminder_hours_before?: number[];
        }
      >;
      booking_refunds: TableDef<
        {
          id: string;
          appointment_id: string;
          user_id: string;
          provider_id: string;
          amount_kobo: number;
          reason: string | null;
          policy: RefundPolicy;
          status: RefundStatus;
          flw_refund_id: number | null;
          failure_reason: string | null;
          decided_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>
      >;
      provider_wallets: TableDef<
        {
          provider_id: string;
          balance_kobo: number;
          lifetime_earnings_kobo: number;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>
      >;
      provider_earnings: TableDef<
        {
          id: string;
          provider_id: string;
          appointment_id: string;
          gross_kobo: number;
          commission_kobo: number;
          net_kobo: number;
          created_at: string;
        },
        Record<string, never>
      >;
      provider_bank_accounts: TableDef<
        {
          provider_id: string;
          bank_code: string;
          bank_name: string;
          account_number: string;
          account_name: string;
          verified_at: string;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>
      >;
      provider_withdrawals: TableDef<
        {
          id: string;
          reference: string;
          provider_id: string;
          amount_kobo: number;
          bank_code: string;
          bank_name: string;
          account_number: string;
          account_name: string;
          status: WithdrawalStatus;
          flw_transfer_id: number | null;
          failure_reason: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>
      >;
      check_ins: TableDef<
        {
          id: string;
          pregnancy_id: string;
          user_id: string;
          logged_at: string;
          mood: number | null;
          energy: number | null;
          pain: number | null;
          wellbeing_note: string | null;
          symptoms: string[];
          systolic_bp: number | null;
          diastolic_bp: number | null;
          weight_kg: number | null;
          share_with_provider: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          pregnancy_id: string;
          user_id: string;
          logged_at?: string;
          mood?: number | null;
          energy?: number | null;
          pain?: number | null;
          wellbeing_note?: string | null;
          symptoms?: string[];
          systolic_bp?: number | null;
          diastolic_bp?: number | null;
          weight_kg?: number | null;
          share_with_provider?: boolean;
        }
      >;
      hospitals: TableDef<
        {
          id: string;
          name: string;
          city: string | null;
          state: string | null;
          phone: string | null;
          connection_code: string;
          is_active: boolean;
          capabilities: string[];
          hours: string | null;
          accepts_emergency: boolean;
          address: string | null;
          created_at: string;
        },
        {
          id?: string;
          name: string;
          city?: string | null;
          state?: string | null;
          phone?: string | null;
          connection_code: string;
          is_active?: boolean;
          capabilities?: string[];
          hours?: string | null;
          accepts_emergency?: boolean;
          address?: string | null;
        }
      >;
      providers: TableDef<
        {
          id: string;
          user_id: string;
          full_name: string;
          specialty: string | null;
          hospital_id: string | null;
          license_number: string | null;
          connection_code: string;
          is_verified: boolean;
          price_kobo: number | null;
          currency: string;
          bio: string | null;
          languages: string[];
          city: string | null;
          clinic_name: string | null;
          visit_modes: VisitMode[];
          slot_minutes: number;
          timezone: string;
          is_bookable: boolean;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          full_name: string;
          specialty?: string | null;
          hospital_id?: string | null;
          license_number?: string | null;
          connection_code: string;
          is_verified?: boolean;
          price_kobo?: number | null;
          currency?: string;
          bio?: string | null;
          languages?: string[];
          city?: string | null;
          clinic_name?: string | null;
          visit_modes?: VisitMode[];
          slot_minutes?: number;
          timezone?: string;
          is_bookable?: boolean;
        }
      >;
      provider_availability: TableDef<
        {
          id: string;
          provider_id: string;
          weekday: number;
          start_time: string;
          end_time: string;
          created_at: string;
        },
        {
          id?: string;
          provider_id: string;
          weekday: number;
          start_time: string;
          end_time: string;
        }
      >;
      conversations: TableDef<
        {
          id: string;
          mother_user_id: string;
          provider_id: string;
          last_message_at: string | null;
          created_at: string;
        },
        { id?: string; mother_user_id: string; provider_id: string }
      >;
      chat_messages: TableDef<
        {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          created_at: string;
          read_at: string | null;
        },
        { id?: string; conversation_id: string; sender_id?: string; body: string }
      >;
      care_connections: TableDef<
        {
          id: string;
          mother_user_id: string;
          provider_id: string | null;
          hospital_id: string | null;
          status: ConnectionStatus;
          share_check_ins: boolean;
          share_appointments: boolean;
          share_pregnancy: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          mother_user_id: string;
          provider_id?: string | null;
          hospital_id?: string | null;
          status?: ConnectionStatus;
          share_check_ins?: boolean;
          share_appointments?: boolean;
          share_pregnancy?: boolean;
        }
      >;
      emergency_contacts: TableDef<
        {
          id: string;
          user_id: string;
          name: string;
          phone: string;
          relationship: string | null;
          is_primary: boolean;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          name: string;
          phone: string;
          relationship?: string | null;
          is_primary?: boolean;
        }
      >;
      emergency_profiles: TableDef<
        {
          user_id: string;
          blood_group: string | null;
          allergies: string | null;
          notes: string | null;
          hospital_id: string | null;
          provider_id: string | null;
          updated_at: string;
        },
        {
          user_id: string;
          blood_group?: string | null;
          allergies?: string | null;
          notes?: string | null;
          hospital_id?: string | null;
          provider_id?: string | null;
        }
      >;
      sos_events: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string | null;
          latitude: number | null;
          longitude: number | null;
          status: SosStatus;
          delivery_log: Json;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          status?: SosStatus;
          delivery_log?: Json;
        }
      >;
      notifications: TableDef<
        {
          id: string;
          user_id: string;
          title: string;
          body: string;
          href: string | null;
          kind: string | null;
          dedupe_key: string | null;
          data: Json;
          read_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          title: string;
          body: string;
          href?: string | null;
          kind?: string | null;
          dedupe_key?: string | null;
          data?: Json;
          read_at?: string | null;
          created_at?: string;
        }
      >;
      notification_preferences: TableDef<
        {
          user_id: string;
          weekly_updates: boolean;
          appointment_reminders: boolean;
          milestone_reminders: boolean;
          sms_bridge: boolean;
          whatsapp_bridge: boolean;
          preferred_language: string;
          omugwo_reminders: boolean;
          baby_care_reminders: boolean;
          cycle_reminders: boolean;
          checkin_reminders: boolean;
          birth_prep_reminders: boolean;
          anc_reminders: boolean;
          postpartum_mood_reminders: boolean;
          daily_pregnancy_updates: boolean;
          kick_reminders: boolean;
          labour_prep_reminders: boolean;
          warm_messages: boolean;
          pregnancy_timeline_reminders: boolean;
          baby_weekly_updates: boolean;
          cycle_mode: CycleNotificationMode;
          cycle_categories: string[];
          quiet_hours_start: string | null;
          quiet_hours_end: string | null;
          paused_until: string | null;
          timezone: string;
          show_sensitive_previews: boolean;
          preferred_send_time: string;
          updated_at: string;
        },
        {
          user_id: string;
          weekly_updates?: boolean;
          appointment_reminders?: boolean;
          milestone_reminders?: boolean;
          sms_bridge?: boolean;
          whatsapp_bridge?: boolean;
          preferred_language?: string;
          omugwo_reminders?: boolean;
          baby_care_reminders?: boolean;
          cycle_reminders?: boolean;
          checkin_reminders?: boolean;
          birth_prep_reminders?: boolean;
          anc_reminders?: boolean;
          postpartum_mood_reminders?: boolean;
          daily_pregnancy_updates?: boolean;
          kick_reminders?: boolean;
          labour_prep_reminders?: boolean;
          warm_messages?: boolean;
          pregnancy_timeline_reminders?: boolean;
          baby_weekly_updates?: boolean;
          cycle_mode?: CycleNotificationMode;
          cycle_categories?: string[];
          quiet_hours_start?: string | null;
          quiet_hours_end?: string | null;
          paused_until?: string | null;
          timezone?: string;
          show_sensitive_previews?: boolean;
          preferred_send_time?: string;
        }
      >;
      baby_care_progress: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          birth_date: string;
          current_week: number;
          current_month: number;
          completed_guidance_keys: string[];
          achieved_milestone_keys: string[];
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          birth_date: string;
          current_week?: number;
          current_month?: number;
          completed_guidance_keys?: string[];
          achieved_milestone_keys?: string[];
        }
      >;
      baby_immunizations: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          code: string;
          label: string;
          due_date: string;
          status: BabyCareItemStatus;
          notes: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          code: string;
          label: string;
          due_date: string;
          status?: BabyCareItemStatus;
          notes?: string | null;
          completed_at?: string | null;
        }
      >;
      baby_clinic_visits: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          code: string;
          label: string;
          due_date: string;
          purpose: string | null;
          status: BabyCareItemStatus;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          code: string;
          label: string;
          due_date: string;
          purpose?: string | null;
          status?: BabyCareItemStatus;
          completed_at?: string | null;
        }
      >;
      kick_sessions: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          started_at: string;
          ended_at: string;
          kick_count: number;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          started_at: string;
          ended_at: string;
          kick_count: number;
        }
      >;
      contractions: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          started_at: string;
          ended_at: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          started_at: string;
          ended_at: string;
        }
      >;
      baby_growth_logs: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          measured_on: string;
          weight_kg: number | null;
          length_cm: number | null;
          head_cm: number | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          measured_on: string;
          weight_kg?: number | null;
          length_cm?: number | null;
          head_cm?: number | null;
          notes?: string | null;
        }
      >;
      baby_feed_logs: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          fed_at: string;
          kind: BabyFeedKind;
          side: BabyFeedSide | null;
          duration_min: number | null;
          amount_ml: number | null;
          notes: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          fed_at?: string;
          kind: BabyFeedKind;
          side?: BabyFeedSide | null;
          duration_min?: number | null;
          amount_ml?: number | null;
          notes?: string | null;
        }
      >;
      baby_illness_logs: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          logged_at: string;
          temperature_c: number | null;
          symptoms: string[];
          notes: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          logged_at?: string;
          temperature_c?: number | null;
          symptoms?: string[];
          notes?: string | null;
        }
      >;
      birth_preparedness_plans: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          preferred_hospital_id: string | null;
          backup_hospital_id: string | null;
          escort_name: string | null;
          escort_phone: string | null;
          transport_notes: string | null;
          day_plan: string | null;
          night_plan: string | null;
          bag_checklist: Json;
          docs_checklist: Json;
          money_ready: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          preferred_hospital_id?: string | null;
          backup_hospital_id?: string | null;
          escort_name?: string | null;
          escort_phone?: string | null;
          transport_notes?: string | null;
          day_plan?: string | null;
          night_plan?: string | null;
          bag_checklist?: Json;
          docs_checklist?: Json;
          money_ready?: boolean;
        }
      >;
      omugwo_progress: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          start_date: string;
          current_day: number;
          completed_days: number[];
          caregiver_notes: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          start_date: string;
          current_day?: number;
          completed_days?: number[];
          caregiver_notes?: string | null;
        }
      >;
      caregiver_invites: TableDef<
        {
          id: string;
          mother_user_id: string;
          pregnancy_id: string;
          invite_code: string;
          caregiver_name: string;
          caregiver_phone: string | null;
          relationship: string | null;
          status: CaregiverInviteStatus;
          expires_at: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          mother_user_id: string;
          pregnancy_id: string;
          invite_code: string;
          caregiver_name: string;
          caregiver_phone?: string | null;
          relationship?: string | null;
          status?: CaregiverInviteStatus;
          expires_at?: string;
        }
      >;
      postpartum_mood_logs: TableDef<
        {
          id: string;
          user_id: string;
          pregnancy_id: string;
          omugwo_day: number | null;
          mood: number;
          anxiety: number | null;
          sleep_ok: boolean | null;
          bonding_ok: boolean | null;
          notes: string | null;
          needs_support: boolean;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          pregnancy_id: string;
          omugwo_day?: number | null;
          mood: number;
          anxiety?: number | null;
          sleep_ok?: boolean | null;
          bonding_ok?: boolean | null;
          notes?: string | null;
          needs_support?: boolean;
        }
      >;
      message_outbox: TableDef<
        {
          id: string;
          user_id: string;
          channel: MessageChannel;
          purpose: string;
          target_phone: string;
          body: string;
          status: MessageDeliveryStatus;
          delivery_log: Json;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          channel: MessageChannel;
          purpose: string;
          target_phone: string;
          body: string;
          status?: MessageDeliveryStatus;
          delivery_log?: Json;
        }
      >;
      cycle_settings: TableDef<
        {
          user_id: string;
          average_cycle_length: number;
          average_period_length: number;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          average_cycle_length?: number;
          average_period_length?: number;
        }
      >;
      period_logs: TableDef<
        {
          id: string;
          user_id: string;
          start_date: string;
          end_date: string | null;
          notes: string | null;
          source: 'recorded' | 'corrected' | 'imported';
          is_deleted: boolean;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          start_date: string;
          end_date?: string | null;
          notes?: string | null;
          source?: 'recorded' | 'corrected' | 'imported';
          is_deleted?: boolean;
        }
      >;
      menstrual_profiles: TableDef<
        {
          user_id: string;
          baseline_cycle_length: number;
          baseline_period_length: number;
          baseline_source: 'user' | 'history' | 'default';
          regularity: CycleRegularity;
          last_menstrual_period: string | null;
          typical_symptoms: string[];
          health_history: Json;
          pregnancy_intention: PregnancyIntention | null;
          region: CycleRegion;
          timezone: string;
          ai_context_consent: boolean;
          sexual_log_enabled: boolean;
          baseline_history: Json;
          setup_completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          baseline_cycle_length?: number;
          baseline_period_length?: number;
          baseline_source?: 'user' | 'history' | 'default';
          regularity?: CycleRegularity;
          last_menstrual_period?: string | null;
          typical_symptoms?: string[];
          health_history?: Json;
          pregnancy_intention?: PregnancyIntention | null;
          region?: CycleRegion;
          timezone?: string;
          ai_context_consent?: boolean;
          sexual_log_enabled?: boolean;
          baseline_history?: Json;
          setup_completed_at?: string | null;
        }
      >;
      period_log_revisions: TableDef<
        {
          id: number;
          period_log_id: string;
          user_id: string;
          operation: 'update' | 'soft_delete' | 'restore' | 'delete';
          old_start_date: string | null;
          old_end_date: string | null;
          new_start_date: string | null;
          new_end_date: string | null;
          changed_at: string;
        },
        { period_log_id: string; user_id: string; operation: string }
      >;
      menstrual_cycles: TableDef<
        {
          id: string;
          user_id: string;
          period_log_id: string;
          start_date: string;
          period_end_date: string | null;
          next_start_date: string | null;
          cycle_length: number | null;
          period_length: number | null;
          is_outlier: boolean;
          computed_at: string;
        },
        { user_id: string; period_log_id: string; start_date: string }
      >;
      cycle_day_logs: TableDef<
        {
          id: string;
          user_id: string;
          log_date: string;
          flow: FlowIntensity | null;
          pain_level: number | null;
          mood: number | null;
          energy: number | null;
          notes: string | null;
          mood_tags: string[];
          mood_note: string | null;
          discharge: DischargeType | null;
          pregnancy_test: PregnancyTestResult | null;
          ovulation_test: OvulationTestResult | null;
          sex_drive: SexDrive | null;
          sleep_hours: number | null;
          water_glasses: number | null;
          weight_kg: number | null;
          bbt_celsius: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          log_date: string;
          flow?: FlowIntensity | null;
          pain_level?: number | null;
          mood?: number | null;
          energy?: number | null;
          notes?: string | null;
          mood_tags?: string[];
          mood_note?: string | null;
          discharge?: DischargeType | null;
          pregnancy_test?: PregnancyTestResult | null;
          ovulation_test?: OvulationTestResult | null;
          sex_drive?: SexDrive | null;
          sleep_hours?: number | null;
          water_glasses?: number | null;
          weight_kg?: number | null;
          bbt_celsius?: number | null;
        }
      >;
      cycle_symptoms: TableDef<
        {
          id: string;
          user_id: string;
          day_log_id: string;
          symptom_code: string;
          category: SymptomCategory;
          severity: number;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          day_log_id: string;
          symptom_code: string;
          category: SymptomCategory;
          severity?: number;
        }
      >;
      cycle_predictions: TableDef<
        {
          id: string;
          user_id: string;
          algorithm_version: string;
          based_on_cycle_start: string | null;
          baseline_length: number;
          adaptive_length: number;
          next_period_start: string;
          period_length: number;
          ovulation_date: string | null;
          fertile_start: string | null;
          fertile_end: string | null;
          confidence: PredictionConfidence;
          is_irregular: boolean;
          cycles_used: number;
          created_at: string;
          superseded_at: string | null;
        },
        { user_id: string; algorithm_version: string; next_period_start: string },
        { superseded_at?: string | null }
      >;
      cycle_audit_log: TableDef<
        {
          id: number;
          user_id: string;
          action: string;
          table_name: string;
          record_id: string | null;
          created_at: string;
        },
        { user_id: string; action: string; table_name: string }
      >;
      educational_content: TableDef<
        {
          id: string;
          slug: string;
          locale: string;
          region: CycleRegion | null;
          phase: CyclePhaseName | null;
          category: string;
          title: string;
          summary: string;
          body: string;
          warning_signs: string | null;
          sort_order: number;
          clinically_reviewed: boolean;
          reviewed_by: string | null;
          reviewed_at: string | null;
          video_url: string | null;
          video_duration_seconds: number | null;
          references_json: Json;
          updated_at: string;
        },
        { slug: string; category: string; title: string; summary: string; body: string }
      >;
      push_tokens: TableDef<
        {
          id: string;
          user_id: string;
          expo_push_token: string;
          platform: 'ios' | 'android' | 'web';
          device_name: string | null;
          is_active: boolean;
          last_seen_at: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          expo_push_token: string;
          platform: 'ios' | 'android' | 'web';
          device_name?: string | null;
          is_active?: boolean;
          last_seen_at?: string;
        }
      >;
      scheduled_notifications: TableDef<
        {
          id: string;
          user_id: string;
          prediction_id: string | null;
          content_key: string;
          category: string;
          priority: number;
          local_date: string;
          send_at: string;
          title: string;
          body: string;
          href: string;
          dedupe_key: string;
          status: ScheduledNotificationStatus;
          attempts: number;
          last_error: string | null;
          expo_tickets: Json;
          receipt_checked_at: string | null;
          sent_at: string | null;
          created_at: string;
          updated_at: string;
        },
        { user_id: string; content_key: string; send_at: string; dedupe_key: string },
        { status?: ScheduledNotificationStatus }
      >;
      notification_content: TableDef<
        {
          content_key: string;
          locale: string;
          category: string;
          anchor: string;
          offset_days: number;
          phase: CyclePhaseName | null;
          title: string;
          body: string;
          private_body: string;
          href: string;
          educational: boolean;
          requires_pms_history: boolean;
          sort_order: number;
          clinically_reviewed: boolean;
          updated_at: string;
        },
        { content_key: string; category: string; anchor: string; title: string; body: string; private_body: string; href: string }
      >;
      cycle_health_reports: TableDef<
        {
          id: string;
          user_id: string;
          period_months: number;
          range_start: string;
          range_end: string;
          summary: Json;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          period_months: number;
          range_start: string;
          range_end: string;
          summary: Json;
        }
      >;
      cycle_report_shares: TableDef<
        {
          id: string;
          report_id: string;
          user_id: string;
          provider_id: string;
          created_at: string;
          expires_at: string;
          revoked_at: string | null;
        },
        {
          id?: string;
          report_id: string;
          user_id: string;
          provider_id: string;
          expires_at?: string;
        },
        { revoked_at?: string | null }
      >;
    };
    Views: {
      symptom_history: {
        Row: {
          user_id: string;
          symptom_code: string;
          category: SymptomCategory;
          severity: number;
          log_date: string;
          cycle_start_date: string | null;
          next_start_date: string | null;
          cycle_day: number | null;
          days_before_next_period: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      get_provider_slots: {
        Args: { p_provider_id: string; p_from: string; p_to: string };
        Returns: { starts_at: string; ends_at: string }[];
      };
      request_doctor_booking: {
        Args: {
          p_provider_id: string;
          p_starts_at: string;
          p_visit_mode: VisitMode;
          p_notes?: string | null;
        };
        Returns: AppointmentRow;
      };
      respond_to_booking: {
        Args: { p_appointment_id: string; p_accept: boolean; p_reason?: string | null };
        Returns: AppointmentRow;
      };
      cancel_booking: {
        Args: { p_appointment_id: string; p_reason?: string | null };
        Returns: AppointmentRow;
      };
      decide_refund: {
        Args: { p_refund_id: string; p_approve: boolean };
        Returns: Database['public']['Tables']['booking_refunds']['Row'];
      };
      mark_booking_outcome: {
        Args: { p_appointment_id: string; p_status: 'completed' | 'missed' };
        Returns: AppointmentRow;
      };
      list_provider_bookings: {
        Args: Record<string, never>;
        Returns: ProviderBookingRow[];
      };
      list_my_conversations: {
        Args: Record<string, never>;
        Returns: ConversationSummaryRow[];
      };
      mark_conversation_read: { Args: { p_conversation_id: string }; Returns: undefined };
      record_cycle_prediction: { Args: { p: Json }; Returns: CyclePredictionRow };
      recompute_menstrual_cycles: { Args: { p_user_id: string }; Returns: undefined };
      save_cycle_assessment: {
        Args: { p_answers: Json; p_guidance_codes: string[]; p_days_late: number | null };
        Returns: string;
      };
      list_cycle_assessments: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          days_late: number | null;
          answers: Json;
          guidance_codes: string[];
          created_at: string;
        }[];
      };
      log_sexual_activity: {
        Args: { p_activity_date: string; p_details: Json };
        Returns: string;
      };
      update_sexual_activity: {
        Args: { p_id: string; p_activity_date: string; p_details: Json };
        Returns: undefined;
      };
      list_sexual_activity: {
        Args: { p_limit?: number };
        Returns: {
          id: string;
          activity_date: string;
          details: Json;
          created_at: string;
          updated_at: string;
        }[];
      };
      delete_sexual_activity: { Args: { p_id: string }; Returns: undefined };
      delete_all_sexual_activity: { Args: Record<string, never>; Returns: number };
      export_cycle_data: { Args: Record<string, never>; Returns: Json };
      delete_cycle_data: { Args: Record<string, never>; Returns: undefined };
      register_push_token: {
        Args: { p_token: string; p_platform: string; p_device_name?: string | null };
        Returns: string;
      };
      deactivate_push_token: { Args: { p_token: string }; Returns: undefined };
      sync_scheduled_notifications: {
        Args: { p_kinds: string[]; p_items: Json };
        Returns: number;
      };
      ask_nneka_context: { Args: Record<string, never>; Returns: Json };
      list_shared_cycle_reports: {
        Args: Record<string, never>;
        Returns: {
          share_id: string;
          report_id: string;
          patient_name: string | null;
          period_months: number;
          range_start: string;
          range_end: string;
          summary: Json;
          shared_at: string;
          expires_at: string;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      dating_method: DatingMethod;
      appointment_status: AppointmentStatus;
      payment_status: PaymentStatus;
      connection_status: ConnectionStatus;
      sos_status: SosStatus;
      pregnancy_status: PregnancyStatus;
      caregiver_invite_status: CaregiverInviteStatus;
      message_channel: MessageChannel;
      message_delivery_status: MessageDeliveryStatus;
      baby_care_item_status: BabyCareItemStatus;
      cycle_regularity: CycleRegularity;
      pregnancy_intention: PregnancyIntention;
      cycle_region: CycleRegion;
      flow_intensity: FlowIntensity;
      symptom_category: SymptomCategory;
      prediction_confidence: PredictionConfidence;
      cycle_phase: CyclePhaseName;
      cycle_notification_mode: CycleNotificationMode;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Pregnancy = Database['public']['Tables']['pregnancies']['Row'];
export type Appointment = Database['public']['Tables']['appointments']['Row'];
export type CheckIn = Database['public']['Tables']['check_ins']['Row'];
export type Hospital = Database['public']['Tables']['hospitals']['Row'];
export type Provider = Database['public']['Tables']['providers']['Row'];
export type ProviderAvailability = Database['public']['Tables']['provider_availability']['Row'];
export type Conversation = Database['public']['Tables']['conversations']['Row'];
export type ChatMessage = Database['public']['Tables']['chat_messages']['Row'];
export type CareConnection = Database['public']['Tables']['care_connections']['Row'];
export type EmergencyContact = Database['public']['Tables']['emergency_contacts']['Row'];
export type EmergencyProfile = Database['public']['Tables']['emergency_profiles']['Row'];
export type WeekContent = Database['public']['Tables']['pregnancy_week_content']['Row'];
export type BirthPreparednessPlan = Database['public']['Tables']['birth_preparedness_plans']['Row'];
export type OmugwoProgress = Database['public']['Tables']['omugwo_progress']['Row'];
export type CaregiverInvite = Database['public']['Tables']['caregiver_invites']['Row'];
export type PostpartumMoodLog = Database['public']['Tables']['postpartum_mood_logs']['Row'];
export type MessageOutbox = Database['public']['Tables']['message_outbox']['Row'];
export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationPreferences = Database['public']['Tables']['notification_preferences']['Row'];
export type BabyCareProgress = Database['public']['Tables']['baby_care_progress']['Row'];
export type BabyImmunization = Database['public']['Tables']['baby_immunizations']['Row'];
export type BabyClinicVisit = Database['public']['Tables']['baby_clinic_visits']['Row'];
export type KickSession = Database['public']['Tables']['kick_sessions']['Row'];
export type Contraction = Database['public']['Tables']['contractions']['Row'];
export type BabyGrowthLog = Database['public']['Tables']['baby_growth_logs']['Row'];
export type BabyFeedLog = Database['public']['Tables']['baby_feed_logs']['Row'];
export type BabyIllnessLog = Database['public']['Tables']['baby_illness_logs']['Row'];
export type CycleSettings = Database['public']['Tables']['cycle_settings']['Row'];
export type PeriodLog = Database['public']['Tables']['period_logs']['Row'];
export type MenstrualProfile = Database['public']['Tables']['menstrual_profiles']['Row'];
export type PeriodLogRevision = Database['public']['Tables']['period_log_revisions']['Row'];
export type MenstrualCycle = Database['public']['Tables']['menstrual_cycles']['Row'];
export type CycleDayLog = Database['public']['Tables']['cycle_day_logs']['Row'];
export type CycleSymptom = Database['public']['Tables']['cycle_symptoms']['Row'];
export type CyclePrediction = Database['public']['Tables']['cycle_predictions']['Row'];
export type EducationalContent = Database['public']['Tables']['educational_content']['Row'];
export type ScheduledNotification = Database['public']['Tables']['scheduled_notifications']['Row'];
export type CycleHealthReport = Database['public']['Tables']['cycle_health_reports']['Row'];
export type CycleReportShare = Database['public']['Tables']['cycle_report_shares']['Row'];
export type SymptomHistoryRow = Database['public']['Views']['symptom_history']['Row'];

type AppointmentRow = Database['public']['Tables']['appointments']['Row'];

export type ProviderBookingRow = {
  id: string;
  user_id: string;
  patient_name: string | null;
  scheduled_at: string;
  duration_minutes: number | null;
  visit_mode: VisitMode | null;
  notes: string | null;
  status: AppointmentStatus;
  payment_status: PaymentStatus;
  price_kobo: number | null;
  currency: string | null;
  rejection_reason: string | null;
  created_at: string;
  conversation_id: string | null;
};

export type ConversationSummaryRow = {
  id: string;
  mother_user_id: string;
  provider_id: string;
  other_name: string | null;
  last_message: string | null;
  last_message_at: string;
  unread_count: number;
  chat_open: boolean;
};

type CyclePredictionRow = {
  id: string;
  user_id: string;
  algorithm_version: string;
  based_on_cycle_start: string | null;
  baseline_length: number;
  adaptive_length: number;
  next_period_start: string;
  period_length: number;
  ovulation_date: string | null;
  fertile_start: string | null;
  fertile_end: string | null;
  confidence: PredictionConfidence;
  is_irregular: boolean;
  cycles_used: number;
  created_at: string;
  superseded_at: string | null;
};
