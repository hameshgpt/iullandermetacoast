-- =========================================================================
-- this file is non-authoritative
-- it is retained only as a compatibility/developer mirror
-- do not treat it as deployment truth
-- do not edit it independently of the canonical migration baseline
-- =========================================================================
-- Meta Coast Financial CRM: Production Canonical Schema Baseline

\restrict 4wWscqufbBhoR2ZutzVeQuMQXf8JapuUkBQ3N5uUAYBiA69bn3Ogok5V2aR7n5Q

CREATE TYPE public.application_status AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'PENDING_REQUIREMENTS',
    'APPROVED',
    'DECLINED',
    'NOT_TAKEN',
    'CANCELLED'
);

ALTER TYPE public.application_status OWNER TO neondb_owner;

CREATE TYPE public.audit_source AS ENUM (
    'UI_AGENT',
    'UI_ADMIN',
    'SYSTEM_AUTOMATION',
    'IMPORT_JOB',
    'EXTERNAL_API'
);

ALTER TYPE public.audit_source OWNER TO neondb_owner;

CREATE TYPE public.commission_status AS ENUM (
    'PENDING',
    'PAID',
    'CHARGEBACK',
    'PARTIAL'
);

ALTER TYPE public.commission_status OWNER TO neondb_owner;

CREATE TYPE public.entity_type AS ENUM (
    'LEAD',
    'CLIENT',
    'APPLICATION',
    'POLICY',
    'IMPORT',
    'USER',
    'TASK',
    'CONTACT_ATTEMPT',
    'COMMISSION',
    'RECRUITING_CANDIDATE'
);

ALTER TYPE public.entity_type OWNER TO neondb_owner;

CREATE TYPE public.import_status AS ENUM (
    'PENDING',
    'PROCESSING',
    'RECONCILIATION_REQUIRED',
    'CLEARED',
    'FAILED'
);

ALTER TYPE public.import_status OWNER TO neondb_owner;

CREATE TYPE public.lead_disposition AS ENUM (
    'NOT_INTERESTED',
    'UNQUALIFIED',
    'FUTURE_FOLLOWUP',
    'APP_SUBMITTED',
    'REFERRED',
    'CONVERTED_TO_CLIENT'
);

ALTER TYPE public.lead_disposition OWNER TO neondb_owner;

CREATE TYPE public.lead_status AS ENUM (
    'NEW',
    'ATTEMPTING_CONTACT',
    'IN_CONVERSATION',
    'QUOTED',
    'REVIEW_COMPLETED',
    'CLOSED'
);

ALTER TYPE public.lead_status OWNER TO neondb_owner;

CREATE TYPE public.match_status AS ENUM (
    'UNMATCHED',
    'EXACT_MATCH',
    'FUZZY_MATCH',
    'MANUALLY_MATCHED',
    'DISCARDED'
);

ALTER TYPE public.match_status OWNER TO neondb_owner;

CREATE TYPE public.note_visibility AS ENUM (
    'INTERNAL',
    'MANAGEMENT_ONLY'
);

ALTER TYPE public.note_visibility OWNER TO neondb_owner;

CREATE TYPE public.payment_timing AS ENUM (
    'PAID_TODAY',
    'POST_DATED'
);

ALTER TYPE public.payment_timing OWNER TO neondb_owner;

CREATE TYPE public.policy_status AS ENUM (
    'ACTIVE',
    'LAPSED',
    'SURRENDERED',
    'DEATH_CLAIM',
    'IN_FORCE',
    'CANCELLED'
);

ALTER TYPE public.policy_status OWNER TO neondb_owner;

CREATE TYPE public.product_type AS ENUM (
    'IUL',
    'TERM',
    'FINAL_EXPENSE',
    'ANNUITY',
    'WHOLE_LIFE'
);

ALTER TYPE public.product_type OWNER TO neondb_owner;

CREATE TYPE public.recruiting_status AS ENUM (
    'NEW',
    'ATTEMPTING_CONTACT',
    'CONTACTED',
    'INTERVIEW_SCHEDULED',
    'QUALIFIED',
    'NOT_INTERESTED',
    'REJECTED',
    'HIRED',
    'CONVERTED_TO_AGENT'
);

ALTER TYPE public.recruiting_status OWNER TO neondb_owner;

CREATE TYPE public.role_type AS ENUM (
    'AGENT',
    'MANAGER',
    'ADMIN',
    'OPS',
    'RECRUITER'
);

ALTER TYPE public.role_type OWNER TO neondb_owner;

CREATE TYPE public.task_priority AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'URGENT'
);

ALTER TYPE public.task_priority OWNER TO neondb_owner;

CREATE TYPE public.task_status AS ENUM (
    'OPEN',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
);

ALTER TYPE public.task_status OWNER TO neondb_owner;

CREATE TYPE public.user_status AS ENUM (
    'ACTIVE',
    'SUSPENDED',
    'ONBOARDING'
);

ALTER TYPE public.user_status OWNER TO neondb_owner;

CREATE FUNCTION public.app_user_id() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid;
$$;

ALTER FUNCTION public.app_user_id() OWNER TO neondb_owner;

CREATE FUNCTION public.app_user_role() RETURNS character varying
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('app.role', true), '');
$$;

ALTER FUNCTION public.app_user_role() OWNER TO neondb_owner;

CREATE FUNCTION public.enforce_policy_consistency() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.client_id != (SELECT client_id FROM applications WHERE id = NEW.application_id) THEN
    RAISE EXCEPTION 'Policy client_id must match Application client_id';
  END IF;

  IF NEW.agent_id != (SELECT agent_id FROM applications WHERE id = NEW.application_id) THEN
    RAISE EXCEPTION 'Policy agent_id must match Application agent_id';
  END IF;

  IF NEW.carrier_id != (SELECT carrier_id FROM applications WHERE id = NEW.application_id) THEN
    RAISE EXCEPTION 'Policy carrier_id must match Application carrier_id';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.enforce_policy_consistency() OWNER TO neondb_owner;

CREATE FUNCTION public.prevent_audit_modification() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be updated or deleted.';
END;
$$;

ALTER FUNCTION public.prevent_audit_modification() OWNER TO neondb_owner;

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.set_updated_at() OWNER TO neondb_owner;

CREATE FUNCTION public.user_owns_entity(p_entity_type public.entity_type, p_entity_id uuid, p_user_id uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    v_owner_id uuid;
BEGIN
    IF p_entity_type = 'LEAD' THEN
        SELECT assigned_agent_id INTO v_owner_id FROM leads WHERE id = p_entity_id;
    ELSIF p_entity_type = 'CLIENT' THEN
        SELECT assigned_agent_id INTO v_owner_id FROM clients WHERE id = p_entity_id;
    ELSIF p_entity_type = 'APPLICATION' THEN
        SELECT agent_id INTO v_owner_id FROM applications WHERE id = p_entity_id;
    ELSIF p_entity_type = 'POLICY' THEN
        SELECT agent_id INTO v_owner_id FROM policies WHERE id = p_entity_id;
    ELSE
        RETURN false;
    END IF;

    RETURN v_owner_id = p_user_id
        OR v_owner_id IN (SELECT id FROM users WHERE manager_id = p_user_id);
END;
$$;

ALTER FUNCTION public.user_owns_entity(p_entity_type public.entity_type, p_entity_id uuid, p_user_id uuid) OWNER TO neondb_owner;

CREATE TABLE public.activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    entity_type public.entity_type NOT NULL,
    entity_id uuid NOT NULL,
    activity_type character varying(50) NOT NULL,
    description text NOT NULL,
    metadata jsonb,
    "timestamp" timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.activities FORCE ROW LEVEL SECURITY;

CREATE TABLE public.agent_achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    agent_id uuid NOT NULL,
    achievement_id text NOT NULL,
    period_key text NOT NULL,
    threshold_value numeric(12,2) NOT NULL,
    is_viewed boolean DEFAULT false,
    is_broadcasted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.agent_applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text NOT NULL,
    phone text NOT NULL,
    npn text,
    licensed text,
    experience text
);

CREATE TABLE public.applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    agent_id uuid NOT NULL,
    carrier_id uuid NOT NULL,
    product_type public.product_type NOT NULL,
    status public.application_status DEFAULT 'DRAFT'::public.application_status NOT NULL,
    annual_premium numeric(10,2) NOT NULL,
    term_years integer,
    product_variant character varying(50),
    payment_timing public.payment_timing NOT NULL,
    scheduled_draft_date date,
    submission_date date,
    state_written character varying(2),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    referred_to_underwriting boolean DEFAULT false,
    referred_to_underwriting_at timestamp with time zone,
    monthly_premium numeric(12,2) DEFAULT NULL::numeric,
    existing_carrier_name text,
    previous_carrier_raw text,
    previous_carrier_id uuid REFERENCES public.carriers(id),
    existing_face_amount numeric(12,2) DEFAULT NULL::numeric,
    existing_monthly_premium numeric(12,2) DEFAULT NULL::numeric,
    existing_annual_premium numeric(12,2) DEFAULT NULL::numeric,
    lead_source text,
    face_amount numeric(12,2),
    lead_source_id uuid,
    user_id uuid,
    sold_by_agent_id uuid,
    expected_annual_premium numeric(12,2),
    CONSTRAINT chk_post_dated_requires_draft CHECK ((((payment_timing = 'PAID_TODAY'::public.payment_timing) AND (scheduled_draft_date IS NULL)) OR ((payment_timing = 'POST_DATED'::public.payment_timing) AND (scheduled_draft_date IS NOT NULL))))
);

ALTER TABLE ONLY public.applications FORCE ROW LEVEL SECURITY;

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    action_type character varying(50) NOT NULL,
    entity_type public.entity_type NOT NULL,
    entity_id uuid NOT NULL,
    old_values jsonb,
    new_values jsonb,
    source public.audit_source NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.audit_logs FORCE ROW LEVEL SECURITY;

CREATE TABLE public.carrier_import_rows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    import_id uuid NOT NULL,
    carrier_id uuid,
    raw_data jsonb NOT NULL,
    parsed_first_name character varying(255),
    parsed_last_name character varying(255),
    parsed_policy_number character varying(100),
    parsed_annual_premium numeric(10,2),
    parsed_status character varying(50),
    parsed_effective_date date,
    match_status public.match_status DEFAULT 'UNMATCHED'::public.match_status NOT NULL,
    matched_application_id uuid,
    matched_policy_id uuid,
    row_hash character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.carrier_import_rows FORCE ROW LEVEL SECURITY;

CREATE TABLE public.carrier_imports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    uploaded_by_id uuid NOT NULL,
    carrier_id uuid,
    filename character varying(255) NOT NULL,
    status public.import_status DEFAULT 'PENDING'::public.import_status NOT NULL,
    total_records integer DEFAULT 0,
    matched_records integer DEFAULT 0,
    unmatched_records integer DEFAULT 0,
    upload_date timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone
);

ALTER TABLE ONLY public.carrier_imports FORCE ROW LEVEL SECURITY;

CREATE TABLE public.carriers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    is_active boolean DEFAULT true,
    is_system boolean DEFAULT false NOT NULL
);

ALTER TABLE ONLY public.carriers FORCE ROW LEVEL SECURITY;

CREATE TABLE public.clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lead_id uuid,
    assigned_agent_id uuid,
    first_name character varying(255) NOT NULL,
    last_name character varying(255) NOT NULL,
    phone character varying(20),
    phone_normalized character varying(20),
    email character varying(255),
    email_normalized character varying(255),
    address_line_1 character varying(255),
    address_line_2 character varying(255),
    state character varying(2),
    city character varying(255),
    zip character varying(15),
    date_of_birth text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    source_lead_id uuid,
    status character varying(50) DEFAULT 'ACTIVE'::character varying,
    encrypted_dob text,
    owner_user_id uuid,
    last_action_by_user_id uuid,
    last_action_at timestamp with time zone,
    agent_id text
);

ALTER TABLE ONLY public.clients FORCE ROW LEVEL SECURITY;

CREATE TABLE public.contact_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lead_id uuid,
    client_id uuid,
    user_id uuid,
    channel character varying(50) NOT NULL,
    outcome character varying(50),
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT chk_contact_attempt_parent CHECK ((((lead_id IS NOT NULL) AND (client_id IS NULL)) OR ((lead_id IS NULL) AND (client_id IS NOT NULL))))
);

ALTER TABLE ONLY public.contact_attempts FORCE ROW LEVEL SECURITY;

CREATE TABLE public.documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type public.entity_type NOT NULL,
    entity_id uuid NOT NULL,
    uploaded_by_user_id uuid,
    filename character varying(255) NOT NULL,
    storage_key text NOT NULL,
    mime_type character varying(100),
    file_size_bytes bigint,
    created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.documents FORCE ROW LEVEL SECURITY;

CREATE TABLE public.lead_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lead_id uuid,
    from_user_id uuid,
    to_user_id uuid NOT NULL,
    assigned_by_user_id uuid NOT NULL,
    reason_code character varying(100),
    assigned_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.lead_assignments FORCE ROW LEVEL SECURITY;

CREATE TABLE public.lead_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    channel character varying(100),
    vendor character varying(100),
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    sort_order integer DEFAULT 0
);

ALTER TABLE ONLY public.lead_sources FORCE ROW LEVEL SECURITY;

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assigned_agent_id uuid,
    source_id uuid,
    status public.lead_status DEFAULT 'NEW'::public.lead_status NOT NULL,
    disposition public.lead_disposition,
    first_name character varying(255) NOT NULL,
    last_name character varying(255) NOT NULL,
    phone character varying(20),
    phone_normalized character varying(20),
    email character varying(255),
    email_normalized character varying(255),
    address_line_1 character varying(255),
    address_line_2 character varying(255),
    state character varying(2),
    city character varying(255),
    zip character varying(15),
    date_of_birth text,
    is_duplicate boolean DEFAULT false,
    raw_source_data jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    savings_range text
);

ALTER TABLE ONLY public.leads FORCE ROW LEVEL SECURITY;

CREATE TABLE public.notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_user_id uuid NOT NULL,
    entity_type public.entity_type NOT NULL,
    entity_id uuid NOT NULL,
    body text NOT NULL,
    visibility public.note_visibility DEFAULT 'INTERNAL'::public.note_visibility,
    is_pinned boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.notes FORCE ROW LEVEL SECURITY;

CREATE TABLE public.performance_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    record_type text NOT NULL,
    agent_id uuid NOT NULL,
    value numeric(12,2) NOT NULL,
    period_start timestamp with time zone,
    period_end timestamp with time zone,
    achieved_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.policies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    application_id uuid,
    client_id uuid NOT NULL,
    agent_id uuid NOT NULL,
    carrier_id uuid NOT NULL,
    policy_number text NOT NULL,
    policy_number_normalized character varying(100),
    status public.policy_status DEFAULT 'ACTIVE'::public.policy_status NOT NULL,
    effective_date date NOT NULL,
    annual_premium numeric(10,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    monthly_premium numeric(12,2) DEFAULT NULL::numeric,
    owner_user_id uuid,
    last_action_by_user_id uuid,
    last_action_at timestamp with time zone,
    sold_by_agent_id uuid
);

ALTER TABLE ONLY public.policies FORCE ROW LEVEL SECURITY;

CREATE TABLE public.policy_commissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    policy_id uuid NOT NULL,
    agent_id uuid NOT NULL,
    estimated_annual_premium numeric(10,2),
    estimated_commission numeric(10,2),
    paid_commission numeric(10,2) DEFAULT 0.00,
    agency_comp_percent numeric,
    matched_schedule_id uuid REFERENCES public.compensation_schedules(id) ON DELETE SET NULL,
    agency_gross_commission numeric(10,2),
    agent_commission_percent numeric,
    agent_advance_months integer,
    agent_commission_amount numeric(10,2),
    agency_net_override_spread numeric(10,2),
    calculated_at timestamp with time zone,
    calculation_version integer DEFAULT 1,
    comp_status character varying(50) DEFAULT 'NEEDS_REVIEW',
    review_reason text,
    commission_status public.commission_status DEFAULT 'PENDING'::public.commission_status,
    carrier_statement_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT chk_commission_nonnegative CHECK (((COALESCE(estimated_annual_premium, (0)::numeric) >= (0)::numeric) AND (COALESCE(estimated_commission, (0)::numeric) >= (0)::numeric) AND (COALESCE(paid_commission, (0)::numeric) >= (0)::numeric)))
);

ALTER TABLE ONLY public.policy_commissions FORCE ROW LEVEL SECURITY;

CREATE TABLE public.rate_limits (
    ip_address character varying(255) NOT NULL,
    attempts integer DEFAULT 1 NOT NULL,
    reset_at timestamp with time zone NOT NULL
);

CREATE TABLE public.recruiting_candidates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    first_name character varying(255) NOT NULL,
    last_name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(20) NOT NULL,
    email_normalized character varying(255) NOT NULL,
    phone_normalized character varying(20) NOT NULL,
    city character varying(255),
    state character varying(2),
    licensed_states text,
    npn_number character varying(50),
    years_experience integer,
    current_agency character varying(255),
    interested_products text,
    source character varying(255) DEFAULT 'WEBSITE'::character varying,
    notes text,
    assigned_recruiter_id uuid,
    converted_user_id uuid,
    stage public.recruiting_status DEFAULT 'NEW'::public.recruiting_status,
    applied_at timestamp with time zone DEFAULT now(),
    assigned_at timestamp with time zone,
    last_contact_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    last_contacted_at timestamp without time zone,
    owner_user_id uuid,
    last_action_by_user_id uuid,
    last_action_at timestamp with time zone,
    stage_changed_at timestamp with time zone DEFAULT now(),
    escalation_level character varying(50) DEFAULT 'NONE'::character varying,
    sla_status character varying(50) DEFAULT 'HEALTHY'::character varying,
    is_locked boolean DEFAULT false
);

ALTER TABLE ONLY public.recruiting_candidates FORCE ROW LEVEL SECURITY;

CREATE TABLE public.system_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_type character varying(100) NOT NULL,
    entity_type character varying(100) NOT NULL,
    entity_id uuid NOT NULL,
    user_id uuid,
    payload jsonb,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.system_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    type character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    message text,
    is_read boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    read boolean DEFAULT false
);

CREATE TABLE public.tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    assigned_to_user_id uuid NOT NULL,
    related_entity_type public.entity_type NOT NULL,
    related_entity_id uuid NOT NULL,
    status public.task_status DEFAULT 'OPEN'::public.task_status,
    priority public.task_priority DEFAULT 'MEDIUM'::public.task_priority,
    description text NOT NULL,
    due_date timestamp with time zone NOT NULL,
    created_by_user_id uuid,
    created_by_system boolean DEFAULT false,
    task_origin character varying(100),
    recurrence_key character varying(100),
    completed_at timestamp with time zone,
    completed_by_user_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.tasks FORCE ROW LEVEL SECURITY;

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    role public.role_type NOT NULL,
    status public.user_status DEFAULT 'ACTIVE'::public.user_status,
    manager_id uuid,
    first_name character varying(255) NOT NULL,
    last_name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    npn_number character varying(50),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    last_login_at timestamp with time zone,
    password_hash character varying(255),
    session_version integer DEFAULT 1,
    contract_level numeric DEFAULT 100,
    reset_token_hash character varying(255),
    reset_token_expires_at timestamp with time zone,
    is_active boolean DEFAULT true,
    disabled_at timestamp with time zone,
    disabled_reason text
);

ALTER TABLE ONLY public.users FORCE ROW LEVEL SECURITY;

CREATE TABLE public.agent_paid_media_facts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    agent_id uuid NOT NULL,
    google_customer_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_id character varying(255) DEFAULT 'UNSPECIFIED',
    campaign_name character varying(255),
    ad_group_id character varying(255) DEFAULT 'UNSPECIFIED',
    ad_group_name character varying(255),
    keyword_id character varying(255) DEFAULT 'UNSPECIFIED',
    spend_attributed numeric(12,2) DEFAULT 0,
    calls_attributed integer DEFAULT 0,
    qualified_calls_attributed integer DEFAULT 0,
    leads_attributed integer DEFAULT 0,
    sold_deals_attributed integer DEFAULT 0,
    attribution_date date NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE ONLY public.agent_paid_media_facts FORCE ROW LEVEL SECURITY;

ALTER TABLE ONLY public.agent_paid_media_facts
    ADD CONSTRAINT agent_paid_media_facts_grain_key UNIQUE (agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id);

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_achievements
    ADD CONSTRAINT agent_achievements_agent_id_achievement_id_period_key_key UNIQUE (agent_id, achievement_id, period_key);

ALTER TABLE ONLY public.agent_achievements
    ADD CONSTRAINT agent_achievements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_applications
    ADD CONSTRAINT agent_applications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.carriers
    ADD CONSTRAINT carriers_name_key UNIQUE (name);

ALTER TABLE ONLY public.carriers
    ADD CONSTRAINT carriers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_lead_id_key UNIQUE (lead_id);

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.lead_sources
    ADD CONSTRAINT lead_sources_name_key UNIQUE (name);

ALTER TABLE ONLY public.lead_sources
    ADD CONSTRAINT lead_sources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.performance_records
    ADD CONSTRAINT performance_records_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.performance_records
    ADD CONSTRAINT performance_records_record_type_key UNIQUE (record_type);

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_application_id_key UNIQUE (application_id);

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (ip_address);

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.system_events
    ADD CONSTRAINT system_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.system_notifications
    ADD CONSTRAINT system_notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_paid_media_facts
    ADD CONSTRAINT agent_paid_media_facts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agent_paid_media_facts
    ADD CONSTRAINT agent_paid_media_facts_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);

CREATE INDEX idx_activities_entity ON public.activities USING btree (entity_type, entity_id, "timestamp" DESC);

CREATE INDEX idx_applications_agent_date ON public.applications USING btree (agent_id, submission_date DESC);

CREATE INDEX idx_applications_carrier_date ON public.applications USING btree (carrier_id, submission_date DESC);

CREATE UNIQUE INDEX idx_carrier_import_rows_import_hash ON public.carrier_import_rows USING btree (import_id, row_hash);

CREATE INDEX idx_clients_normalized_email ON public.clients USING btree (email_normalized);

CREATE INDEX idx_clients_normalized_phone ON public.clients USING btree (phone_normalized);

CREATE INDEX idx_contact_attempts_client ON public.contact_attempts USING btree (client_id, created_at DESC);

CREATE INDEX idx_contact_attempts_lead ON public.contact_attempts USING btree (lead_id, created_at DESC);

CREATE INDEX idx_leads_normalized_email ON public.leads USING btree (email_normalized);

CREATE INDEX idx_leads_normalized_phone ON public.leads USING btree (phone_normalized);

CREATE INDEX idx_notes_entity ON public.notes USING btree (entity_type, entity_id);

CREATE INDEX idx_policies_agent_eff_date ON public.policies USING btree (agent_id, effective_date DESC);

CREATE INDEX idx_policies_carrier_eff_date ON public.policies USING btree (carrier_id, effective_date DESC);

CREATE INDEX idx_policies_carrier_policy_number ON public.policies USING btree (carrier_id, policy_number_normalized);

CREATE UNIQUE INDEX idx_recruiting_candidates_email_normalized ON public.recruiting_candidates USING btree (email_normalized);

CREATE UNIQUE INDEX idx_recruiting_candidates_phone_normalized ON public.recruiting_candidates USING btree (phone_normalized);

CREATE INDEX idx_recruiting_candidates_status ON public.recruiting_candidates USING btree (stage);

CREATE INDEX idx_system_notifications_is_read ON public.system_notifications USING btree (is_read);

CREATE INDEX idx_system_notifications_user_id ON public.system_notifications USING btree (user_id);

CREATE INDEX idx_tasks_assigned_status ON public.tasks USING btree (assigned_to_user_id, status, due_date);

CREATE TRIGGER audit_no_update BEFORE DELETE OR UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_modification();

CREATE TRIGGER check_policy_consistency BEFORE INSERT OR UPDATE ON public.policies FOR EACH ROW WHEN ((new.application_id IS NOT NULL)) EXECUTE FUNCTION public.enforce_policy_consistency();

CREATE TRIGGER set_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_commissions_updated_at BEFORE UPDATE ON public.policy_commissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_notes_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_policies_updated_at BEFORE UPDATE ON public.policies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_recruiting_candidates_updated_at BEFORE UPDATE ON public.recruiting_candidates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_tasks_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_import_id_fkey FOREIGN KEY (import_id) REFERENCES public.carrier_imports(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_matched_application_id_fkey FOREIGN KEY (matched_application_id) REFERENCES public.applications(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_matched_policy_id_fkey FOREIGN KEY (matched_policy_id) REFERENCES public.policies(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_uploaded_by_id_fkey FOREIGN KEY (uploaded_by_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_assigned_agent_id_fkey FOREIGN KEY (assigned_agent_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_source_lead_id_fkey FOREIGN KEY (source_lead_id) REFERENCES public.leads(id);

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_uploaded_by_user_id_fkey FOREIGN KEY (uploaded_by_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_assigned_by_user_id_fkey FOREIGN KEY (assigned_by_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_from_user_id_fkey FOREIGN KEY (from_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_to_user_id_fkey FOREIGN KEY (to_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_assigned_agent_id_fkey FOREIGN KEY (assigned_agent_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.lead_sources(id);

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_author_user_id_fkey FOREIGN KEY (author_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.applications(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_policy_id_fkey FOREIGN KEY (policy_id) REFERENCES public.policies(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_assigned_recruiter_id_fkey FOREIGN KEY (assigned_recruiter_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_converted_user_id_fkey FOREIGN KEY (converted_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.system_notifications
    ADD CONSTRAINT system_notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_assigned_to_user_id_fkey FOREIGN KEY (assigned_to_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_completed_by_user_id_fkey FOREIGN KEY (completed_by_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.carrier_import_rows ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.carrier_imports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.carriers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.contact_attempts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lead_assignments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY pl_admin_all_activities ON public.activities USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_apps ON public.applications USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_assignments ON public.lead_assignments USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_attempts ON public.contact_attempts USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_audit ON public.audit_logs USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_carriers ON public.carriers USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_clients ON public.clients USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_commissions ON public.policy_commissions USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_documents ON public.documents USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_import_rows ON public.carrier_import_rows USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_imports ON public.carrier_imports USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_leads ON public.leads USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_notes ON public.notes USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_policies ON public.policies USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_sources ON public.lead_sources USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_tasks ON public.tasks USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_admin_all_users ON public.users USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));

CREATE POLICY pl_agent_insert_activities ON public.activities FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (user_id = public.app_user_id())));

CREATE POLICY pl_agent_insert_applications ON public.applications FOR INSERT WITH CHECK ((agent_id = public.app_user_id()));

CREATE POLICY pl_agent_insert_attempts ON public.contact_attempts FOR INSERT WITH CHECK ((user_id = public.app_user_id()));

CREATE POLICY pl_agent_insert_clients ON public.clients FOR INSERT WITH CHECK ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_insert_docs ON public.documents FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (uploaded_by_user_id = public.app_user_id())));

CREATE POLICY pl_agent_insert_leads ON public.leads FOR INSERT WITH CHECK ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_insert_notes ON public.notes FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (author_user_id = public.app_user_id())));

CREATE POLICY pl_agent_insert_tasks ON public.tasks FOR INSERT WITH CHECK (((assigned_to_user_id = public.app_user_id()) OR (created_by_user_id = public.app_user_id())));

CREATE POLICY pl_agent_select_activities ON public.activities FOR SELECT USING (public.user_owns_entity(entity_type, entity_id, public.app_user_id()));

CREATE POLICY pl_agent_select_applications ON public.applications FOR SELECT USING ((agent_id = public.app_user_id()));

CREATE POLICY pl_agent_select_attempts ON public.contact_attempts FOR SELECT USING (((user_id = public.app_user_id()) OR (lead_id IN ( SELECT leads.id
   FROM public.leads
  WHERE (leads.assigned_agent_id = public.app_user_id()))) OR (client_id IN ( SELECT clients.id
   FROM public.clients
  WHERE (clients.assigned_agent_id = public.app_user_id())))));

CREATE POLICY pl_agent_select_carriers ON public.carriers FOR SELECT USING (true);

CREATE POLICY pl_agent_select_clients ON public.clients FOR SELECT USING ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_select_commissions ON public.policy_commissions FOR SELECT USING ((agent_id = public.app_user_id()));

CREATE POLICY pl_agent_select_docs ON public.documents FOR SELECT USING (public.user_owns_entity(entity_type, entity_id, public.app_user_id()));

CREATE POLICY pl_agent_select_leads ON public.leads FOR SELECT USING ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_select_notes ON public.notes FOR SELECT USING ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND ((visibility = 'INTERNAL'::public.note_visibility) OR (author_user_id = public.app_user_id()))));

CREATE POLICY pl_agent_select_policies ON public.policies FOR SELECT USING ((agent_id = public.app_user_id()));

CREATE POLICY pl_agent_select_sources ON public.lead_sources FOR SELECT USING (true);

CREATE POLICY pl_agent_select_tasks ON public.tasks FOR SELECT USING (((assigned_to_user_id = public.app_user_id()) OR (created_by_user_id = public.app_user_id())));

CREATE POLICY pl_agent_select_users ON public.users FOR SELECT USING (((id = public.app_user_id()) OR (manager_id = public.app_user_id()) OR (id IN ( SELECT users_1.manager_id
   FROM public.users users_1
  WHERE (users_1.id = public.app_user_id())))));

CREATE POLICY pl_agent_update_applications ON public.applications FOR UPDATE USING ((agent_id = public.app_user_id())) WITH CHECK ((agent_id = public.app_user_id()));

CREATE POLICY pl_agent_update_clients ON public.clients FOR UPDATE USING ((assigned_agent_id = public.app_user_id())) WITH CHECK ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_update_leads ON public.leads FOR UPDATE USING ((assigned_agent_id = public.app_user_id())) WITH CHECK ((assigned_agent_id = public.app_user_id()));

CREATE POLICY pl_agent_update_notes ON public.notes FOR UPDATE USING ((author_user_id = public.app_user_id())) WITH CHECK ((author_user_id = public.app_user_id()));

CREATE POLICY pl_agent_update_tasks ON public.tasks FOR UPDATE USING ((assigned_to_user_id = public.app_user_id())) WITH CHECK ((assigned_to_user_id = public.app_user_id()));

CREATE POLICY pl_manager_select_applications ON public.applications FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_select_clients ON public.clients FOR SELECT USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_select_commissions ON public.policy_commissions FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_select_leads ON public.leads FOR SELECT USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_select_policies ON public.policies FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_select_tasks ON public.tasks FOR SELECT USING ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_update_applications ON public.applications FOR UPDATE USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_update_clients ON public.clients FOR UPDATE USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_update_leads ON public.leads FOR UPDATE USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_manager_update_tasks ON public.tasks FOR UPDATE USING ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));

CREATE POLICY pl_ops_all_activities ON public.activities USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_carriers ON public.carriers USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_commissions ON public.policy_commissions USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_documents ON public.documents USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_import_rows ON public.carrier_import_rows USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_imports ON public.carrier_imports USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_notes ON public.notes USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_policies ON public.policies USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_all_tasks ON public.tasks USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_apps ON public.applications FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_assignments ON public.lead_assignments FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_attempts ON public.contact_attempts FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_clients ON public.clients FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_leads ON public.leads FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_sources ON public.lead_sources FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

CREATE POLICY pl_ops_read_users ON public.users FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));

ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.policy_commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY rc_recruiter_insert ON public.recruiting_candidates FOR INSERT WITH CHECK ((((public.app_user_role())::text = 'ADMIN'::text) OR ((public.app_user_role())::text = 'RECRUITER'::text)));

CREATE POLICY rc_recruiter_select ON public.recruiting_candidates FOR SELECT USING ((((public.app_user_role())::text = 'ADMIN'::text) OR (((public.app_user_role())::text = 'RECRUITER'::text) AND ((assigned_recruiter_id IS NULL) OR (assigned_recruiter_id = public.app_user_id())))));

CREATE POLICY rc_recruiter_update ON public.recruiting_candidates FOR UPDATE USING ((((public.app_user_role())::text = 'ADMIN'::text) OR (((public.app_user_role())::text = 'RECRUITER'::text) AND ((assigned_recruiter_id IS NULL) OR (assigned_recruiter_id = public.app_user_id()))))) WITH CHECK ((((public.app_user_role())::text = 'ADMIN'::text) OR ((public.app_user_role())::text = 'RECRUITER'::text)));

ALTER TABLE public.recruiting_candidates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

REVOKE USAGE ON SCHEMA public FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;

\unrestrict 4wWscqufbBhoR2ZutzVeQuMQXf8JapuUkBQ3N5uUAYBiA69bn3Ogok5V2aR7n5Q

-- Compensation Engine Tables
CREATE TABLE public.carrier_product_mappings (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
    crm_product_type character varying(255) NOT NULL,
    schedule_product_code character varying(255) NOT NULL,
    schedule_product_name character varying(255),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    UNIQUE(carrier_id, crm_product_type, schedule_product_code)
);

CREATE TABLE public.compensation_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    carrier_product_mapping_id uuid NOT NULL REFERENCES public.carrier_product_mappings(id) ON DELETE CASCADE,
    contract_level numeric NOT NULL,
    min_age integer NOT NULL,
    max_age integer NOT NULL,
    term_years integer,
    product_variant character varying(50),
    agency_comp_percent numeric NOT NULL,
    advance_months integer NOT NULL,
    effective_start_date date DEFAULT CURRENT_DATE,
    effective_end_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE INDEX idx_comp_schedules_lookup ON public.compensation_schedules (carrier_product_mapping_id, contract_level, term_years, product_variant);
