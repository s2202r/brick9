
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_log": {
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
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"created_by": string,"display_name": string,"expires_at": string,"id": string,"phone": string,"revoked_at": string | null,"role": Database["public"]['Enums']["membership_role"],"tenant_id": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"created_by": string,"display_name": string,"expires_at"?: string,"id"?: string,"phone": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["membership_role"],"tenant_id": string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"created_by"?: string,"display_name"?: string,"expires_at"?: string,"id"?: string,"phone"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["membership_role"],"tenant_id"?: string,"token_hash"?: string,"updated_at"?: string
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
                    "brought_by_membership_id": string | null,"claim_expires_at": string | null,"created_at": string,"id": string,"interest_location_id": string | null,"interest_plot_id": string | null,"name": string,"next_follow_up_at": string | null,"owner_membership_id": string | null,"source": Database["public"]['Enums']["lead_source"],"stage": Database["public"]['Enums']["lead_stage"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brought_by_membership_id"?: string | null,"claim_expires_at"?: string | null,"created_at"?: string,"id"?: string,"interest_location_id"?: string | null,"interest_plot_id"?: string | null,"name": string,"next_follow_up_at"?: string | null,"owner_membership_id"?: string | null,"source": Database["public"]['Enums']["lead_source"],"stage"?: Database["public"]['Enums']["lead_stage"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "brought_by_membership_id"?: string | null,"claim_expires_at"?: string | null,"created_at"?: string,"id"?: string,"interest_location_id"?: string | null,"interest_plot_id"?: string | null,"name"?: string,"next_follow_up_at"?: string | null,"owner_membership_id"?: string | null,"source"?: Database["public"]['Enums']["lead_source"],"stage"?: Database["public"]['Enums']["lead_stage"],"tenant_id"?: string,"updated_at"?: string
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
      foreignKeyName: "leads_tenant_id_owner_membership_id_fkey"
      columns: ["tenant_id","owner_membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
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
                    "created_at": string,"display_name": string,"id": string,"phone": string,"role": Database["public"]['Enums']["membership_role"],"status": Database["public"]['Enums']["membership_status"],"tenant_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id"?: string,"phone": string,"role": Database["public"]['Enums']["membership_role"],"status"?: Database["public"]['Enums']["membership_status"],"tenant_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"phone"?: string,"role"?: Database["public"]['Enums']["membership_role"],"status"?: Database["public"]['Enums']["membership_status"],"tenant_id"?: string,"updated_at"?: string,"user_id"?: string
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
                    "checked_by": string,"checked_on": string,"created_at": string,"document_path": string | null,"id": string,"kind": string,"plot_id": string,"reference": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_by": string,"checked_on": string,"created_at"?: string,"document_path"?: string | null,"id"?: string,"kind": string,"plot_id": string,"reference"?: string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "checked_by"?: string,"checked_on"?: string,"created_at"?: string,"document_path"?: string | null,"id"?: string,"kind"?: string,"plot_id"?: string,"reference"?: string,"tenant_id"?: string,"updated_at"?: string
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
                },"plots": {
                  Row: {
                    "approx_lat": number | null,"approx_lng": number | null,"code": string,"created_at": string,"depth_m": number | null,"description": string,"facing": Database["public"]['Enums']["facing"] | null,"front_m": number | null,"id": string,"inside_municipal": boolean | null,"land_use": Database["public"]['Enums']["land_use"] | null,"location_id": string,"price_paise": number,"rate_paise": number,"road_width_m": number | null,"size_entered": number,"size_sqm": number,"size_unit_id": string,"status": Database["public"]['Enums']["plot_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approx_lat"?: number | null,"approx_lng"?: number | null,"code": string,"created_at"?: string,"depth_m"?: number | null,"description"?: string,"facing"?: Database["public"]['Enums']["facing"] | null,"front_m"?: number | null,"id"?: string,"inside_municipal"?: boolean | null,"land_use"?: Database["public"]['Enums']["land_use"] | null,"location_id": string,"price_paise": number,"rate_paise": number,"road_width_m"?: number | null,"size_entered": number,"size_sqm": number,"size_unit_id": string,"status"?: Database["public"]['Enums']["plot_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "approx_lat"?: number | null,"approx_lng"?: number | null,"code"?: string,"created_at"?: string,"depth_m"?: number | null,"description"?: string,"facing"?: Database["public"]['Enums']["facing"] | null,"front_m"?: number | null,"id"?: string,"inside_municipal"?: boolean | null,"land_use"?: Database["public"]['Enums']["land_use"] | null,"location_id"?: string,"price_paise"?: number,"rate_paise"?: number,"road_width_m"?: number | null,"size_entered"?: number,"size_sqm"?: number,"size_unit_id"?: string,"status"?: Database["public"]['Enums']["plot_status"],"tenant_id"?: string,"updated_at"?: string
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
                },"tenant_domains": {
                  Row: {
                    "created_at": string,"error_code": string | null,"hostname": string,"id": string,"is_primary": boolean,"kind": Database["public"]['Enums']["domain_kind"],"status": Database["public"]['Enums']["domain_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error_code"?: string | null,"hostname": string,"id"?: string,"is_primary"?: boolean,"kind"?: Database["public"]['Enums']["domain_kind"],"status"?: Database["public"]['Enums']["domain_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"error_code"?: string | null,"hostname"?: string,"id"?: string,"is_primary"?: boolean,"kind"?: Database["public"]['Enums']["domain_kind"],"status"?: Database["public"]['Enums']["domain_status"],"tenant_id"?: string,"updated_at"?: string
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
                    "agent_share_company_bps": number | null,"agent_share_own_bps": number,"buyer_brokerage_bps": number,"created_at": string,"seller_brokerage_bps": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_share_company_bps"?: number | null,"agent_share_own_bps"?: number,"buyer_brokerage_bps"?: number,"created_at"?: string,"seller_brokerage_bps"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "agent_share_company_bps"?: number | null,"agent_share_own_bps"?: number,"buyer_brokerage_bps"?: number,"created_at"?: string,"seller_brokerage_bps"?: number,"tenant_id"?: string,"updated_at"?: string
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
                    "area_title_template": string,"created_at": string,"headline_template": string,"home_title_template": string,"lead_claim_days": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_title_template"?: string,"created_at"?: string,"headline_template"?: string,"home_title_template"?: string,"lead_claim_days"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "area_title_template"?: string,"created_at"?: string,"headline_template"?: string,"home_title_template"?: string,"lead_claim_days"?: number,"tenant_id"?: string,"updated_at"?: string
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
                },"tenants": {
                  Row: {
                    "accent": string,"billing_exempt": boolean,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"id": string,"is_sample": boolean,"languages": (string)[],"last_plot_no": number,"logo_path": string | null,"name": string,"scenery": Database["public"]['Enums']["scenery"],"slug": string,"status": Database["public"]['Enums']["tenant_status"],"updated_at": string,"whatsapp_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accent"?: string,"billing_exempt"?: boolean,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"languages"?: (string)[],"last_plot_no"?: number,"logo_path"?: string | null,"name": string,"scenery"?: Database["public"]['Enums']["scenery"],"slug": string,"status"?: Database["public"]['Enums']["tenant_status"],"updated_at"?: string,"whatsapp_phone"?: string | null
                  }
                  Update: {
                    "accent"?: string,"billing_exempt"?: boolean,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"is_sample"?: boolean,"languages"?: (string)[],"last_plot_no"?: number,"logo_path"?: string | null,"name"?: string,"scenery"?: Database["public"]['Enums']["scenery"],"slug"?: string,"status"?: Database["public"]['Enums']["tenant_status"],"updated_at"?: string,"whatsapp_phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"visit_confirmations": {
                  Row: {
                    "confirmed_at": string | null,"created_at": string,"expires_at": string,"id": string,"opened_at": string | null,"shown_text": string,"tenant_id": string,"token_hash": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"opened_at"?: string | null,"shown_text": string,"tenant_id": string,"token_hash": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"opened_at"?: string | null,"shown_text"?: string,"tenant_id"?: string,"token_hash"?: string,"updated_at"?: string,"visit_id"?: string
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
                    "accuracy_m": number,"created_at": string,"id": string,"kind": string,"lat": number,"lng": number,"membership_id": string,"recorded_at": string,"tenant_id": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m": number,"created_at"?: string,"id"?: string,"kind": string,"lat": number,"lng": number,"membership_id": string,"recorded_at"?: string,"tenant_id": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "accuracy_m"?: number,"created_at"?: string,"id"?: string,"kind"?: string,"lat"?: number,"lng"?: number,"membership_id"?: string,"recorded_at"?: string,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_locations_tenant_id_membership_id_fkey"
      columns: ["tenant_id","membership_id"]
isOneToOne: false
      referencedRelation: "memberships"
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
                    "created_at": string,"plot_id": string,"position": number,"tenant_id": string,"updated_at": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"plot_id": string,"position": number,"tenant_id": string,"updated_at"?: string,"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"plot_id"?: string,"position"?: number,"tenant_id"?: string,"updated_at"?: string,"visit_id"?: string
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
                    "agent_membership_id": string | null,"created_at": string,"id": string,"lead_id": string,"mode": Database["public"]['Enums']["visit_mode"],"slot_id": string,"status": Database["public"]['Enums']["visit_status"],"tenant_id": string,"updated_at": string,"visit_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent_membership_id"?: string | null,"created_at"?: string,"id"?: string,"lead_id": string,"mode"?: Database["public"]['Enums']["visit_mode"],"slot_id": string,"status"?: Database["public"]['Enums']["visit_status"],"tenant_id": string,"updated_at"?: string,"visit_date": string
                  }
                  Update: {
                    "agent_membership_id"?: string | null,"created_at"?: string,"id"?: string,"lead_id"?: string,"mode"?: Database["public"]['Enums']["visit_mode"],"slot_id"?: string,"status"?: Database["public"]['Enums']["visit_status"],"tenant_id"?: string,"updated_at"?: string,"visit_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visits_tenant_id_agent_membership_id_fkey"
      columns: ["tenant_id","agent_membership_id"]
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "p_tenant": string,"p_token": string }; Returns: string
                           },
"approve_area":
{ Args: { "p_location": string }; Returns: undefined
                           },
"create_invite":
{ Args: { "p_name": string,"p_phone": string,"p_role": Database["public"]['Enums']["membership_role"],"p_tenant": string,"p_token_hash": string }; Returns: string
                           },
"import_locations":
{ Args: { "p_commit": boolean,"p_country": string,"p_rows": Json }; Returns: Json
                           },
"may_receive_code":
{ Args: { "p_phone": string,"p_tenant": string }; Returns: boolean
                           },
"merge_location":
{ Args: { "p_from": string,"p_to": string }; Returns: undefined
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
"reorder_locations":
{ Args: { "p_locations": (string)[],"p_tenant": string }; Returns: undefined
                           },
"request_area":
{ Args: { "p_city": string,"p_name_en": string,"p_name_hi"?: string,"p_tenant": string }; Returns: Json
                           },
"resolve_host":
{ Args: { "p_host": string }; Returns: Json
                           },
"revoke_invite":
{ Args: { "p_invite": string,"p_tenant": string }; Returns: undefined
                           },
"set_default_city":
{ Args: { "p_city": string,"p_tenant": string }; Returns: undefined
                           },
"set_member_cities":
{ Args: { "p_cities": (string)[],"p_membership": string,"p_tenant": string }; Returns: undefined
                           },
"take_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_seconds": number }; Returns: boolean
                           },
"units_for_location":
{ Args: { "p_location": string }; Returns: {
              "code": string,"id": string,"is_default": boolean,"name_en": string,"name_hi": string,"sqm_factor": number
            }[]
                           },
"update_member":
{ Args: { "p_membership": string,"p_role": Database["public"]['Enums']["membership_role"],"p_status": Database["public"]['Enums']["membership_status"],"p_tenant": string }; Returns: undefined
                           }
          }
          Enums: {
            "domain_kind": "preview"|"custom","domain_status": "waiting_dns"|"verified"|"live"|"error","facing": "north"|"north_east"|"east"|"south_east"|"south"|"south_west"|"west"|"north_west","land_use": "residential"|"agricultural"|"horticultural"|"commercial"|"industrial"|"mixed","lead_source": "agent"|"website"|"walk_in"|"phone","lead_stage": "new"|"contacted"|"visit_planned"|"visited"|"negotiating"|"won"|"lost","location_approval": "approved"|"pending"|"merged","location_level": "country"|"state"|"district"|"city"|"area","membership_role": "owner"|"manager"|"agent","membership_status": "active"|"disabled","plot_status": "draft"|"published"|"paused"|"sold"|"archived","scenery": "hills"|"plains"|"city"|"photo","tenant_status": "onboarding"|"active"|"suspended","visit_mode": "on_site"|"video","visit_status": "requested"|"awaiting_buyer"|"confirmed"|"started"|"checked_in"|"completed"|"cancelled"|"no_show"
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
            "domain_kind": ["preview", "custom"],"domain_status": ["waiting_dns", "verified", "live", "error"],"facing": ["north", "north_east", "east", "south_east", "south", "south_west", "west", "north_west"],"land_use": ["residential", "agricultural", "horticultural", "commercial", "industrial", "mixed"],"lead_source": ["agent", "website", "walk_in", "phone"],"lead_stage": ["new", "contacted", "visit_planned", "visited", "negotiating", "won", "lost"],"location_approval": ["approved", "pending", "merged"],"location_level": ["country", "state", "district", "city", "area"],"membership_role": ["owner", "manager", "agent"],"membership_status": ["active", "disabled"],"plot_status": ["draft", "published", "paused", "sold", "archived"],"scenery": ["hills", "plains", "city", "photo"],"tenant_status": ["onboarding", "active", "suspended"],"visit_mode": ["on_site", "video"],"visit_status": ["requested", "awaiting_buyer", "confirmed", "started", "checked_in", "completed", "cancelled", "no_show"]
          }
        }
} as const
