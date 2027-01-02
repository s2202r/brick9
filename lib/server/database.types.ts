
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "abuse_reports": {
                  Row: {
                    "answer": string,"closed_at": string | null,"contact": string | null,"created_at": string,"id": string,"kind": string,"message": string,"plot_code": string | null,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string,"closed_at"?: string | null,"contact"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"message": string,"plot_code"?: string | null,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "answer"?: string,"closed_at"?: string | null,"contact"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message"?: string,"plot_code"?: string | null,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "abuse_reports_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"alerts": {
                  Row: {
                    "actor_membership_id": string | null,"created_at": string,"dedupe_key": string,"id": string,"kind": string,"lead_id": string | null,"membership_id": string | null,"read_at": string | null,"tenant_id": string,"updated_at": string,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_membership_id"?: string | null,"created_at"?: string,"dedupe_key": string,"id"?: string,"kind": string,"lead_id"?: string | null,"membership_id"?: string | null,"read_at"?: string | null,"tenant_id": string,"updated_at"?: string,"visit_id"?: string | null
                  }
                  Update: {
                    "actor_membership_id"?: string | null,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"kind"?: string,"lead_id"?: string | null,"membership_id"?: string | null,"read_at"?: string | null,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_tenant_id_actor_membership_id_fkey"
      columns: ["tenant_id","actor_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "alerts_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "alerts_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "alerts_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"created_at": string,"detail": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": string,"tenant_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: string,"tenant_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: string,"tenant_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"bank_transfers": {
                  Row: {
                    "amount_paise": number,"answer": string,"answered_at": string | null,"created_at": string,"created_by_membership_id": string,"credits": number,"id": string,"payment_id": string | null,"proof_path": string,"reference": string,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"answer"?: string,"answered_at"?: string | null,"created_at"?: string,"created_by_membership_id": string,"credits": number,"id"?: string,"payment_id"?: string | null,"proof_path": string,"reference": string,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"answer"?: string,"answered_at"?: string | null,"created_at"?: string,"created_by_membership_id"?: string,"credits"?: number,"id"?: string,"payment_id"?: string | null,"proof_path"?: string,"reference"?: string,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bank_transfers_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "bank_transfers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bank_transfers_tenant_id_payment_id_fkey"
      columns: ["tenant_id","payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"billing_details": {
                  Row: {
                    "address": string,"created_at": string,"gstin": string | null,"name": string,"state_code": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"created_at"?: string,"gstin"?: string | null,"name": string,"state_code": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string,"created_at"?: string,"gstin"?: string | null,"name"?: string,"state_code"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "billing_details_state_code_fkey"
      columns: ["state_code"]
isOneToOne: false
      referencedRelation: "gst_states"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "billing_details_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"care_answers": {
                  Row: {
                    "answer": string,"created_at": string,"item": string,"job_id": string,"note": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"created_at"?: string,"item": string,"job_id": string,"note"?: string,"tenant_id": string
                  }
                  Update: {
                    "answer"?: string,"created_at"?: string,"item"?: string,"job_id"?: string,"note"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_answers_tenant_id_job_id_fkey"
      columns: ["tenant_id","job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_bills": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"accepted_text": string,"created_at": string,"job_id": string,"price_paise": number,"tenant_id": string,"updated_at": string,"words": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_text"?: string,"created_at"?: string,"job_id": string,"price_paise": number,"tenant_id": string,"updated_at"?: string,"words"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_text"?: string,"created_at"?: string,"job_id"?: string,"price_paise"?: number,"tenant_id"?: string,"updated_at"?: string,"words"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_bills_tenant_id_job_id_fkey"
      columns: ["tenant_id","job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_caretakers": {
                  Row: {
                    "agreed_at": string,"created_at": string,"id": string,"id_seen_on": string | null,"is_active": boolean,"name": string,"note": string,"phone": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agreed_at"?: string,"created_at"?: string,"id"?: string,"id_seen_on"?: string | null,"is_active"?: boolean,"name": string,"note"?: string,"phone"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agreed_at"?: string,"created_at"?: string,"id"?: string,"id_seen_on"?: string | null,"is_active"?: boolean,"name"?: string,"note"?: string,"phone"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_caretakers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"care_clients": {
                  Row: {
                    "created_at": string,"erased_at": string | null,"id": string,"name": string,"phone": string | null,"seen_at": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"erased_at"?: string | null,"id"?: string,"name": string,"phone"?: string | null,"seen_at"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"erased_at"?: string | null,"id"?: string,"name"?: string,"phone"?: string | null,"seen_at"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_clients_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"care_costs": {
                  Row: {
                    "amount_paise": number,"answered_at": string | null,"created_at": string,"id": string,"job_id": string,"name": string,"path": string | null,"status": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"answered_at"?: string | null,"created_at"?: string,"id"?: string,"job_id": string,"name": string,"path"?: string | null,"status"?: string,"tenant_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"answered_at"?: string | null,"created_at"?: string,"id"?: string,"job_id"?: string,"name"?: string,"path"?: string | null,"status"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_costs_tenant_id_job_id_fkey"
      columns: ["tenant_id","job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_jobs": {
                  Row: {
                    "agent_membership_id": string | null,"arrived_at": string | null,"arrived_lat": number | null,"arrived_lng": number | null,"back_note": string,"cancel_reason": string,"created_at": string,"distance_m": number | null,"due_on": string | null,"id": string,"kind": string,"name": string,"note": string,"place_reason": string | null,"plan_id": string | null,"property_id": string,"seen_at": string | null,"sent_at": string | null,"started_at": string | null,"status": string,"submitted_at": string | null,"summary": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_membership_id"?: string | null,"arrived_at"?: string | null,"arrived_lat"?: number | null,"arrived_lng"?: number | null,"back_note"?: string,"cancel_reason"?: string,"created_at"?: string,"distance_m"?: number | null,"due_on"?: string | null,"id"?: string,"kind": string,"name": string,"note"?: string,"place_reason"?: string | null,"plan_id"?: string | null,"property_id": string,"seen_at"?: string | null,"sent_at"?: string | null,"started_at"?: string | null,"status": string,"submitted_at"?: string | null,"summary"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agent_membership_id"?: string | null,"arrived_at"?: string | null,"arrived_lat"?: number | null,"arrived_lng"?: number | null,"back_note"?: string,"cancel_reason"?: string,"created_at"?: string,"distance_m"?: number | null,"due_on"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"note"?: string,"place_reason"?: string | null,"plan_id"?: string | null,"property_id"?: string,"seen_at"?: string | null,"sent_at"?: string | null,"started_at"?: string | null,"status"?: string,"submitted_at"?: string | null,"summary"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_jobs_tenant_id_agent_membership_id_fkey"
      columns: ["tenant_id","agent_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_jobs_tenant_id_plan_id_fkey"
      columns: ["tenant_id","plan_id"]
isOneToOne: false
      referencedRelation: "care_plans"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_jobs_tenant_id_property_id_fkey"
      columns: ["tenant_id","property_id"]
isOneToOne: false
      referencedRelation: "care_properties"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_links": {
                  Row: {
                    "client_id": string,"created_at": string,"id": string,"revoked_at": string | null,"tenant_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"id"?: string,"revoked_at"?: string | null,"tenant_id": string,"token_hash": string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"id"?: string,"revoked_at"?: string | null,"tenant_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_links_tenant_id_client_id_fkey"
      columns: ["tenant_id","client_id"]
isOneToOne: false
      referencedRelation: "care_clients"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_papers": {
                  Row: {
                    "created_at": string,"created_by_membership_id": string,"id": string,"kind": string,"path": string,"property_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by_membership_id": string,"id"?: string,"kind": string,"path": string,"property_id": string,"tenant_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by_membership_id"?: string,"id"?: string,"kind"?: string,"path"?: string,"property_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_papers_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_papers_tenant_id_property_id_fkey"
      columns: ["tenant_id","property_id"]
isOneToOne: false
      referencedRelation: "care_properties"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_photos": {
                  Row: {
                    "created_at": string,"id": string,"job_id": string,"path": string,"property_id": string,"spot": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"job_id": string,"path": string,"property_id": string,"spot": string,"tenant_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"job_id"?: string,"path"?: string,"property_id"?: string,"spot"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_photos_tenant_id_job_id_fkey"
      columns: ["tenant_id","job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_photos_tenant_id_property_id_fkey"
      columns: ["tenant_id","property_id"]
isOneToOne: false
      referencedRelation: "care_properties"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_plans": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"accepted_text": string,"caretaker_id": string | null,"created_at": string,"hours": string | null,"id": string,"kind": string,"months": number,"name": string,"next_on": string | null,"price_paise": number | null,"property_id": string,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_text"?: string,"caretaker_id"?: string | null,"created_at"?: string,"hours"?: string | null,"id"?: string,"kind"?: string,"months": number,"name": string,"next_on"?: string | null,"price_paise"?: number | null,"property_id": string,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_text"?: string,"caretaker_id"?: string | null,"created_at"?: string,"hours"?: string | null,"id"?: string,"kind"?: string,"months"?: number,"name"?: string,"next_on"?: string | null,"price_paise"?: number | null,"property_id"?: string,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_plans_tenant_id_caretaker_id_fkey"
      columns: ["tenant_id","caretaker_id"]
isOneToOne: false
      referencedRelation: "care_caretakers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_plans_tenant_id_property_id_fkey"
      columns: ["tenant_id","property_id"]
isOneToOne: false
      referencedRelation: "care_properties"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_properties": {
                  Row: {
                    "client_id": string,"consent": string,"created_at": string,"details": string,"id": string,"label": string,"lat": number | null,"lng": number | null,"location_id": string | null,"property_type": Database["public"]['Enums']["property_type"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"consent"?: string,"created_at"?: string,"details"?: string,"id"?: string,"label": string,"lat"?: number | null,"lng"?: number | null,"location_id"?: string | null,"property_type"?: Database["public"]['Enums']["property_type"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string,"consent"?: string,"created_at"?: string,"details"?: string,"id"?: string,"label"?: string,"lat"?: number | null,"lng"?: number | null,"location_id"?: string | null,"property_type"?: Database["public"]['Enums']["property_type"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_properties_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_properties_tenant_id_client_id_fkey"
      columns: ["tenant_id","client_id"]
isOneToOne: false
      referencedRelation: "care_clients"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_properties_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"care_receipts": {
                  Row: {
                    "amount_paise": number,"created_at": string,"created_by_membership_id": string,"id": string,"job_id": string,"method": string,"note": string,"received_on": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"created_by_membership_id": string,"id"?: string,"job_id": string,"method": string,"note"?: string,"received_on": string,"tenant_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"created_by_membership_id"?: string,"id"?: string,"job_id"?: string,"method"?: string,"note"?: string,"received_on"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_receipts_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "care_receipts_tenant_id_job_id_fkey"
      columns: ["tenant_id","job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"care_services": {
                  Row: {
                    "created_at": string,"detail": string,"id": string,"is_active": boolean,"kind": string,"months": number | null,"name": string,"price_paise": number | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string,"id"?: string,"is_active"?: boolean,"kind": string,"months"?: number | null,"name": string,"price_paise"?: number | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string,"id"?: string,"is_active"?: boolean,"kind"?: string,"months"?: number | null,"name"?: string,"price_paise"?: number | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_services_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"commission_payments": {
                  Row: {
                    "amount_paise": number,"commission_id": string,"created_at": string,"id": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"commission_id": string,"created_at"?: string,"id"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"commission_id"?: string,"created_at"?: string,"id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "commission_payments_tenant_id_commission_id_fkey"
      columns: ["tenant_id","commission_id"]
isOneToOne: false
      referencedRelation: "commissions"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"commissions": {
                  Row: {
                    "created_at": string,"deal_id": string,"id": string,"membership_id": string,"paid_at": string | null,"paid_paise": number,"payable_paise": number,"plot_id": string | null,"status": string,"tenant_id": string,"total_paise": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deal_id": string,"id"?: string,"membership_id": string,"paid_at"?: string | null,"paid_paise"?: number,"payable_paise"?: number,"plot_id"?: string | null,"status"?: string,"tenant_id": string,"total_paise"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deal_id"?: string,"id"?: string,"membership_id"?: string,"paid_at"?: string | null,"paid_paise"?: number,"payable_paise"?: number,"plot_id"?: string | null,"status"?: string,"tenant_id"?: string,"total_paise"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "commissions_tenant_id_deal_id_fkey"
      columns: ["tenant_id","deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "commissions_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "commissions_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"lead_id": string,"tenant_id": string,"updated_at": string,"visit_id": string | null,"wording": string,"wording_version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"lead_id": string,"tenant_id": string,"updated_at"?: string,"visit_id"?: string | null,"wording": string,"wording_version": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"lead_id"?: string,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string | null,"wording"?: string,"wording_version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "consents_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"credit_ledger": {
                  Row: {
                    "actor_user_id": string | null,"care_job_id": string | null,"created_at": string,"delta": number,"id": string,"kind": string,"note": string,"payment_id": string | null,"plot_id": string | null,"tenant_id": string,"trade_id": string | null,"transfer_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_user_id"?: string | null,"care_job_id"?: string | null,"created_at"?: string,"delta": number,"id"?: string,"kind": string,"note"?: string,"payment_id"?: string | null,"plot_id"?: string | null,"tenant_id": string,"trade_id"?: string | null,"transfer_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "actor_user_id"?: string | null,"care_job_id"?: string | null,"created_at"?: string,"delta"?: number,"id"?: string,"kind"?: string,"note"?: string,"payment_id"?: string | null,"plot_id"?: string | null,"tenant_id"?: string,"trade_id"?: string | null,"transfer_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_ledger_tenant_id_care_job_id_fkey"
      columns: ["tenant_id","care_job_id"]
isOneToOne: false
      referencedRelation: "care_jobs"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "credit_ledger_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_tenant_id_payment_id_fkey"
      columns: ["tenant_id","payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "credit_ledger_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "credit_ledger_tenant_id_transfer_id_fkey"
      columns: ["tenant_id","transfer_id"]
isOneToOne: false
      referencedRelation: "bank_transfers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "credit_ledger_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_links": {
                  Row: {
                    "created_at": string,"deal_id": string | null,"id": string,"quote_id": string | null,"revoked_at": string | null,"tenant_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deal_id"?: string | null,"id"?: string,"quote_id"?: string | null,"revoked_at"?: string | null,"tenant_id": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"deal_id"?: string | null,"id"?: string,"quote_id"?: string | null,"revoked_at"?: string | null,"tenant_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_links_tenant_id_deal_id_fkey"
      columns: ["tenant_id","deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_links_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_links_tenant_id_quote_id_fkey"
      columns: ["tenant_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"deal_receipts": {
                  Row: {
                    "amount_paise": number,"created_at": string,"deal_id": string,"id": string,"received_on": string,"recorded_by_membership_id": string,"side": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"deal_id": string,"id"?: string,"received_on": string,"recorded_by_membership_id": string,"side": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"deal_id"?: string,"id"?: string,"received_on"?: string,"recorded_by_membership_id"?: string,"side"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deal_receipts_tenant_id_deal_id_fkey"
      columns: ["tenant_id","deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "deal_receipts_tenant_id_recorded_by_membership_id_fkey"
      columns: ["tenant_id","recorded_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"deal_terms": {
                  Row: {
                    "agent_change_reason": string | null,"agent_share_bps": number | null,"agent_share_kind": string,"buyer_brokerage_bps": number,"buyer_due_paise": number,"created_at": string,"deal_id": string,"seller_brokerage_bps": number,"seller_due_paise": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_change_reason"?: string | null,"agent_share_bps"?: number | null,"agent_share_kind": string,"buyer_brokerage_bps": number,"buyer_due_paise": number,"created_at"?: string,"deal_id": string,"seller_brokerage_bps": number,"seller_due_paise": number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agent_change_reason"?: string | null,"agent_share_bps"?: number | null,"agent_share_kind"?: string,"buyer_brokerage_bps"?: number,"buyer_due_paise"?: number,"created_at"?: string,"deal_id"?: string,"seller_brokerage_bps"?: number,"seller_due_paise"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deal_terms_tenant_id_deal_id_fkey"
      columns: ["tenant_id","deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"deals": {
                  Row: {
                    "created_at": string,"created_by_membership_id": string,"ended_at": string | null,"for_rent": boolean,"id": string,"lead_id": string,"plot_id": string,"price_paise": number,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by_membership_id": string,"ended_at"?: string | null,"for_rent"?: boolean,"id"?: string,"lead_id": string,"plot_id": string,"price_paise": number,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by_membership_id"?: string,"ended_at"?: string | null,"for_rent"?: boolean,"id"?: string,"lead_id"?: string,"plot_id"?: string,"price_paise"?: number,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deals_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "deals_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "deals_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"disputes": {
                  Row: {
                    "created_at": string,"id": string,"lead_id": string,"reason": string,"resolution": string | null,"resolved_at": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"lead_id": string,"reason": string,"resolution"?: string | null,"resolved_at"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"lead_id"?: string,"reason"?: string,"resolution"?: string | null,"resolved_at"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "disputes_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"enquiries": {
                  Row: {
                    "amount_paise": number | null,"consent": string,"created_at": string,"for_rent": boolean,"handled_at": string | null,"handled_by_membership_id": string | null,"id": string,"job_title": string,"kind": string,"lead_id": string | null,"location_id": string | null,"message": string,"name": string,"phone": string,"property_type": string | null,"status": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise"?: number | null,"consent": string,"created_at"?: string,"for_rent"?: boolean,"handled_at"?: string | null,"handled_by_membership_id"?: string | null,"id"?: string,"job_title"?: string,"kind": string,"lead_id"?: string | null,"location_id"?: string | null,"message"?: string,"name": string,"phone": string,"property_type"?: string | null,"status"?: string,"tenant_id": string
                  }
                  Update: {
                    "amount_paise"?: number | null,"consent"?: string,"created_at"?: string,"for_rent"?: boolean,"handled_at"?: string | null,"handled_by_membership_id"?: string | null,"id"?: string,"job_title"?: string,"kind"?: string,"lead_id"?: string | null,"location_id"?: string | null,"message"?: string,"name"?: string,"phone"?: string,"property_type"?: string | null,"status"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiries_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enquiries_tenant_id_handled_by_membership_id_fkey"
      columns: ["tenant_id","handled_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "enquiries_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"gst_states": {
                  Row: {
                    "code": string,"created_at": string,"name_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"name_en": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"name_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"integrations": {
                  Row: {
                    "config": NonNullable<Json>,"hints": NonNullable<Json>,"is_active": boolean,"kind": string,"provider": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"hints"?: NonNullable<Json>,"is_active"?: boolean,"kind": string,"provider": string,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"hints"?: NonNullable<Json>,"is_active"?: boolean,"kind"?: string,"provider"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"created_by": string,"display_name": string,"email": string | null,"expires_at": string,"id": string,"phone": string | null,"revoked_at": string | null,"role": Database["public"]['Enums']["membership_role"],"tenant_id": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"created_by": string,"display_name": string,"email"?: string | null,"expires_at"?: string,"id"?: string,"phone"?: string | null,"revoked_at"?: string | null,"role": Database["public"]['Enums']["membership_role"],"tenant_id": string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"created_by"?: string,"display_name"?: string,"email"?: string | null,"expires_at"?: string,"id"?: string,"phone"?: string | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["membership_role"],"tenant_id"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_counters": {
                  Row: {
                    "created_at": string,"last_no": number,"updated_at": string,"year": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_no"?: number,"updated_at"?: string,"year": string
                  }
                  Update: {
                    "created_at"?: string,"last_no"?: number,"updated_at"?: string,"year"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invoices": {
                  Row: {
                    "buyer": NonNullable<Json>,"cgst_paise": number,"created_at": string,"credits": number,"gst_bps": number,"id": string,"igst_paise": number,"issued_on": string,"number": string,"payment_id": string,"sac": string,"seller": NonNullable<Json>,"sgst_paise": number,"taxable_paise": number,"tenant_id": string,"total_paise": number,"unit_price_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer": NonNullable<Json>,"cgst_paise": number,"created_at"?: string,"credits": number,"gst_bps": number,"id"?: string,"igst_paise": number,"issued_on": string,"number": string,"payment_id": string,"sac": string,"seller": NonNullable<Json>,"sgst_paise": number,"taxable_paise": number,"tenant_id": string,"total_paise": number,"unit_price_paise": number,"updated_at"?: string
                  }
                  Update: {
                    "buyer"?: NonNullable<Json>,"cgst_paise"?: number,"created_at"?: string,"credits"?: number,"gst_bps"?: number,"id"?: string,"igst_paise"?: number,"issued_on"?: string,"number"?: string,"payment_id"?: string,"sac"?: string,"seller"?: NonNullable<Json>,"sgst_paise"?: number,"taxable_paise"?: number,"tenant_id"?: string,"total_paise"?: number,"unit_price_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_tenant_id_payment_id_fkey"
      columns: ["tenant_id","payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"land_units": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"is_active": boolean,"is_default": boolean,"location_id": string,"name_en": string,"name_hi": string,"sort_order": number,"sqm_factor": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"location_id": string,"name_en": string,"name_hi"?: string,"sort_order"?: number,"sqm_factor": number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"location_id"?: string,"name_en"?: string,"name_hi"?: string,"sort_order"?: number,"sqm_factor"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "land_units_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_contacts": {
                  Row: {
                    "created_at": string,"lead_id": string,"phone": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"lead_id": string,"phone": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"lead_id"?: string,"phone"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_contacts_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"lead_events": {
                  Row: {
                    "actor_membership_id": string | null,"created_at": string,"detail": NonNullable<Json>,"id": string,"kind": string,"lead_id": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_membership_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"kind": string,"lead_id": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "actor_membership_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: string,"kind"?: string,"lead_id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_events_tenant_id_actor_membership_id_fkey"
      columns: ["tenant_id","actor_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "lead_events_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "assigned_at": string | null,"brought_by_membership_id": string | null,"claim_expires_at": string | null,"created_at": string,"erased_at": string | null,"id": string,"interest_location_id": string | null,"interest_plot_id": string | null,"lang": string | null,"lapsed_at": string | null,"last_activity_at": string,"linked_lead_id": string | null,"lives_outside_state": boolean | null,"messages_stopped_at": string | null,"name": string,"next_follow_up_at": string | null,"note": string,"owner_membership_id": string | null,"phone_last3": string,"source": Database["public"]['Enums']["lead_source"],"stage": Database["public"]['Enums']["lead_stage"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string | null,"brought_by_membership_id"?: string | null,"claim_expires_at"?: string | null,"created_at"?: string,"erased_at"?: string | null,"id"?: string,"interest_location_id"?: string | null,"interest_plot_id"?: string | null,"lang"?: string | null,"lapsed_at"?: string | null,"last_activity_at"?: string,"linked_lead_id"?: string | null,"lives_outside_state"?: boolean | null,"messages_stopped_at"?: string | null,"name": string,"next_follow_up_at"?: string | null,"note"?: string,"owner_membership_id"?: string | null,"phone_last3"?: string,"source": Database["public"]['Enums']["lead_source"],"stage"?: Database["public"]['Enums']["lead_stage"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_at"?: string | null,"brought_by_membership_id"?: string | null,"claim_expires_at"?: string | null,"created_at"?: string,"erased_at"?: string | null,"id"?: string,"interest_location_id"?: string | null,"interest_plot_id"?: string | null,"lang"?: string | null,"lapsed_at"?: string | null,"last_activity_at"?: string,"linked_lead_id"?: string | null,"lives_outside_state"?: boolean | null,"messages_stopped_at"?: string | null,"name"?: string,"next_follow_up_at"?: string | null,"note"?: string,"owner_membership_id"?: string | null,"phone_last3"?: string,"source"?: Database["public"]['Enums']["lead_source"],"stage"?: Database["public"]['Enums']["lead_stage"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_interest_location_id_fkey"
      columns: ["interest_location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_tenant_id_brought_by_membership_id_fkey"
      columns: ["tenant_id","brought_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "leads_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_tenant_id_interest_plot_id_fkey"
      columns: ["tenant_id","interest_plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "leads_tenant_id_linked_lead_id_fkey"
      columns: ["tenant_id","linked_lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "leads_tenant_id_owner_membership_id_fkey"
      columns: ["tenant_id","owner_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"listing_periods": {
                  Row: {
                    "created_at": string,"ended_at": string | null,"ends_at": string,"id": string,"lat": number | null,"ledger_id": string,"lng": number | null,"location_id": string,"plot_id": string,"size_sqm": number,"starts_at": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_at"?: string | null,"ends_at": string,"id"?: string,"lat"?: number | null,"ledger_id": string,"lng"?: number | null,"location_id": string,"plot_id": string,"size_sqm": number,"starts_at": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"ended_at"?: string | null,"ends_at"?: string,"id"?: string,"lat"?: number | null,"ledger_id"?: string,"lng"?: number | null,"location_id"?: string,"plot_id"?: string,"size_sqm"?: number,"starts_at"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_periods_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_periods_tenant_id_ledger_id_fkey"
      columns: ["tenant_id","ledger_id"]
isOneToOne: false
      referencedRelation: "credit_ledger"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "listing_periods_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"location_redirects": {
                  Row: {
                    "area_slug": string,"city_slug": string,"created_at": string,"id": string,"to_location_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_slug"?: string,"city_slug": string,"created_at"?: string,"id"?: string,"to_location_id": string,"updated_at"?: string
                  }
                  Update: {
                    "area_slug"?: string,"city_slug"?: string,"created_at"?: string,"id"?: string,"to_location_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "location_redirects_to_location_id_fkey"
      columns: ["to_location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "approval": Database["public"]['Enums']["location_approval"],"center_lat": number | null,"center_lng": number | null,"created_at": string,"currency": string | null,"id": string,"is_active": boolean,"level": Database["public"]['Enums']["location_level"],"merged_into_id": string | null,"name_en": string,"name_hi": string,"parent_id": string | null,"phone_pattern": string | null,"phone_prefix": string | null,"requested_by_tenant_id": string | null,"slug": string,"sort_order": number,"time_zone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approval"?: Database["public"]['Enums']["location_approval"],"center_lat"?: number | null,"center_lng"?: number | null,"created_at"?: string,"currency"?: string | null,"id"?: string,"is_active"?: boolean,"level": Database["public"]['Enums']["location_level"],"merged_into_id"?: string | null,"name_en": string,"name_hi"?: string,"parent_id"?: string | null,"phone_pattern"?: string | null,"phone_prefix"?: string | null,"requested_by_tenant_id"?: string | null,"slug": string,"sort_order"?: number,"time_zone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "approval"?: Database["public"]['Enums']["location_approval"],"center_lat"?: number | null,"center_lng"?: number | null,"created_at"?: string,"currency"?: string | null,"id"?: string,"is_active"?: boolean,"level"?: Database["public"]['Enums']["location_level"],"merged_into_id"?: string | null,"name_en"?: string,"name_hi"?: string,"parent_id"?: string | null,"phone_pattern"?: string | null,"phone_prefix"?: string | null,"requested_by_tenant_id"?: string | null,"slug"?: string,"sort_order"?: number,"time_zone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_merged_into_id_fkey"
      columns: ["merged_into_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_requested_by_tenant_id_fkey"
      columns: ["requested_by_tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"login_email_codes": {
                  Row: {
                    "code_hash": string,"created_at": string,"email": string,"expires_at": string,"tries": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"email": string,"expires_at": string,"tries"?: number,"user_id": string
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"tries"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"membership_locations": {
                  Row: {
                    "created_at": string,"location_id": string,"membership_id": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"location_id": string,"membership_id": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"location_id"?: string,"membership_id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membership_locations_tenant_id_location_id_fkey"
      columns: ["tenant_id","location_id"]
isOneToOne: false
      referencedRelation: "tenant_locations"
      referencedColumns: ["tenant_id","location_id"]
    },{
      foreignKeyName: "membership_locations_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "created_at": string,"display_name": string,"email": string | null,"id": string,"lang": string | null,"phone": string | null,"role": Database["public"]['Enums']["membership_role"],"status": Database["public"]['Enums']["membership_status"],"tenant_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"email"?: string | null,"id"?: string,"lang"?: string | null,"phone"?: string | null,"role": Database["public"]['Enums']["membership_role"],"status"?: Database["public"]['Enums']["membership_status"],"tenant_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"email"?: string | null,"id"?: string,"lang"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["membership_role"],"status"?: Database["public"]['Enums']["membership_status"],"tenant_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"message_outbox": {
                  Row: {
                    "about_at": string | null,"alert_id": string | null,"attempts": number,"channel": string,"claimed_at": string | null,"created_at": string,"dedupe_key": string,"error_code": string | null,"expires_at": string,"handled_at": string | null,"id": string,"kind": string,"lead_id": string | null,"provider_id": string | null,"send_after": string,"status": string,"subscription_id": string | null,"tenant_id": string,"updated_at": string,"visit_id": string | null,"visit_moves": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about_at"?: string | null,"alert_id"?: string | null,"attempts"?: number,"channel": string,"claimed_at"?: string | null,"created_at"?: string,"dedupe_key": string,"error_code"?: string | null,"expires_at": string,"handled_at"?: string | null,"id"?: string,"kind": string,"lead_id"?: string | null,"provider_id"?: string | null,"send_after"?: string,"status"?: string,"subscription_id"?: string | null,"tenant_id": string,"updated_at"?: string,"visit_id"?: string | null,"visit_moves"?: number | null
                  }
                  Update: {
                    "about_at"?: string | null,"alert_id"?: string | null,"attempts"?: number,"channel"?: string,"claimed_at"?: string | null,"created_at"?: string,"dedupe_key"?: string,"error_code"?: string | null,"expires_at"?: string,"handled_at"?: string | null,"id"?: string,"kind"?: string,"lead_id"?: string | null,"provider_id"?: string | null,"send_after"?: string,"status"?: string,"subscription_id"?: string | null,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string | null,"visit_moves"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_outbox_alert_id_fkey"
      columns: ["alert_id"]
isOneToOne: false
      referencedRelation: "alerts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_outbox_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "push_subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_outbox_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "message_outbox_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "message_outbox_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"offerings": {
                  Row: {
                    "created_at": string,"detail": string,"id": string,"is_active": boolean,"name": string,"price_paise": number | null,"price_unit": string,"tenant_id": string,"trade_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string,"id"?: string,"is_active"?: boolean,"name": string,"price_paise"?: number | null,"price_unit"?: string,"tenant_id": string,"trade_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"price_paise"?: number | null,"price_unit"?: string,"tenant_id"?: string,"trade_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offerings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offerings_tenant_id_trade_id_fkey"
      columns: ["tenant_id","trade_id"]
isOneToOne: false
      referencedRelation: "tenant_trades"
      referencedColumns: ["tenant_id","trade_id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "buyer": NonNullable<Json>,"cgst_paise": number,"created_at": string,"created_by_membership_id": string,"credits": number,"gst_bps": number,"id": string,"igst_paise": number,"last_problem": string | null,"order_id": string | null,"paid_at": string | null,"provider_payment_id": string | null,"seller": Json | null,"sgst_paise": number,"status": string,"taxable_paise": number,"tenant_id": string,"total_paise": number,"unit_price_paise": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer": NonNullable<Json>,"cgst_paise"?: number,"created_at"?: string,"created_by_membership_id": string,"credits": number,"gst_bps": number,"id"?: string,"igst_paise"?: number,"last_problem"?: string | null,"order_id"?: string | null,"paid_at"?: string | null,"provider_payment_id"?: string | null,"seller"?: Json | null,"sgst_paise"?: number,"status"?: string,"taxable_paise": number,"tenant_id": string,"total_paise": number,"unit_price_paise": number,"updated_at"?: string
                  }
                  Update: {
                    "buyer"?: NonNullable<Json>,"cgst_paise"?: number,"created_at"?: string,"created_by_membership_id"?: string,"credits"?: number,"gst_bps"?: number,"id"?: string,"igst_paise"?: number,"last_problem"?: string | null,"order_id"?: string | null,"paid_at"?: string | null,"provider_payment_id"?: string | null,"seller"?: Json | null,"sgst_paise"?: number,"status"?: string,"taxable_paise"?: number,"tenant_id"?: string,"total_paise"?: number,"unit_price_paise"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_domains": {
                  Row: {
                    "broker_record": Json | null,"checked_at": string | null,"created_at": string,"error_code": string | null,"for_brokers": boolean,"hostname": string,"is_main": boolean,"records": NonNullable<Json>,"status": Database["public"]['Enums']["domain_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "broker_record"?: Json | null,"checked_at"?: string | null,"created_at"?: string,"error_code"?: string | null,"for_brokers"?: boolean,"hostname": string,"is_main"?: boolean,"records"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["domain_status"],"updated_at"?: string
                  }
                  Update: {
                    "broker_record"?: Json | null,"checked_at"?: string | null,"created_at"?: string,"error_code"?: string | null,"for_brokers"?: boolean,"hostname"?: string,"is_main"?: boolean,"records"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["domain_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_settings": {
                  Row: {
                    "created_at": string,"key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"plot_checks": {
                  Row: {
                    "checked_by": string,"checked_on": string,"created_at": string,"document_path": string | null,"id": string,"kind": string,"not_needed": boolean,"plot_id": string,"reference": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_by": string,"checked_on": string,"created_at"?: string,"document_path"?: string | null,"id"?: string,"kind": string,"not_needed"?: boolean,"plot_id": string,"reference"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "checked_by"?: string,"checked_on"?: string,"created_at"?: string,"document_path"?: string | null,"id"?: string,"kind"?: string,"not_needed"?: boolean,"plot_id"?: string,"reference"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plot_checks_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"plot_locations": {
                  Row: {
                    "created_at": string,"lat": number,"lng": number,"plot_id": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"lat": number,"lng": number,"plot_id": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"lat"?: number,"lng"?: number,"plot_id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plot_locations_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"plot_media": {
                  Row: {
                    "alt": string,"created_at": string,"id": string,"kind": string,"path": string,"plot_id": string,"sort_order": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"kind": string,"path": string,"plot_id": string,"sort_order"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"path"?: string,"plot_id"?: string,"sort_order"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plot_media_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"plot_private": {
                  Row: {
                    "created_at": string,"plot_id": string,"seller_agreement_path": string | null,"seller_agreement_signed": boolean,"seller_name": string | null,"seller_phone": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"plot_id": string,"seller_agreement_path"?: string | null,"seller_agreement_signed"?: boolean,"seller_name"?: string | null,"seller_phone"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"plot_id"?: string,"seller_agreement_path"?: string | null,"seller_agreement_signed"?: boolean,"seller_name"?: string | null,"seller_phone"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plot_private_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"plot_videos": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"kind": string,"plot_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"kind": string,"plot_id": string,"tenant_id": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"plot_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plot_videos_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"plots": {
                  Row: {
                    "approx_lat": number | null,"approx_lng": number | null,"asking_paise": number | null,"bathrooms": number | null,"bedrooms": number | null,"built_sqm": number | null,"code": string,"created_at": string,"created_by": string | null,"deposit_paise": number | null,"depth_m": number | null,"description": string,"developer": string | null,"facing": Database["public"]['Enums']["facing"] | null,"floor_no": number | null,"floors": number | null,"for_rent": boolean,"front_m": number | null,"furnishing": string | null,"id": string,"inside_municipal": boolean | null,"land_use": Database["public"]['Enums']["land_use"] | null,"launch_on": string | null,"location_id": string,"maintenance_paise": number | null,"min_months": number | null,"name": string | null,"parking": number | null,"possession_on": string | null,"price_paise": number | null,"price_to_paise": number | null,"project_id": string | null,"property_type": Database["public"]['Enums']["property_type"],"published_at": string | null,"rate_paise": number | null,"rera_not_needed_reason": string | null,"rera_project_number": string | null,"road_width_m": number | null,"size_entered": number,"size_sqm": number,"size_unit_id": string,"stage": Database["public"]['Enums']["project_stage"] | null,"status": Database["public"]['Enums']["plot_status"],"tenant_id": string,"unit_count": number | null,"unit_types": (Database["public"]['Enums']["property_type"])[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approx_lat"?: number | null,"approx_lng"?: number | null,"asking_paise"?: number | null,"bathrooms"?: number | null,"bedrooms"?: number | null,"built_sqm"?: number | null,"code": string,"created_at"?: string,"created_by"?: string | null,"deposit_paise"?: number | null,"depth_m"?: number | null,"description"?: string,"developer"?: string | null,"facing"?: Database["public"]['Enums']["facing"] | null,"floor_no"?: number | null,"floors"?: number | null,"for_rent"?: boolean,"front_m"?: number | null,"furnishing"?: string | null,"id"?: string,"inside_municipal"?: boolean | null,"land_use"?: Database["public"]['Enums']["land_use"] | null,"launch_on"?: string | null,"location_id": string,"maintenance_paise"?: number | null,"min_months"?: number | null,"name"?: string | null,"parking"?: number | null,"possession_on"?: string | null,"price_paise"?: number | null,"price_to_paise"?: number | null,"project_id"?: string | null,"property_type"?: Database["public"]['Enums']["property_type"],"published_at"?: string | null,"rate_paise"?: number | null,"rera_not_needed_reason"?: string | null,"rera_project_number"?: string | null,"road_width_m"?: number | null,"size_entered": number,"size_sqm": number,"size_unit_id": string,"stage"?: Database["public"]['Enums']["project_stage"] | null,"status"?: Database["public"]['Enums']["plot_status"],"tenant_id": string,"unit_count"?: number | null,"unit_types"?: (Database["public"]['Enums']["property_type"])[],"updated_at"?: string
                  }
                  Update: {
                    "approx_lat"?: number | null,"approx_lng"?: number | null,"asking_paise"?: number | null,"bathrooms"?: number | null,"bedrooms"?: number | null,"built_sqm"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"deposit_paise"?: number | null,"depth_m"?: number | null,"description"?: string,"developer"?: string | null,"facing"?: Database["public"]['Enums']["facing"] | null,"floor_no"?: number | null,"floors"?: number | null,"for_rent"?: boolean,"front_m"?: number | null,"furnishing"?: string | null,"id"?: string,"inside_municipal"?: boolean | null,"land_use"?: Database["public"]['Enums']["land_use"] | null,"launch_on"?: string | null,"location_id"?: string,"maintenance_paise"?: number | null,"min_months"?: number | null,"name"?: string | null,"parking"?: number | null,"possession_on"?: string | null,"price_paise"?: number | null,"price_to_paise"?: number | null,"project_id"?: string | null,"property_type"?: Database["public"]['Enums']["property_type"],"published_at"?: string | null,"rate_paise"?: number | null,"rera_not_needed_reason"?: string | null,"rera_project_number"?: string | null,"road_width_m"?: number | null,"size_entered"?: number,"size_sqm"?: number,"size_unit_id"?: string,"stage"?: Database["public"]['Enums']["project_stage"] | null,"status"?: Database["public"]['Enums']["plot_status"],"tenant_id"?: string,"unit_count"?: number | null,"unit_types"?: (Database["public"]['Enums']["property_type"])[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plots_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plots_size_unit_id_fkey"
      columns: ["size_unit_id"]
isOneToOne: false
      referencedRelation: "land_units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plots_tenant_id_project_id_fkey"
      columns: ["tenant_id","project_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"privacy_requests": {
                  Row: {
                    "answer": string,"created_at": string,"due_at": string,"handled_at": string | null,"handled_by_membership_id": string | null,"id": string,"kind": string,"message": string,"name": string | null,"phone": string | null,"status": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string,"created_at"?: string,"due_at"?: string,"handled_at"?: string | null,"handled_by_membership_id"?: string | null,"id"?: string,"kind": string,"message"?: string,"name"?: string | null,"phone"?: string | null,"status"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "answer"?: string,"created_at"?: string,"due_at"?: string,"handled_at"?: string | null,"handled_by_membership_id"?: string | null,"id"?: string,"kind"?: string,"message"?: string,"name"?: string | null,"phone"?: string | null,"status"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "privacy_requests_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "privacy_requests_tenant_id_handled_by_membership_id_fkey"
      columns: ["tenant_id","handled_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"lang": string,"membership_id": string,"p256dh": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"lang"?: string,"membership_id": string,"p256dh": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"lang"?: string,"membership_id"?: string,"p256dh"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "accepted_text": string,"answered_at": string | null,"created_at": string,"created_by_membership_id": string,"customer_name": string,"done_at": string | null,"enquiry_id": string | null,"erased_at": string | null,"flagged": boolean,"gst_bps": number,"gst_paise": number,"id": string,"items": NonNullable<Json>,"number": number,"phone": string | null,"place": string,"replaces_id": string | null,"sent_at": string | null,"stages": NonNullable<Json>,"status": string,"subtotal_paise": number,"tenant_id": string,"terms": string,"title": string,"total_paise": number,"updated_at": string,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_text"?: string,"answered_at"?: string | null,"created_at"?: string,"created_by_membership_id": string,"customer_name": string,"done_at"?: string | null,"enquiry_id"?: string | null,"erased_at"?: string | null,"flagged"?: boolean,"gst_bps"?: number,"gst_paise": number,"id"?: string,"items": NonNullable<Json>,"number": number,"phone"?: string | null,"place"?: string,"replaces_id"?: string | null,"sent_at"?: string | null,"stages"?: NonNullable<Json>,"status"?: string,"subtotal_paise": number,"tenant_id": string,"terms"?: string,"title": string,"total_paise": number,"updated_at"?: string,"valid_until": string
                  }
                  Update: {
                    "accepted_text"?: string,"answered_at"?: string | null,"created_at"?: string,"created_by_membership_id"?: string,"customer_name"?: string,"done_at"?: string | null,"enquiry_id"?: string | null,"erased_at"?: string | null,"flagged"?: boolean,"gst_bps"?: number,"gst_paise"?: number,"id"?: string,"items"?: NonNullable<Json>,"number"?: number,"phone"?: string | null,"place"?: string,"replaces_id"?: string | null,"sent_at"?: string | null,"stages"?: NonNullable<Json>,"status"?: string,"subtotal_paise"?: number,"tenant_id"?: string,"terms"?: string,"title"?: string,"total_paise"?: number,"updated_at"?: string,"valid_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_enquiry_id_fkey"
      columns: ["enquiry_id"]
isOneToOne: false
      referencedRelation: "enquiries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "quotes_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_tenant_id_replaces_id_fkey"
      columns: ["tenant_id","replaces_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "asked_at": string | null,"asked_text": string,"body": string,"care_client_id": string | null,"consent": string,"created_at": string,"deal_id": string | null,"hidden_at": string | null,"hidden_reason": string,"id": string,"phone": string,"quote_id": string | null,"replied_at": string | null,"reply": string,"shown_name": string,"stars": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asked_at"?: string | null,"asked_text"?: string,"body"?: string,"care_client_id"?: string | null,"consent": string,"created_at"?: string,"deal_id"?: string | null,"hidden_at"?: string | null,"hidden_reason"?: string,"id"?: string,"phone": string,"quote_id"?: string | null,"replied_at"?: string | null,"reply"?: string,"shown_name": string,"stars": number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "asked_at"?: string | null,"asked_text"?: string,"body"?: string,"care_client_id"?: string | null,"consent"?: string,"created_at"?: string,"deal_id"?: string | null,"hidden_at"?: string | null,"hidden_reason"?: string,"id"?: string,"phone"?: string,"quote_id"?: string | null,"replied_at"?: string | null,"reply"?: string,"shown_name"?: string,"stars"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_tenant_id_care_client_id_fkey"
      columns: ["tenant_id","care_client_id"]
isOneToOne: false
      referencedRelation: "care_clients"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_tenant_id_deal_id_fkey"
      columns: ["tenant_id","deal_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_tenant_id_quote_id_fkey"
      columns: ["tenant_id","quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"site_items": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"kind": string,"permitted_at": string | null,"place": string,"tenant_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"kind": string,"permitted_at"?: string | null,"place"?: string,"tenant_id": string,"title": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"permitted_at"?: string | null,"place"?: string,"tenant_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_items_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"state_rules": {
                  Row: {
                    "buyer_scope": string,"created_at": string,"effective_from": string | null,"effective_to": string | null,"id": string,"internal_note": string,"is_active": boolean,"land_uses": (Database["public"]['Enums']["land_use"])[],"last_checked": string | null,"location_id": string,"max_sqm": number | null,"municipal": string,"rule_type": string,"source_url": string | null,"updated_at": string,"wording": string,"wording_en": string,"wording_hi": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_scope"?: string,"created_at"?: string,"effective_from"?: string | null,"effective_to"?: string | null,"id"?: string,"internal_note"?: string,"is_active"?: boolean,"land_uses"?: (Database["public"]['Enums']["land_use"])[],"last_checked"?: string | null,"location_id": string,"max_sqm"?: number | null,"municipal"?: string,"rule_type": string,"source_url"?: string | null,"updated_at"?: string,"wording": string,"wording_en"?: string,"wording_hi"?: string
                  }
                  Update: {
                    "buyer_scope"?: string,"created_at"?: string,"effective_from"?: string | null,"effective_to"?: string | null,"id"?: string,"internal_note"?: string,"is_active"?: boolean,"land_uses"?: (Database["public"]['Enums']["land_use"])[],"last_checked"?: string | null,"location_id"?: string,"max_sqm"?: number | null,"municipal"?: string,"rule_type"?: string,"source_url"?: string | null,"updated_at"?: string,"wording"?: string,"wording_en"?: string,"wording_hi"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "state_rules_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"support_grants": {
                  Row: {
                    "created_at": string,"expires_at": string,"granted_by_membership_id": string,"id": string,"reason": string,"revoked_at": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"granted_by_membership_id": string,"id"?: string,"reason": string,"revoked_at"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"granted_by_membership_id"?: string,"id"?: string,"reason"?: string,"revoked_at"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_grants_tenant_id_granted_by_membership_id_fkey"
      columns: ["tenant_id","granted_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"tenant_domains": {
                  Row: {
                    "checked_at": string | null,"created_at": string,"error_code": string | null,"hostname": string,"id": string,"is_primary": boolean,"kind": Database["public"]['Enums']["domain_kind"],"moved_to": string | null,"records": NonNullable<Json>,"status": Database["public"]['Enums']["domain_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string | null,"created_at"?: string,"error_code"?: string | null,"hostname": string,"id"?: string,"is_primary"?: boolean,"kind"?: Database["public"]['Enums']["domain_kind"],"moved_to"?: string | null,"records"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["domain_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "checked_at"?: string | null,"created_at"?: string,"error_code"?: string | null,"hostname"?: string,"id"?: string,"is_primary"?: boolean,"kind"?: Database["public"]['Enums']["domain_kind"],"moved_to"?: string | null,"records"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["domain_status"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_domains_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_locations": {
                  Row: {
                    "created_at": string,"is_default": boolean,"location_id": string,"sort_order": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_default"?: boolean,"location_id": string,"sort_order"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"is_default"?: boolean,"location_id"?: string,"sort_order"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_locations_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tenant_locations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_rates": {
                  Row: {
                    "agent_share_company_bps": number | null,"agent_share_own_bps": number,"buyer_brokerage_bps": number,"created_at": string,"rent_buyer_bps": number,"rent_seller_bps": number,"seller_brokerage_bps": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_share_company_bps"?: number | null,"agent_share_own_bps"?: number,"buyer_brokerage_bps"?: number,"created_at"?: string,"rent_buyer_bps"?: number,"rent_seller_bps"?: number,"seller_brokerage_bps"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agent_share_company_bps"?: number | null,"agent_share_own_bps"?: number,"buyer_brokerage_bps"?: number,"created_at"?: string,"rent_buyer_bps"?: number,"rent_seller_bps"?: number,"seller_brokerage_bps"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_rates_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_rera_registrations": {
                  Row: {
                    "created_at": string,"number": string,"state_id": string,"tenant_id": string,"updated_at": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"number": string,"state_id": string,"tenant_id": string,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"number"?: string,"state_id"?: string,"tenant_id"?: string,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_rera_registrations_state_id_fkey"
      columns: ["state_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tenant_rera_registrations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_settings": {
                  Row: {
                    "about": string,"address": string,"area_title_template": string,"buyer_reminders": boolean,"care_pay_note": string,"care_upi": string,"created_at": string,"headline_template": string,"home_title_template": string,"lead_claim_days": number,"legal_name": string,"max_leads_per_agent_day": number,"site_pages": (string)[],"social": NonNullable<Json>,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string,"address"?: string,"area_title_template"?: string,"buyer_reminders"?: boolean,"care_pay_note"?: string,"care_upi"?: string,"created_at"?: string,"headline_template"?: string,"home_title_template"?: string,"lead_claim_days"?: number,"legal_name"?: string,"max_leads_per_agent_day"?: number,"site_pages"?: (string)[],"social"?: NonNullable<Json>,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "about"?: string,"address"?: string,"area_title_template"?: string,"buyer_reminders"?: boolean,"care_pay_note"?: string,"care_upi"?: string,"created_at"?: string,"headline_template"?: string,"home_title_template"?: string,"lead_claim_days"?: number,"legal_name"?: string,"max_leads_per_agent_day"?: number,"site_pages"?: (string)[],"social"?: NonNullable<Json>,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_settings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_trades": {
                  Row: {
                    "created_at": string,"id": string,"shown": boolean,"tenant_id": string,"trade_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"shown"?: boolean,"tenant_id": string,"trade_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"shown"?: boolean,"tenant_id"?: string,"trade_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_trades_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tenant_trades_trade_id_fkey"
      columns: ["trade_id"]
isOneToOne: false
      referencedRelation: "trades"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_whatsapp": {
                  Row: {
                    "created_at": string,"display_phone": string,"is_active": boolean,"phone_number_id": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_phone": string,"is_active"?: boolean,"phone_number_id": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_phone"?: string,"is_active"?: boolean,"phone_number_id"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_whatsapp_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenants": {
                  Row: {
                    "accent": string,"billing_exempt": boolean,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"created_by": string | null,"head_land": string | null,"head_weather": string | null,"hero_land": string,"hero_model": string,"hero_paths": (string)[],"hero_plots": (string)[],"hero_weather": string,"icon_path": string | null,"id": string,"in_directory": boolean,"is_sample": boolean,"languages": (string)[],"last_plot_no": number,"logo_path": string | null,"name": string,"property_role": string | null,"scenery": Database["public"]['Enums']["scenery"],"show_name": boolean,"slug": string,"status": Database["public"]['Enums']["tenant_status"],"suspended_at": string | null,"suspended_reason": string | null,"tagline": string,"updated_at": string,"verified_checks": (string)[],"verified_on": string | null,"whatsapp_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accent"?: string,"billing_exempt"?: boolean,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"head_land"?: string | null,"head_weather"?: string | null,"hero_land"?: string,"hero_model"?: string,"hero_paths"?: (string)[],"hero_plots"?: (string)[],"hero_weather"?: string,"icon_path"?: string | null,"id"?: string,"in_directory"?: boolean,"is_sample"?: boolean,"languages"?: (string)[],"last_plot_no"?: number,"logo_path"?: string | null,"name": string,"property_role"?: string | null,"scenery"?: Database["public"]['Enums']["scenery"],"show_name"?: boolean,"slug": string,"status"?: Database["public"]['Enums']["tenant_status"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"tagline"?: string,"updated_at"?: string,"verified_checks"?: (string)[],"verified_on"?: string | null,"whatsapp_phone"?: string | null
                  }
                  Update: {
                    "accent"?: string,"billing_exempt"?: boolean,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"head_land"?: string | null,"head_weather"?: string | null,"hero_land"?: string,"hero_model"?: string,"hero_paths"?: (string)[],"hero_plots"?: (string)[],"hero_weather"?: string,"icon_path"?: string | null,"id"?: string,"in_directory"?: boolean,"is_sample"?: boolean,"languages"?: (string)[],"last_plot_no"?: number,"logo_path"?: string | null,"name"?: string,"property_role"?: string | null,"scenery"?: Database["public"]['Enums']["scenery"],"show_name"?: boolean,"slug"?: string,"status"?: Database["public"]['Enums']["tenant_status"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"tagline"?: string,"updated_at"?: string,"verified_checks"?: (string)[],"verified_on"?: string | null,"whatsapp_phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"trade_periods": {
                  Row: {
                    "created_at": string,"ends_at": string,"id": string,"ledger_id": string,"starts_at": string,"tenant_id": string,"trade_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_at": string,"id"?: string,"ledger_id": string,"starts_at": string,"tenant_id": string,"trade_id": string
                  }
                  Update: {
                    "created_at"?: string,"ends_at"?: string,"id"?: string,"ledger_id"?: string,"starts_at"?: string,"tenant_id"?: string,"trade_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "trade_periods_tenant_id_ledger_id_fkey"
      columns: ["tenant_id","ledger_id"]
isOneToOne: false
      referencedRelation: "credit_ledger"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "trade_periods_tenant_id_trade_id_fkey"
      columns: ["tenant_id","trade_id"]
isOneToOne: false
      referencedRelation: "tenant_trades"
      referencedColumns: ["tenant_id","trade_id"]
    }
                  ]
                },"trades": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name_en": string,"name_hi": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name_en": string,"name_hi"?: string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name_en"?: string,"name_hi"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"visit_confirmations": {
                  Row: {
                    "confirmed_at": string | null,"created_at": string,"expires_at": string,"flagged": boolean,"id": string,"issuer_device": string | null,"more_hashes": (string)[],"opened_at": string | null,"opened_device": string | null,"revoked_at": string | null,"shown_text": string | null,"snapshot": NonNullable<Json>,"tenant_id": string,"token_hash": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"created_at"?: string,"expires_at": string,"flagged"?: boolean,"id"?: string,"issuer_device"?: string | null,"more_hashes"?: (string)[],"opened_at"?: string | null,"opened_device"?: string | null,"revoked_at"?: string | null,"shown_text"?: string | null,"snapshot"?: NonNullable<Json>,"tenant_id": string,"token_hash": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"flagged"?: boolean,"id"?: string,"issuer_device"?: string | null,"more_hashes"?: (string)[],"opened_at"?: string | null,"opened_device"?: string | null,"revoked_at"?: string | null,"shown_text"?: string | null,"snapshot"?: NonNullable<Json>,"tenant_id"?: string,"token_hash"?: string,"updated_at"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_confirmations_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"visit_locations": {
                  Row: {
                    "accuracy_m": number,"created_at": string,"distance_m": number | null,"id": string,"kind": string,"lat": number,"lng": number,"membership_id": string,"plot_id": string | null,"recorded_at": string,"tenant_id": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m": number,"created_at"?: string,"distance_m"?: number | null,"id"?: string,"kind": string,"lat": number,"lng": number,"membership_id": string,"plot_id"?: string | null,"recorded_at"?: string,"tenant_id": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "accuracy_m"?: number,"created_at"?: string,"distance_m"?: number | null,"id"?: string,"kind"?: string,"lat"?: number,"lng"?: number,"membership_id"?: string,"plot_id"?: string | null,"recorded_at"?: string,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_locations_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visit_locations_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visit_locations_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"visit_plots": {
                  Row: {
                    "checked_in_at": string | null,"created_at": string,"override_reason": string | null,"plot_id": string,"position": number,"seen_before": boolean,"tenant_id": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_in_at"?: string | null,"created_at"?: string,"override_reason"?: string | null,"plot_id": string,"position": number,"seen_before"?: boolean,"tenant_id": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "checked_in_at"?: string | null,"created_at"?: string,"override_reason"?: string | null,"plot_id"?: string,"position"?: number,"seen_before"?: boolean,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_plots_tenant_id_plot_id_fkey"
      columns: ["tenant_id","plot_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visit_plots_tenant_id_visit_id_fkey"
      columns: ["tenant_id","visit_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"visit_slots": {
                  Row: {
                    "capacity": number,"created_at": string,"ends_at": string,"id": string,"is_active": boolean,"starts_at": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity": number,"created_at"?: string,"ends_at": string,"id"?: string,"is_active"?: boolean,"starts_at": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "capacity"?: number,"created_at"?: string,"ends_at"?: string,"id"?: string,"is_active"?: boolean,"starts_at"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_slots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"visits": {
                  Row: {
                    "agent_membership_id": string | null,"cancel_reason": string | null,"completed_at": string | null,"created_at": string,"created_by_membership_id": string | null,"id": string,"lead_id": string,"mode": Database["public"]['Enums']["visit_mode"],"moves": number,"slot_id": string,"started_at": string | null,"status": Database["public"]['Enums']["visit_status"],"tenant_id": string,"updated_at": string,"visit_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_membership_id"?: string | null,"cancel_reason"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by_membership_id"?: string | null,"id"?: string,"lead_id": string,"mode"?: Database["public"]['Enums']["visit_mode"],"moves"?: number,"slot_id": string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["visit_status"],"tenant_id": string,"updated_at"?: string,"visit_date": string
                  }
                  Update: {
                    "agent_membership_id"?: string | null,"cancel_reason"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by_membership_id"?: string | null,"id"?: string,"lead_id"?: string,"mode"?: Database["public"]['Enums']["visit_mode"],"moves"?: number,"slot_id"?: string,"started_at"?: string | null,"status"?: Database["public"]['Enums']["visit_status"],"tenant_id"?: string,"updated_at"?: string,"visit_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visits_tenant_id_agent_membership_id_fkey"
      columns: ["tenant_id","agent_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visits_tenant_id_created_by_membership_id_fkey"
      columns: ["tenant_id","created_by_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visits_tenant_id_lead_id_fkey"
      columns: ["tenant_id","lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "visits_tenant_id_slot_id_fkey"
      columns: ["tenant_id","slot_id"]
isOneToOne: false
      referencedRelation: "visit_slots"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"event_id": string,"handled_at": string | null,"kind": string,"order_id": string | null,"outcome": string,"provider_payment_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"handled_at"?: string | null,"kind": string,"order_id"?: string | null,"outcome": string,"provider_payment_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"handled_at"?: string | null,"kind"?: string,"order_id"?: string | null,"outcome"?: string,"provider_payment_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"works": {
                  Row: {
                    "created_at": string,"detail": string,"done_year": number | null,"id": string,"permitted_at": string,"photos": (string)[],"place": string,"tenant_id": string,"title": string,"trade_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string,"done_year"?: number | null,"id"?: string,"permitted_at": string,"photos": (string)[],"place"?: string,"tenant_id": string,"title": string,"trade_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string,"done_year"?: number | null,"id"?: string,"permitted_at"?: string,"photos"?: (string)[],"place"?: string,"tenant_id"?: string,"title"?: string,"trade_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "works_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "works_tenant_id_trade_id_fkey"
      columns: ["tenant_id","trade_id"]
isOneToOne: false
      referencedRelation: "tenant_trades"
      referencedColumns: ["tenant_id","trade_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_care_job":
{ Args: { "p_job": string,"p_said": string,"p_tenant": string }; Returns: undefined
                           },
"accept_invite":
{ Args: { "p_tenant": string,"p_token": string }; Returns: string
                           },
"active_integrations":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"add_care_cost":
{ Args: { "p_amount": number,"p_job": string,"p_name": string,"p_path": string,"p_tenant": string }; Returns: undefined
                           },
"add_care_paper":
{ Args: { "p_kind": string,"p_path": string,"p_property": string,"p_tenant": string }; Returns: undefined
                           },
"add_care_photo":
{ Args: { "p_job": string,"p_path": string,"p_spot": string,"p_tenant": string }; Returns: undefined
                           },
"add_care_property":
{ Args: { "p_area": string,"p_details": string,"p_label": string,"p_lat": number,"p_lng": number,"p_name": string,"p_phone": string,"p_tenant": string,"p_type": Database["public"]['Enums']["property_type"] }; Returns: string
                           },
"add_care_receipt":
{ Args: { "p_amount": number,"p_job": string,"p_method": string,"p_note": string,"p_on": string,"p_tenant": string }; Returns: undefined
                           },
"adjust_credits":
{ Args: { "p_delta": number,"p_note": string,"p_tenant": string }; Returns: undefined
                           },
"admin_reviews":
{ Args: Record<PropertyKey, never>; Returns: {
              "asked_text": string,"body": string,"created_at": string,"hidden_reason": string,"id": string,"reply": string,"shown_name": string,"stars": number,"tenant": string
            }[]
                           },
"admin_tenants":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_verification":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"answer_quote":
{ Args: { "p_tenant": string,"p_text": string,"p_token": string,"p_total": number,"p_user": string,"p_yes": boolean }; Returns: undefined
                           },
"answer_review":
{ Args: { "p_ask": string,"p_reply": string,"p_review": string,"p_tenant": string }; Returns: undefined
                           },
"answer_transfer":
{ Args: { "p_answer": string,"p_approve": boolean,"p_transfer": string }; Returns: undefined
                           },
"approve_area":
{ Args: { "p_location": string }; Returns: undefined
                           },
"ask_privacy":
{ Args: { "p_host": string,"p_kind": string,"p_message": string,"p_name": string,"p_phone": string,"p_tenant": string }; Returns: undefined
                           },
"assign_care_job":
{ Args: { "p_due": string,"p_job": string,"p_member": string,"p_tenant": string }; Returns: undefined
                           },
"assign_lead":
{ Args: { "p_lead": string,"p_member": string,"p_reason"?: string,"p_tenant": string }; Returns: undefined
                           },
"attach_order":
{ Args: { "p_order": string,"p_payment": string }; Returns: undefined
                           },
"bank_details":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"book_visit":
{ Args: { "p_consent": string,"p_date": string,"p_device": string,"p_host": string,"p_mode": Database["public"]['Enums']["visit_mode"],"p_name": string,"p_outside_state": boolean,"p_phone": string,"p_plots": (string)[],"p_shown_text": string,"p_slot": string,"p_staff_session": boolean,"p_tenant": string,"p_token_hash": string,"p_wording_version": string }; Returns: string
                           },
"buyer_cancel":
{ Args: { "p_tenant": string,"p_token": string }; Returns: undefined
                           },
"buyer_confirm":
{ Args: { "p_consent": string,"p_device": string,"p_shown_text": string,"p_staff_session": boolean,"p_tenant": string,"p_token": string,"p_wording_version": string }; Returns: string
                           },
"buyer_reschedule":
{ Args: { "p_date": string,"p_slot": string,"p_tenant": string,"p_token": string }; Returns: undefined
                           },
"buyer_seen_before":
{ Args: { "p_plots": (string)[],"p_tenant": string,"p_token": string }; Returns: string
                           },
"buyer_visit":
{ Args: { "p_device": string,"p_tenant": string,"p_token": string }; Returns: Json
                           },
"buyer_wrote":
{ Args: { "p_from_id": string,"p_phone": string,"p_wish": string }; Returns: undefined
                           },
"cancel_care_job":
{ Args: { "p_job": string,"p_reason": string,"p_tenant": string }; Returns: undefined
                           },
"cancel_deal":
{ Args: { "p_deal": string,"p_reason": string,"p_tenant": string }; Returns: undefined
                           },
"care_arrive":
{ Args: { "p_accuracy": number,"p_job": string,"p_lat": number,"p_lng": number,"p_tenant": string }; Returns: Json
                           },
"care_client_answer":
{ Args: { "p_id": string,"p_price": number,"p_tenant": string,"p_text": string,"p_token": string,"p_what": string,"p_yes": boolean }; Returns: undefined
                           },
"care_client_file":
{ Args: { "p_file": string,"p_tenant": string,"p_token": string }; Returns: string
                           },
"care_client_page":
{ Args: { "p_tenant": string,"p_token": string }; Returns: Json
                           },
"care_client_sell":
{ Args: { "p_consent": string,"p_property": string,"p_tenant": string,"p_token": string }; Returns: undefined
                           },
"care_dues":
{ Args: { "p_tenant": string }; Returns: {
              "due_paise": number,"job_id": string
            }[]
                           },
"care_files_of":
{ Args: { "p_request": string,"p_tenant": string }; Returns: string[]
                           },
"care_place_reason":
{ Args: { "p_job": string,"p_reason": string,"p_tenant": string }; Returns: undefined
                           },
"certificate_host":
{ Args: { "p_host": string }; Returns: string
                           },
"check_in":
{ Args: { "p_accuracy": number,"p_lat": number,"p_lng": number,"p_plot": string,"p_tenant": string,"p_visit": string }; Returns: Json
                           },
"check_own_email":
{ Args: { "p_hash": string,"p_user": string }; Returns: string
                           },
"claim_domain":
{ Args: { "p_host": string,"p_tenant": string }; Returns: undefined
                           },
"claim_messages":
{ Args: { "p_channels": (string)[],"p_limit": number }; Returns: Json
                           },
"claim_platform_domain":
{ Args: { "p_host": string }; Returns: undefined
                           },
"close_care_links":
{ Args: { "p_client": string,"p_tenant": string }; Returns: undefined
                           },
"close_enquiry":
{ Args: { "p_enquiry": string,"p_tenant": string }; Returns: undefined
                           },
"close_privacy":
{ Args: { "p_answer": string,"p_request": string,"p_status": string,"p_tenant": string }; Returns: undefined
                           },
"close_report":
{ Args: { "p_answer": string,"p_report": string }; Returns: undefined
                           },
"close_visit":
{ Args: { "p_reason": string,"p_status": Database["public"]['Enums']["visit_status"],"p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"complete_visit":
{ Args: { "p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"create_deal":
{ Args: { "p_agent"?: string,"p_lead": string,"p_plot": string,"p_price_paise": number,"p_reason"?: string,"p_tenant": string }; Returns: string
                           },
"create_invite":
{ Args: { "p_email"?: string,"p_name": string,"p_phone": string,"p_role": Database["public"]['Enums']["membership_role"],"p_tenant": string,"p_token_hash": string }; Returns: string
                           },
"create_tenant":
{ Args: { "p_accent": string,"p_base_host": string,"p_contact": string,"p_lang": string,"p_name": string,"p_person": string,"p_role"?: string,"p_slug": string,"p_terms": string,"p_trades"?: (string)[],"p_user": string }; Returns: string
                           },
"create_visit":
{ Args: { "p_date": string,"p_lead": string,"p_mode": Database["public"]['Enums']["visit_mode"],"p_plots": (string)[],"p_slot": string,"p_tenant": string }; Returns: string
                           },
"credits_left":
{ Args: { "p_tenant": string }; Returns: number
                           },
"drop_push":
{ Args: { "p_endpoint": string,"p_tenant": string }; Returns: undefined
                           },
"end_tenancy":
{ Args: { "p_deal": string,"p_tenant": string }; Returns: undefined
                           },
"enquiry_to_lead":
{ Args: { "p_area": string,"p_enquiry": string,"p_tenant": string }; Returns: Json
                           },
"erase_buyer":
{ Args: { "p_request": string,"p_tenant": string }; Returns: boolean
                           },
"export_buyer":
{ Args: { "p_request": string,"p_tenant": string }; Returns: Json
                           },
"extend_claim":
{ Args: { "p_days": number,"p_lead": string,"p_tenant": string }; Returns: undefined
                           },
"finish_address_move":
{ Args: { "p_host": string,"p_tenant": string }; Returns: undefined
                           },
"finish_message":
{ Args: { "p_error": string,"p_message": string,"p_outcome": string,"p_provider_id": string }; Returns: undefined
                           },
"finish_own_email":
{ Args: { "p_user": string }; Returns: undefined
                           },
"forget_push":
{ Args: { "p_subscription": string }; Returns: undefined
                           },
"grant_support":
{ Args: { "p_hours": number,"p_reason": string,"p_tenant": string }; Returns: undefined
                           },
"hide_review":
{ Args: { "p_reason": string,"p_review": string }; Returns: undefined
                           },
"hide_trade":
{ Args: { "p_tenant": string,"p_trade": string }; Returns: undefined
                           },
"import_locations":
{ Args: { "p_commit": boolean,"p_country": string,"p_rows": Json }; Returns: Json
                           },
"integration_secret":
{ Args: { "p_kind": string }; Returns: Json
                           },
"issue_care_link":
{ Args: { "p_client": string,"p_hash": string,"p_tenant": string }; Returns: string
                           },
"issue_review_link":
{ Args: { "p_deal": string,"p_hash": string,"p_tenant": string }; Returns: string
                           },
"issue_visit_link":
{ Args: { "p_device": string,"p_tenant": string,"p_token_hash": string,"p_visit": string }; Returns: undefined
                           },
"link_leads":
{ Args: { "p_lead": string,"p_other_phone": string,"p_reason": string,"p_tenant": string }; Returns: string
                           },
"log_export":
{ Args: { "p_tenant": string }; Returns: undefined
                           },
"make_domain_primary":
{ Args: { "p_host": string,"p_tenant": string }; Returns: undefined
                           },
"make_platform_main":
{ Args: { "p_host": string }; Returns: undefined
                           },
"may_receive_code":
{ Args: { "p_phone": string,"p_tenant": string }; Returns: boolean
                           },
"may_receive_email_code":
{ Args: { "p_email": string,"p_tenant": string }; Returns: boolean
                           },
"merge_location":
{ Args: { "p_from": string,"p_to": string }; Returns: undefined
                           },
"message_link":
{ Args: { "p_message": string,"p_token_hash": string }; Returns: boolean
                           },
"message_status":
{ Args: { "p_error": string,"p_from_id": string,"p_message": string,"p_provider_id": string,"p_status": string }; Returns: undefined
                           },
"money_summary":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"move_care_plan":
{ Args: { "p_plan": string,"p_said": string,"p_tenant": string,"p_to": string }; Returns: undefined
                           },
"move_lead":
{ Args: { "p_lead": string,"p_stage": Database["public"]['Enums']["lead_stage"],"p_tenant": string }; Returns: undefined
                           },
"move_quote":
{ Args: { "p_quote": string,"p_tenant": string,"p_to": string }; Returns: undefined
                           },
"my_tenants":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_visit":
{ Args: { "p_tenant": string,"p_token": string }; Returns: Json
                           },
"new_care_job":
{ Args: { "p_kind": string,"p_name": string,"p_note": string,"p_price": number,"p_property": string,"p_tenant": string,"p_words": string }; Returns: string
                           },
"open_dispute":
{ Args: { "p_lead": string,"p_reason": string,"p_tenant": string }; Returns: string
                           },
"override_check_in":
{ Args: { "p_plot": string,"p_reason": string,"p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"pay_commission":
{ Args: { "p_commission": string,"p_expected_paise": number,"p_tenant": string }; Returns: undefined
                           },
"payment_event":
{ Args: { "p_amount": number,"p_currency": string,"p_event": string,"p_kind": string,"p_order": string,"p_provider_payment": string }; Returns: string
                           },
"pending_areas":
{ Args: Record<PropertyKey, never>; Returns: {
              "city": string,"city_id": string,"created_at": string,"id": string,"name_en": string,"name_hi": string,"plots": number,"tenant": string
            }[]
                           },
"phone_formats":
{ Args: Record<PropertyKey, never>; Returns: {
              "pattern": string,"prefix": string
            }[]
                           },
"platform_identity":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"platform_look":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"platform_terms":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"plot_missing":
{ Args: { "p_plot": string,"p_tenant": string }; Returns: (string)[]
                           },
"prepare_address_move":
{ Args: { "p_tenant": string }; Returns: string
                           },
"public_brand_image":
{ Args: { "p_kind": string,"p_tenant": string }; Returns: string
                           },
"public_dealer_search":
{ Args: { "p_samples": boolean,"p_text": string }; Returns: Json
                           },
"public_directory":
{ Args: { "p_path": (string)[],"p_samples": boolean }; Returns: Json
                           },
"public_photo":
{ Args: { "p_photo": string,"p_tenant": string }; Returns: string
                           },
"public_plot":
{ Args: { "p_code": string,"p_tenant": string }; Returns: Json
                           },
"public_plots":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"public_professional_search":
{ Args: { "p_samples": boolean,"p_text": string,"p_trade": string }; Returns: Json
                           },
"public_professionals":
{ Args: { "p_path": (string)[],"p_samples": boolean,"p_trade": string }; Returns: Json
                           },
"public_redirect":
{ Args: { "p_area"?: string,"p_city": string }; Returns: Json
                           },
"public_site":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"public_slots":
{ Args: { "p_days"?: number,"p_tenant": string }; Returns: Json
                           },
"public_work_photo":
{ Args: { "p_no": number,"p_tenant": string,"p_work": string }; Returns: string
                           },
"publish_plot":
{ Args: { "p_other_land"?: boolean,"p_plot": string,"p_tenant": string }; Returns: undefined
                           },
"publish_quote":
{ Args: { "p_plot": string,"p_tenant": string }; Returns: Json
                           },
"publish_trade":
{ Args: { "p_tenant": string,"p_trade": string }; Returns: undefined
                           },
"quote_care_job":
{ Args: { "p_job": string,"p_price": number,"p_tenant": string,"p_words": string }; Returns: undefined
                           },
"quote_page":
{ Args: { "p_tenant": string,"p_token": string }; Returns: Json
                           },
"read_alert":
{ Args: { "p_alert": string,"p_tenant": string }; Returns: undefined
                           },
"record_plot_check":
{ Args: { "p_checked_on": string,"p_document": string,"p_kind": string,"p_plot": string,"p_reference": string,"p_tenant": string }; Returns: undefined
                           },
"record_receipt":
{ Args: { "p_amount_paise": number,"p_deal": string,"p_received_on": string,"p_side": string,"p_tenant": string }; Returns: undefined
                           },
"refuse_password_login":
{ Args: { "event": Json }; Returns: Json
                           },
"register_lead":
{ Args: { "p_area"?: string,"p_name": string,"p_note"?: string,"p_phone": string,"p_plot"?: string,"p_source": Database["public"]['Enums']["lead_source"],"p_tenant": string }; Returns: Json
                           },
"remember_lang":
{ Args: { "p_lang": string,"p_tenant": string,"p_token": string }; Returns: undefined
                           },
"remove_care_cost":
{ Args: { "p_cost": string,"p_tenant": string }; Returns: string
                           },
"remove_care_photo":
{ Args: { "p_job": string,"p_photo": string,"p_tenant": string }; Returns: string
                           },
"remove_caretaker":
{ Args: { "p_caretaker": string,"p_tenant": string }; Returns: undefined
                           },
"remove_domain":
{ Args: { "p_host": string,"p_tenant": string }; Returns: undefined
                           },
"remove_platform_domain":
{ Args: { "p_host": string }; Returns: undefined
                           },
"renew_listing":
{ Args: { "p_plot": string,"p_tenant": string }; Returns: undefined
                           },
"renew_trade":
{ Args: { "p_tenant": string,"p_trade": string }; Returns: undefined
                           },
"reorder_locations":
{ Args: { "p_locations": (string)[],"p_tenant": string }; Returns: undefined
                           },
"report":
{ Args: { "p_days": number,"p_place"?: string,"p_tenant": string }; Returns: Json
                           },
"report_abuse":
{ Args: { "p_contact": string,"p_host": string,"p_kind": string,"p_message": string,"p_plot": string,"p_tenant": string }; Returns: undefined
                           },
"request_area":
{ Args: { "p_city": string,"p_name_en": string,"p_name_hi"?: string,"p_tenant": string }; Returns: Json
                           },
"request_care":
{ Args: { "p_area": string,"p_consent": string,"p_host": string,"p_label": string,"p_name": string,"p_note": string,"p_phone": string,"p_service": string,"p_tenant": string,"p_type": Database["public"]['Enums']["property_type"] }; Returns: undefined
                           },
"reschedule_visit":
{ Args: { "p_date": string,"p_plots": (string)[],"p_slot": string,"p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"resolve_dispute":
{ Args: { "p_dispute": string,"p_resolution": string,"p_tenant": string }; Returns: undefined
                           },
"resolve_host":
{ Args: { "p_host": string }; Returns: Json
                           },
"return_care_job":
{ Args: { "p_job": string,"p_note": string,"p_tenant": string }; Returns: undefined
                           },
"reveal_phone":
{ Args: { "p_lead": string,"p_reason": string,"p_tenant": string }; Returns: string
                           },
"review_page":
{ Args: { "p_tenant": string,"p_token": string }; Returns: Json
                           },
"revoke_invite":
{ Args: { "p_invite": string,"p_tenant": string }; Returns: undefined
                           },
"revoke_support":
{ Args: { "p_tenant": string }; Returns: undefined
                           },
"save_bank_details":
{ Args: { "p_account": string,"p_bank": string,"p_ifsc": string,"p_name": string,"p_note": string,"p_upi": string }; Returns: undefined
                           },
"save_billing_details":
{ Args: { "p_address": string,"p_gstin": string,"p_name": string,"p_state": string,"p_tenant": string }; Returns: undefined
                           },
"save_billing_settings":
{ Args: { "p_days": number,"p_free": number,"p_gst_bps": number,"p_prefix": string,"p_price": number,"p_seller": Json }; Returns: undefined
                           },
"save_business":
{ Args: { "p_role": string,"p_tenant": string,"p_trades": (string)[] }; Returns: undefined
                           },
"save_care_credits":
{ Args: { "p_care": number,"p_check": number,"p_work": number }; Returns: undefined
                           },
"save_care_plan":
{ Args: { "p_kind": string,"p_months": number,"p_name": string,"p_next": string,"p_plan": string,"p_price": number,"p_property": string,"p_tenant": string }; Returns: undefined
                           },
"save_care_property":
{ Args: { "p_area": string,"p_details": string,"p_label": string,"p_lat": number,"p_lng": number,"p_property": string,"p_tenant": string,"p_type": Database["public"]['Enums']["property_type"] }; Returns: undefined
                           },
"save_care_report":
{ Args: { "p_answers": Json,"p_job": string,"p_summary": string,"p_tenant": string }; Returns: undefined
                           },
"save_caretaker":
{ Args: { "p_caretaker": string,"p_id_seen": string,"p_name": string,"p_note": string,"p_phone": string,"p_tenant": string }; Returns: undefined
                           },
"save_integration":
{ Args: { "p_config": Json,"p_kind": string,"p_needed": (string)[],"p_provider": string,"p_secrets": Json }; Returns: undefined
                           },
"save_live_point":
{ Args: { "p_accuracy": number,"p_lat": number,"p_lng": number,"p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"save_platform_look":
{ Args: { "p_accent": string,"p_icon": string,"p_logo": string,"p_slides": (string)[] }; Returns: undefined
                           },
"save_platform_name":
{ Args: { "p_name": string }; Returns: undefined
                           },
"save_platform_scene":
{ Args: { "p_scene": Json }; Returns: undefined
                           },
"save_platform_tagline":
{ Args: { "p_show_name": boolean,"p_tagline": string }; Returns: undefined
                           },
"save_push":
{ Args: { "p_auth": string,"p_endpoint": string,"p_lang": string,"p_p256dh": string,"p_tenant": string }; Returns: undefined
                           },
"save_quote":
{ Args: { "p_enquiry": string,"p_gst_bps": number,"p_items": Json,"p_name": string,"p_phone": string,"p_place": string,"p_quote": string,"p_replaces": string,"p_stages": Json,"p_tenant": string,"p_terms": string,"p_title": string,"p_valid": string }; Returns: string
                           },
"save_review":
{ Args: { "p_body": string,"p_consent": string,"p_name": string,"p_stars": number,"p_tenant": string,"p_token": string,"p_user": string }; Returns: undefined
                           },
"save_trade":
{ Args: { "p_active": boolean,"p_name_en": string,"p_name_hi": string,"p_slug": string,"p_sort": number,"p_trade": string }; Returns: undefined
                           },
"save_trade_credits":
{ Args: { "p_credits": number }; Returns: undefined
                           },
"send_care_report":
{ Args: { "p_job": string,"p_tenant": string }; Returns: undefined
                           },
"send_enquiry":
{ Args: { "p_amount": number,"p_area": string,"p_consent": string,"p_host": string,"p_job": string,"p_kind": string,"p_message": string,"p_name": string,"p_phone": string,"p_rent"?: boolean,"p_tenant": string,"p_type": string }; Returns: undefined
                           },
"send_quote":
{ Args: { "p_hash": string,"p_quote": string,"p_tenant": string }; Returns: string
                           },
"send_visit_link":
{ Args: { "p_device": string,"p_tenant": string,"p_visit": string }; Returns: string
                           },
"set_address_problem":
{ Args: { "p_error": string,"p_host": string,"p_tenant": string }; Returns: undefined
                           },
"set_billing_exempt":
{ Args: { "p_exempt": boolean,"p_tenant": string }; Returns: undefined
                           },
"set_broker_domain":
{ Args: { "p_host": string,"p_on": boolean,"p_record": Json }; Returns: undefined
                           },
"set_deal_share":
{ Args: { "p_deal": string,"p_share_bps": number,"p_tenant": string }; Returns: undefined
                           },
"set_default_city":
{ Args: { "p_city": string,"p_tenant": string }; Returns: undefined
                           },
"set_domain_status":
{ Args: { "p_error": string,"p_host": string,"p_records": Json,"p_status": Database["public"]['Enums']["domain_status"],"p_tenant": string }; Returns: undefined
                           },
"set_integration":
{ Args: { "p_active": boolean,"p_kind": string }; Returns: undefined
                           },
"set_member_cities":
{ Args: { "p_cities": (string)[],"p_membership": string,"p_tenant": string }; Returns: undefined
                           },
"set_my_language":
{ Args: { "p_lang": string,"p_tenant": string }; Returns: undefined
                           },
"set_plan_caretaker":
{ Args: { "p_caretaker": string,"p_hours": string,"p_plan": string,"p_tenant": string }; Returns: undefined
                           },
"set_platform_domain_status":
{ Args: { "p_error": string,"p_host": string,"p_records": Json,"p_status": Database["public"]['Enums']["domain_status"] }; Returns: undefined
                           },
"set_plot_status":
{ Args: { "p_plot": string,"p_status": Database["public"]['Enums']["plot_status"],"p_tenant": string }; Returns: undefined
                           },
"set_whatsapp":
{ Args: { "p_active": boolean,"p_display": string,"p_from_id": string,"p_tenant": string }; Returns: undefined
                           },
"settle_event":
{ Args: { "p_event": string }; Returns: undefined
                           },
"settle_message":
{ Args: { "p_again": boolean,"p_message": string,"p_tenant": string }; Returns: undefined
                           },
"setup_progress":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"skip_plot_paper":
{ Args: { "p_kind": string,"p_plot": string,"p_tenant": string }; Returns: undefined
                           },
"start_care_job":
{ Args: { "p_job": string,"p_tenant": string }; Returns: undefined
                           },
"start_own_email":
{ Args: { "p_email": string,"p_hash": string,"p_user": string }; Returns: undefined
                           },
"start_payment":
{ Args: { "p_credits": number,"p_tenant": string }; Returns: Json
                           },
"start_visit":
{ Args: { "p_tenant": string,"p_visit": string }; Returns: undefined
                           },
"submit_care_job":
{ Args: { "p_job": string,"p_tenant": string }; Returns: undefined
                           },
"submit_transfer":
{ Args: { "p_amount": number,"p_credits": number,"p_proof": string,"p_reference": string,"p_tenant": string }; Returns: undefined
                           },
"support_view":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"suspend_tenant":
{ Args: { "p_reason": string,"p_suspend": boolean,"p_tenant": string }; Returns: undefined
                           },
"take_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_seconds": number }; Returns: boolean
                           },
"team_summary":
{ Args: { "p_tenant": string }; Returns: {
              "deals": number,"display_name": string,"late_follow_ups": number,"membership_id": string,"open_leads": number,"owed_paise": number,"status": Database["public"]['Enums']["membership_status"],"visits_30d": number
            }[]
                           },
"tenant_time_zone":
{ Args: { "p_tenant": string }; Returns: string
                           },
"test_push":
{ Args: { "p_tenant": string }; Returns: undefined
                           },
"trade_quote":
{ Args: { "p_tenant": string }; Returns: Json
                           },
"units_for_location":
{ Args: { "p_location": string }; Returns: {
              "code": string,"id": string,"is_default": boolean,"name_en": string,"name_hi": string,"sqm_factor": number
            }[]
                           },
"update_lead":
{ Args: { "p_follow_up": string,"p_lead": string,"p_note": string,"p_stage": Database["public"]['Enums']["lead_stage"],"p_tenant": string }; Returns: undefined
                           },
"update_member":
{ Args: { "p_membership": string,"p_role": Database["public"]['Enums']["membership_role"],"p_status": Database["public"]['Enums']["membership_status"],"p_tenant": string }; Returns: undefined
                           },
"verify_tenant":
{ Args: { "p_checks": (string)[],"p_tenant": string }; Returns: undefined
                           }
          }
          Enums: {
            "domain_kind": "preview"|"custom","domain_status": "waiting_dns"|"verified"|"live"|"error","facing": "north"|"north_east"|"east"|"south_east"|"south"|"south_west"|"west"|"north_west","land_use": "residential"|"agricultural"|"horticultural"|"commercial"|"industrial"|"mixed","lead_source": "agent"|"website"|"walk_in"|"phone","lead_stage": "new"|"contacted"|"visit_planned"|"visited"|"negotiating"|"won"|"lost","location_approval": "approved"|"pending"|"merged","location_level": "country"|"state"|"district"|"city"|"area","membership_role": "owner"|"manager"|"agent","membership_status": "active"|"disabled","plot_status": "draft"|"published"|"paused"|"sold"|"archived","project_stage": "coming_soon"|"new_launch"|"under_construction"|"ready","property_type": "plot"|"house"|"villa"|"floor"|"apartment"|"farmhouse"|"shop"|"office"|"warehouse"|"project","scenery": "hills"|"plains"|"city"|"photo","tenant_status": "onboarding"|"active"|"suspended","visit_mode": "on_site"|"video","visit_status": "requested"|"awaiting_buyer"|"confirmed"|"started"|"checked_in"|"completed"|"cancelled"|"no_show"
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
  "public": {
          Enums: {
            "domain_kind": ["preview", "custom"],"domain_status": ["waiting_dns", "verified", "live", "error"],"facing": ["north", "north_east", "east", "south_east", "south", "south_west", "west", "north_west"],"land_use": ["residential", "agricultural", "horticultural", "commercial", "industrial", "mixed"],"lead_source": ["agent", "website", "walk_in", "phone"],"lead_stage": ["new", "contacted", "visit_planned", "visited", "negotiating", "won", "lost"],"location_approval": ["approved", "pending", "merged"],"location_level": ["country", "state", "district", "city", "area"],"membership_role": ["owner", "manager", "agent"],"membership_status": ["active", "disabled"],"plot_status": ["draft", "published", "paused", "sold", "archived"],"project_stage": ["coming_soon", "new_launch", "under_construction", "ready"],"property_type": ["plot", "house", "villa", "floor", "apartment", "farmhouse", "shop", "office", "warehouse", "project"],"scenery": ["hills", "plains", "city", "photo"],"tenant_status": ["onboarding", "active", "suspended"],"visit_mode": ["on_site", "video"],"visit_status": ["requested", "awaiting_buyer", "confirmed", "started", "checked_in", "completed", "cancelled", "no_show"]
          }
        }
} as const
