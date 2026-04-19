--
-- PostgreSQL database dump
--

\restrict 4wWscqufbBhoR2ZutzVeQuMQXf8JapuUkBQ3N5uUAYBiA69bn3Ogok5V2aR7n5Q

-- Dumped from database version 17.8 (a284a84)
-- Dumped by pg_dump version 17.9 (Debian 17.9-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: application_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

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

--
-- Name: audit_source; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.audit_source AS ENUM (
    'UI_AGENT',
    'UI_ADMIN',
    'SYSTEM_AUTOMATION',
    'IMPORT_JOB',
    'EXTERNAL_API'
);


ALTER TYPE public.audit_source OWNER TO neondb_owner;

--
-- Name: commission_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.commission_status AS ENUM (
    'PENDING',
    'PAID',
    'CHARGEBACK',
    'PARTIAL'
);


ALTER TYPE public.commission_status OWNER TO neondb_owner;

--
-- Name: entity_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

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

--
-- Name: import_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.import_status AS ENUM (
    'PENDING',
    'PROCESSING',
    'RECONCILIATION_REQUIRED',
    'CLEARED',
    'FAILED'
);


ALTER TYPE public.import_status OWNER TO neondb_owner;

--
-- Name: lead_disposition; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.lead_disposition AS ENUM (
    'NOT_INTERESTED',
    'UNQUALIFIED',
    'FUTURE_FOLLOWUP',
    'APP_SUBMITTED',
    'REFERRED',
    'CONVERTED_TO_CLIENT'
);


ALTER TYPE public.lead_disposition OWNER TO neondb_owner;

--
-- Name: lead_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.lead_status AS ENUM (
    'NEW',
    'ATTEMPTING_CONTACT',
    'IN_CONVERSATION',
    'QUOTED',
    'REVIEW_COMPLETED',
    'CLOSED'
);


ALTER TYPE public.lead_status OWNER TO neondb_owner;

--
-- Name: match_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.match_status AS ENUM (
    'UNMATCHED',
    'EXACT_MATCH',
    'FUZZY_MATCH',
    'MANUALLY_MATCHED',
    'DISCARDED'
);


ALTER TYPE public.match_status OWNER TO neondb_owner;

--
-- Name: note_visibility; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.note_visibility AS ENUM (
    'INTERNAL',
    'MANAGEMENT_ONLY'
);


ALTER TYPE public.note_visibility OWNER TO neondb_owner;

--
-- Name: payment_timing; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.payment_timing AS ENUM (
    'PAID_TODAY',
    'POST_DATED'
);


ALTER TYPE public.payment_timing OWNER TO neondb_owner;

--
-- Name: policy_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.policy_status AS ENUM (
    'ACTIVE',
    'LAPSED',
    'SURRENDERED',
    'DEATH_CLAIM',
    'IN_FORCE',
    'CANCELLED'
);


ALTER TYPE public.policy_status OWNER TO neondb_owner;

--
-- Name: product_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.product_type AS ENUM (
    'IUL',
    'TERM',
    'FINAL_EXPENSE',
    'ANNUITY',
    'WHOLE_LIFE'
);


ALTER TYPE public.product_type OWNER TO neondb_owner;

--
-- Name: recruiting_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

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

--
-- Name: role_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.role_type AS ENUM (
    'AGENT',
    'MANAGER',
    'ADMIN',
    'OPS',
    'RECRUITER'
);


ALTER TYPE public.role_type OWNER TO neondb_owner;

--
-- Name: task_priority; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.task_priority AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'URGENT'
);


ALTER TYPE public.task_priority OWNER TO neondb_owner;

--
-- Name: task_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.task_status AS ENUM (
    'OPEN',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
);


ALTER TYPE public.task_status OWNER TO neondb_owner;

--
-- Name: user_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.user_status AS ENUM (
    'ACTIVE',
    'SUSPENDED',
    'ONBOARDING'
);


ALTER TYPE public.user_status OWNER TO neondb_owner;

--
-- Name: app_user_id(); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

CREATE FUNCTION public.app_user_id() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid;
$$;


ALTER FUNCTION public.app_user_id() OWNER TO neondb_owner;

--
-- Name: app_user_role(); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

CREATE FUNCTION public.app_user_role() RETURNS character varying
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(current_setting('app.role', true), '');
$$;


ALTER FUNCTION public.app_user_role() OWNER TO neondb_owner;

--
-- Name: enforce_policy_consistency(); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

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

--
-- Name: prevent_audit_modification(); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

CREATE FUNCTION public.prevent_audit_modification() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be updated or deleted.';
END;
$$;


ALTER FUNCTION public.prevent_audit_modification() OWNER TO neondb_owner;

--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION public.set_updated_at() OWNER TO neondb_owner;

--
-- Name: user_owns_entity(public.entity_type, uuid, uuid); Type: FUNCTION; Schema: public; Owner: neondb_owner
--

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

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activities; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.activities OWNER TO neondb_owner;

--
-- Name: agent_achievements; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.agent_achievements OWNER TO neondb_owner;

--
-- Name: agent_applications; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.agent_applications OWNER TO neondb_owner;

--
-- Name: applications; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id uuid NOT NULL,
    agent_id uuid NOT NULL,
    carrier_id uuid NOT NULL,
    product_type public.product_type NOT NULL,
    status public.application_status DEFAULT 'DRAFT'::public.application_status NOT NULL,
    annual_premium numeric(10,2) NOT NULL,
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


ALTER TABLE public.applications OWNER TO neondb_owner;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.audit_logs OWNER TO neondb_owner;

--
-- Name: carrier_import_rows; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.carrier_import_rows OWNER TO neondb_owner;

--
-- Name: carrier_imports; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.carrier_imports OWNER TO neondb_owner;

--
-- Name: carriers; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.carriers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    is_active boolean DEFAULT true
);

ALTER TABLE ONLY public.carriers FORCE ROW LEVEL SECURITY;


ALTER TABLE public.carriers OWNER TO neondb_owner;

--
-- Name: clients; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.clients OWNER TO neondb_owner;

--
-- Name: contact_attempts; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.contact_attempts OWNER TO neondb_owner;

--
-- Name: documents; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.documents OWNER TO neondb_owner;

--
-- Name: lead_assignments; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.lead_assignments OWNER TO neondb_owner;

--
-- Name: lead_sources; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.lead_sources OWNER TO neondb_owner;

--
-- Name: leads; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.leads OWNER TO neondb_owner;

--
-- Name: notes; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.notes OWNER TO neondb_owner;

--
-- Name: performance_records; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.performance_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    record_type text NOT NULL,
    agent_id uuid NOT NULL,
    value numeric(12,2) NOT NULL,
    period_start timestamp with time zone,
    period_end timestamp with time zone,
    achieved_at timestamp with time zone DEFAULT now()
);


ALTER TABLE public.performance_records OWNER TO neondb_owner;

--
-- Name: policies; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.policies OWNER TO neondb_owner;

--
-- Name: policy_commissions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.policy_commissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    policy_id uuid NOT NULL,
    agent_id uuid NOT NULL,
    estimated_annual_premium numeric(10,2),
    estimated_commission numeric(10,2),
    paid_commission numeric(10,2) DEFAULT 0.00,
    commission_status public.commission_status DEFAULT 'PENDING'::public.commission_status,
    carrier_statement_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT chk_commission_nonnegative CHECK (((COALESCE(estimated_annual_premium, (0)::numeric) >= (0)::numeric) AND (COALESCE(estimated_commission, (0)::numeric) >= (0)::numeric) AND (COALESCE(paid_commission, (0)::numeric) >= (0)::numeric)))
);

ALTER TABLE ONLY public.policy_commissions FORCE ROW LEVEL SECURITY;


ALTER TABLE public.policy_commissions OWNER TO neondb_owner;

--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.rate_limits (
    ip_address character varying(255) NOT NULL,
    attempts integer DEFAULT 1 NOT NULL,
    reset_at timestamp with time zone NOT NULL
);


ALTER TABLE public.rate_limits OWNER TO neondb_owner;

--
-- Name: recruiting_candidates; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.recruiting_candidates OWNER TO neondb_owner;

--
-- Name: system_events; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.system_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_type character varying(100) NOT NULL,
    entity_type character varying(100) NOT NULL,
    entity_id uuid NOT NULL,
    actor_user_id uuid,
    payload jsonb,
    created_at timestamp with time zone DEFAULT now()
);


ALTER TABLE public.system_events OWNER TO neondb_owner;

--
-- Name: system_notifications; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.system_notifications OWNER TO neondb_owner;

--
-- Name: tasks; Type: TABLE; Schema: public; Owner: neondb_owner
--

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


ALTER TABLE public.tasks OWNER TO neondb_owner;

--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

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
    reset_token_hash character varying(255),
    reset_token_expires_at timestamp with time zone,
    is_active boolean DEFAULT true,
    disabled_at timestamp with time zone,
    disabled_reason text
);

ALTER TABLE ONLY public.users FORCE ROW LEVEL SECURITY;


ALTER TABLE public.users OWNER TO neondb_owner;

--
-- Data for Name: activities; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.activities (id, user_id, entity_type, entity_id, activity_type, description, metadata, "timestamp") FROM stdin;
bf255b83-7ffb-400d-a55c-6e107ebd66e4	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT	3cb17af8-f817-4507-ae70-31683c72febe	CREATED	Client profile initialized from Unified Deal Flow.	null	2026-03-24 00:02:40.42214+00
994e9ff3-4936-4d70-9cb3-9d6677db7941	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT	3cb17af8-f817-4507-ae70-31683c72febe	DEAL_ATTACHED	New IUL deal instantiated for 1000.00/mo.	null	2026-03-24 00:02:40.42214+00
7118a5c3-99ea-4c22-920a-2609286468dc	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT	d04a1e3c-f52c-478e-8027-39d33dc92fe1	CREATED	Client profile initialized from Unified Deal Flow.	null	2026-03-24 00:04:20.64737+00
d52a8642-5332-43ae-8131-41f050e92df7	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT	d04a1e3c-f52c-478e-8027-39d33dc92fe1	DEAL_ATTACHED	New IUL deal instantiated for 1000.00/mo.	null	2026-03-24 00:04:20.64737+00
\.


--
-- Data for Name: agent_achievements; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.agent_achievements (id, agent_id, achievement_id, period_key, threshold_value, is_viewed, is_broadcasted, created_at) FROM stdin;
\.


--
-- Data for Name: agent_applications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.agent_applications (id, created_at, first_name, last_name, email, phone, npn, licensed, experience) FROM stdin;
\.


--
-- Data for Name: applications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.applications (id, client_id, agent_id, carrier_id, product_type, status, annual_premium, payment_timing, scheduled_draft_date, submission_date, state_written, created_at, updated_at, referred_to_underwriting, referred_to_underwriting_at, monthly_premium, existing_carrier_name, existing_face_amount, existing_monthly_premium, existing_annual_premium, lead_source, face_amount, lead_source_id, user_id, sold_by_agent_id, expected_annual_premium) FROM stdin;
56dfd494-f8d6-4f72-bd98-12f083491068	3cb17af8-f817-4507-ae70-31683c72febe	0d6179b3-3aab-4127-a377-279c8a62af0a	38dc3d01-2089-49f8-af09-85803d40fba8	IUL	DRAFT	12000.00	PAID_TODAY	\N	\N	\N	2026-03-24 00:02:40.42214+00	2026-03-24 00:02:40.42214+00	f	\N	1000.00	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
dc9c5c9a-cdbe-4a30-8a6e-a6bf392b5050	d04a1e3c-f52c-478e-8027-39d33dc92fe1	0d6179b3-3aab-4127-a377-279c8a62af0a	38dc3d01-2089-49f8-af09-85803d40fba8	IUL	DRAFT	12000.00	PAID_TODAY	\N	\N	\N	2026-03-24 00:04:20.64737+00	2026-03-24 00:04:20.64737+00	f	\N	1000.00	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.audit_logs (id, user_id, action_type, entity_type, entity_id, old_values, new_values, source, created_at) FROM stdin;
7bbffda6-a188-4157-9fb2-3237a0f5d3b8	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT_CREATED	CLIENT	3cb17af8-f817-4507-ae70-31683c72febe	null	{"id": "3cb17af8-f817-4507-ae70-31683c72febe", "email": null, "phone": "555-0199", "status": "ACTIVE", "last_name": "Verification", "created_at": "2026-03-24T00:02:40.422Z", "first_name": "Proof", "updated_at": "2026-03-24T00:02:40.422Z", "encrypted_dob": true, "source_lead_id": null, "assigned_agent_id": "0d6179b3-3aab-4127-a377-279c8a62af0a"}	UI_AGENT	2026-03-24 00:02:40.42214+00
3f49bce3-73f6-407d-be7b-1e8d94e3fa80	0d6179b3-3aab-4127-a377-279c8a62af0a	APPLICATION_CREATED	APPLICATION	56dfd494-f8d6-4f72-bd98-12f083491068	null	{"id": "56dfd494-f8d6-4f72-bd98-12f083491068", "status": "DRAFT", "user_id": null, "agent_id": "0d6179b3-3aab-4127-a377-279c8a62af0a", "client_id": "3cb17af8-f817-4507-ae70-31683c72febe", "carrier_id": "38dc3d01-2089-49f8-af09-85803d40fba8", "created_at": "2026-03-24T00:02:40.422Z", "updated_at": "2026-03-24T00:02:40.422Z", "face_amount": null, "lead_source": null, "product_type": "IUL", "state_written": null, "annual_premium": "12000.00", "lead_source_id": null, "payment_timing": "PAID_TODAY", "monthly_premium": "1000.00", "submission_date": null, "existing_face_amount": null, "scheduled_draft_date": null, "existing_carrier_name": null, "existing_annual_premium": null, "existing_monthly_premium": null, "referred_to_underwriting": false, "referred_to_underwriting_at": null}	UI_AGENT	2026-03-24 00:02:40.42214+00
bbe60779-bb4c-4c3d-9b46-be959076b3db	0d6179b3-3aab-4127-a377-279c8a62af0a	CLIENT_CREATED	CLIENT	d04a1e3c-f52c-478e-8027-39d33dc92fe1	null	{"id": "d04a1e3c-f52c-478e-8027-39d33dc92fe1", "email": null, "phone": "555-0199", "status": "ACTIVE", "last_name": "Verification", "created_at": "2026-03-24T00:04:20.647Z", "first_name": "Proof", "updated_at": "2026-03-24T00:04:20.647Z", "encrypted_dob": true, "source_lead_id": null, "assigned_agent_id": "0d6179b3-3aab-4127-a377-279c8a62af0a"}	UI_AGENT	2026-03-24 00:04:20.64737+00
0ea0122e-9d75-47a2-8bc2-43777676cfc1	0d6179b3-3aab-4127-a377-279c8a62af0a	APPLICATION_CREATED	APPLICATION	dc9c5c9a-cdbe-4a30-8a6e-a6bf392b5050	null	{"id": "dc9c5c9a-cdbe-4a30-8a6e-a6bf392b5050", "status": "DRAFT", "user_id": null, "agent_id": "0d6179b3-3aab-4127-a377-279c8a62af0a", "client_id": "d04a1e3c-f52c-478e-8027-39d33dc92fe1", "carrier_id": "38dc3d01-2089-49f8-af09-85803d40fba8", "created_at": "2026-03-24T00:04:20.647Z", "updated_at": "2026-03-24T00:04:20.647Z", "face_amount": null, "lead_source": null, "product_type": "IUL", "state_written": null, "annual_premium": "12000.00", "lead_source_id": null, "payment_timing": "PAID_TODAY", "monthly_premium": "1000.00", "submission_date": null, "sold_by_agent_id": null, "existing_face_amount": null, "scheduled_draft_date": null, "existing_carrier_name": null, "existing_annual_premium": null, "expected_annual_premium": null, "existing_monthly_premium": null, "referred_to_underwriting": false, "referred_to_underwriting_at": null}	UI_AGENT	2026-03-24 00:04:20.64737+00
\.


--
-- Data for Name: carrier_import_rows; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.carrier_import_rows (id, import_id, carrier_id, raw_data, parsed_first_name, parsed_last_name, parsed_policy_number, parsed_annual_premium, parsed_status, parsed_effective_date, match_status, matched_application_id, matched_policy_id, row_hash, created_at) FROM stdin;
\.


--
-- Data for Name: carrier_imports; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.carrier_imports (id, uploaded_by_id, carrier_id, filename, status, total_records, matched_records, unmatched_records, upload_date, completed_at) FROM stdin;
\.


--
-- Data for Name: carriers; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.carriers (id, name, is_active) FROM stdin;
38dc3d01-2089-49f8-af09-85803d40fba8	GoLive Test Carrier	t
\.


--
-- Data for Name: clients; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.clients (id, lead_id, assigned_agent_id, first_name, last_name, phone, phone_normalized, email, email_normalized, address_line_1, address_line_2, state, city, zip, date_of_birth, created_at, updated_at, source_lead_id, status, encrypted_dob, owner_user_id, last_action_by_user_id, last_action_at, agent_id) FROM stdin;
3cb17af8-f817-4507-ae70-31683c72febe	\N	0d6179b3-3aab-4127-a377-279c8a62af0a	Proof	Verification	555-0199	555-0199	\N	\N	\N	\N	TX	\N	\N	\N	2026-03-24 00:02:40.42214+00	2026-03-24 00:02:40.42214+00	\N	ACTIVE	175f8ccad9cc3baac92e6fdf:80b75dd9a72467b857143adaf0f487d0:b57d7b6864ebfef1e51d	\N	\N	\N	\N
d04a1e3c-f52c-478e-8027-39d33dc92fe1	\N	0d6179b3-3aab-4127-a377-279c8a62af0a	Proof	Verification	555-0199	555-0199	\N	\N	\N	\N	TX	\N	\N	\N	2026-03-24 00:04:20.64737+00	2026-03-24 00:04:20.64737+00	\N	ACTIVE	50ca9a8e3f4dd36352eae896:4289eb126800a4afb67cb3875e78b1ec:e65f5edf0c79182f4fc7	\N	\N	\N	\N
\.


--
-- Data for Name: contact_attempts; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.contact_attempts (id, lead_id, client_id, user_id, channel, outcome, notes, created_at) FROM stdin;
\.


--
-- Data for Name: documents; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.documents (id, entity_type, entity_id, uploaded_by_user_id, filename, storage_key, mime_type, file_size_bytes, created_at) FROM stdin;
\.


--
-- Data for Name: lead_assignments; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.lead_assignments (id, lead_id, from_user_id, to_user_id, assigned_by_user_id, reason_code, assigned_at) FROM stdin;
\.


--
-- Data for Name: lead_sources; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.lead_sources (id, name, channel, vendor, is_active, created_at, sort_order) FROM stdin;
\.


--
-- Data for Name: leads; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.leads (id, assigned_agent_id, source_id, status, disposition, first_name, last_name, phone, phone_normalized, email, email_normalized, address_line_1, address_line_2, state, city, zip, date_of_birth, is_duplicate, raw_source_data, created_at, updated_at, savings_range) FROM stdin;
\.


--
-- Data for Name: notes; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.notes (id, author_user_id, entity_type, entity_id, body, visibility, is_pinned, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: performance_records; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.performance_records (id, record_type, agent_id, value, period_start, period_end, achieved_at) FROM stdin;
\.


--
-- Data for Name: policies; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.policies (id, application_id, client_id, agent_id, carrier_id, policy_number, policy_number_normalized, status, effective_date, annual_premium, created_at, updated_at, monthly_premium, owner_user_id, last_action_by_user_id, last_action_at, sold_by_agent_id) FROM stdin;
\.


--
-- Data for Name: policy_commissions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.policy_commissions (id, policy_id, agent_id, estimated_annual_premium, estimated_commission, paid_commission, commission_status, carrier_statement_date, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: rate_limits; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.rate_limits (ip_address, attempts, reset_at) FROM stdin;
\.


--
-- Data for Name: recruiting_candidates; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.recruiting_candidates (id, first_name, last_name, email, phone, email_normalized, phone_normalized, city, state, licensed_states, npn_number, years_experience, current_agency, interested_products, source, notes, assigned_recruiter_id, converted_user_id, stage, applied_at, assigned_at, last_contact_at, created_at, updated_at, last_contacted_at, owner_user_id, last_action_by_user_id, last_action_at, stage_changed_at, escalation_level, sla_status, is_locked) FROM stdin;
\.


--
-- Data for Name: system_events; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.system_events (id, event_type, entity_type, entity_id, actor_user_id, payload, created_at) FROM stdin;
\.


--
-- Data for Name: system_notifications; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.system_notifications (id, user_id, type, title, message, is_read, created_at, read) FROM stdin;
\.


--
-- Data for Name: tasks; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.tasks (id, assigned_to_user_id, related_entity_type, related_entity_id, status, priority, description, due_date, created_by_user_id, created_by_system, task_origin, recurrence_key, completed_at, completed_by_user_id, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.users (id, role, status, manager_id, first_name, last_name, email, npn_number, created_at, updated_at, last_login_at, password_hash, session_version, reset_token_hash, reset_token_expires_at, is_active, disabled_at, disabled_reason) FROM stdin;
865dc6e1-3f5f-4aba-a8f7-74d50cbcceff	AGENT	ACTIVE	\N	Test	Agent	testagent@metacoastfinancial.com	\N	2026-03-23 23:35:28.69271+00	2026-03-23 23:35:28.69271+00	\N	$2b$10$.fk5QOq/EucOSdkSWgibeeiPgj00dkGJZJKCNeOD15U5HfWAI2KuC	1	\N	\N	t	\N	\N
6388431f-99a5-440a-86c0-d8265212003d	RECRUITER	ACTIVE	\N	Recruiter	User	recruiter@metacoastfinancial.com	\N	2026-03-23 23:35:28.69271+00	2026-03-23 23:35:28.69271+00	\N	$2b$10$.fk5QOq/EucOSdkSWgibeeiPgj00dkGJZJKCNeOD15U5HfWAI2KuC	1	\N	\N	t	\N	\N
99fdbc9b-8e37-4872-8557-83d007fd9fdd	ADMIN	ACTIVE	\N	System	Administrator	admin@metacoastfinancial.com	\N	2026-03-21 13:38:53.061431+00	2026-03-24 00:04:36.425372+00	2026-03-24 00:04:36.425372+00	$2b$10$.fk5QOq/EucOSdkSWgibeeiPgj00dkGJZJKCNeOD15U5HfWAI2KuC	1	\N	\N	t	\N	\N
d2523fee-39fc-452a-b788-cfb066b469fd	MANAGER	ACTIVE	\N	Mark	Manager	manager@mcf.local	\N	2026-03-21 13:50:49.823842+00	2026-03-22 02:31:40.657307+00	2026-03-22 02:31:40.657307+00	$2b$10$2cZVg6cd38ApS.NNqVUj4epZI7qp2dBfDb5mtFZhMX8F/qVTS6laO	1	\N	\N	t	\N	\N
2eb51bbb-d2d5-420b-8d29-958c8c65729f	OPS	ACTIVE	\N	Olivia	Ops	ops@mcf.local	\N	2026-03-21 13:50:49.823842+00	2026-03-22 02:31:50.143012+00	2026-03-22 02:31:50.143012+00	$2b$10$2cZVg6cd38ApS.NNqVUj4epZI7qp2dBfDb5mtFZhMX8F/qVTS6laO	1	\N	\N	t	\N	\N
68f6530b-4058-4cc8-8d26-b558168d3bdc	RECRUITER	ACTIVE	\N	Rachel	Recruiter	recruiter@mcf.local	\N	2026-03-21 13:50:49.823842+00	2026-03-23 23:33:48.046654+00	2026-03-22 02:58:48.508192+00	$2b$10$jh1MdAF6ea1lnpecAGaTGuX1SqJZlA7e2/dzZ/2qwH2LajfY973We	1	\N	\N	t	\N	\N
7702216b-b48d-43e1-8a2e-d46cf5bec702	ADMIN	ACTIVE	\N	Test	Admin	testadmin@mcf.local	\N	2026-03-22 05:19:50.870666+00	2026-03-22 05:19:53.449454+00	2026-03-22 05:19:53.449454+00	$2b$10$xt9TRuqKBufaYU679t65neP2GU0NqGOQN0npWDtvp/jMSvBGrjlO2	1	\N	\N	t	\N	\N
0d6179b3-3aab-4127-a377-279c8a62af0a	AGENT	ACTIVE	\N	Alice	Agent	agent@mcf.local	\N	2026-03-21 13:50:49.823842+00	2026-03-24 00:04:13.683157+00	2026-03-24 00:04:13.683157+00	$2b$10$jh1MdAF6ea1lnpecAGaTGuX1SqJZlA7e2/dzZ/2qwH2LajfY973We	1	\N	\N	t	\N	\N
8f65e7f0-d0ba-45d3-bdcd-52893af371aa	ADMIN	ACTIVE	\N	Adam	Admin	admin@mcf.local	\N	2026-03-21 13:50:49.908947+00	2026-03-22 02:45:15.478457+00	2026-03-22 02:45:15.478457+00	$2b$10$K4sgKUPli0rrjkPGKhpAnOHn.K1ZE0Dzv1.2jR58xvDIzh3h7CE/i	1	\N	\N	t	\N	\N
64e45f06-c2e1-4834-9d8f-8b23fffcf582	ADMIN	ACTIVE	\N	Phase22	Admin	admin22@mcf.local	\N	2026-03-22 12:43:08.198155+00	2026-03-22 13:18:53.347348+00	2026-03-22 13:18:53.347348+00	$2b$10$hTduAMAb.ftax6p1/qfR2.NcxXTw7saXHkXwXrb9VqegOPTUPr9C2	1	\N	\N	t	\N	\N
439d6d35-0128-4996-b20a-0cd75c1ae042	RECRUITER	ACTIVE	\N	Bob	Disposable	bob22@mcf.local	\N	2026-03-22 12:43:08.292603+00	2026-03-22 13:18:59.534947+00	\N	$2b$10$hTduAMAb.ftax6p1/qfR2.NcxXTw7saXHkXwXrb9VqegOPTUPr9C2	1	\N	\N	f	2026-03-22 13:18:59.534947+00	Disabled by Admin
b19a878a-9334-47ee-9656-83287fdc307f	RECRUITER	ACTIVE	\N	Alice	Recruiter	alice22@mcf.local	\N	2026-03-22 12:43:08.24731+00	2026-03-22 13:19:05.871532+00	2026-03-22 13:19:05.871532+00	$2b$10$hTduAMAb.ftax6p1/qfR2.NcxXTw7saXHkXwXrb9VqegOPTUPr9C2	1	\N	\N	t	\N	\N
\.


--
-- Name: activities activities_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);


--
-- Name: agent_achievements agent_achievements_agent_id_achievement_id_period_key_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.agent_achievements
    ADD CONSTRAINT agent_achievements_agent_id_achievement_id_period_key_key UNIQUE (agent_id, achievement_id, period_key);


--
-- Name: agent_achievements agent_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.agent_achievements
    ADD CONSTRAINT agent_achievements_pkey PRIMARY KEY (id);


--
-- Name: agent_applications agent_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.agent_applications
    ADD CONSTRAINT agent_applications_pkey PRIMARY KEY (id);


--
-- Name: applications applications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: carrier_import_rows carrier_import_rows_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_pkey PRIMARY KEY (id);


--
-- Name: carrier_imports carrier_imports_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_pkey PRIMARY KEY (id);


--
-- Name: carriers carriers_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carriers
    ADD CONSTRAINT carriers_name_key UNIQUE (name);


--
-- Name: carriers carriers_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carriers
    ADD CONSTRAINT carriers_pkey PRIMARY KEY (id);


--
-- Name: clients clients_lead_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_lead_id_key UNIQUE (lead_id);


--
-- Name: clients clients_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);


--
-- Name: contact_attempts contact_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: lead_assignments lead_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_pkey PRIMARY KEY (id);


--
-- Name: lead_sources lead_sources_name_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_sources
    ADD CONSTRAINT lead_sources_name_key UNIQUE (name);


--
-- Name: lead_sources lead_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_sources
    ADD CONSTRAINT lead_sources_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: notes notes_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_pkey PRIMARY KEY (id);


--
-- Name: performance_records performance_records_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.performance_records
    ADD CONSTRAINT performance_records_pkey PRIMARY KEY (id);


--
-- Name: performance_records performance_records_record_type_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.performance_records
    ADD CONSTRAINT performance_records_record_type_key UNIQUE (record_type);


--
-- Name: policies policies_application_id_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_application_id_key UNIQUE (application_id);


--
-- Name: policies policies_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_pkey PRIMARY KEY (id);


--
-- Name: policy_commissions policy_commissions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (ip_address);


--
-- Name: recruiting_candidates recruiting_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_pkey PRIMARY KEY (id);


--
-- Name: system_events system_events_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_events
    ADD CONSTRAINT system_events_pkey PRIMARY KEY (id);


--
-- Name: system_notifications system_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_notifications
    ADD CONSTRAINT system_notifications_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_activities_entity; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_activities_entity ON public.activities USING btree (entity_type, entity_id, "timestamp" DESC);


--
-- Name: idx_applications_agent_date; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_applications_agent_date ON public.applications USING btree (agent_id, submission_date DESC);


--
-- Name: idx_applications_carrier_date; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_applications_carrier_date ON public.applications USING btree (carrier_id, submission_date DESC);


--
-- Name: idx_carrier_import_rows_import_hash; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE UNIQUE INDEX idx_carrier_import_rows_import_hash ON public.carrier_import_rows USING btree (import_id, row_hash);


--
-- Name: idx_clients_normalized_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clients_normalized_email ON public.clients USING btree (email_normalized);


--
-- Name: idx_clients_normalized_phone; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_clients_normalized_phone ON public.clients USING btree (phone_normalized);


--
-- Name: idx_contact_attempts_client; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_contact_attempts_client ON public.contact_attempts USING btree (client_id, created_at DESC);


--
-- Name: idx_contact_attempts_lead; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_contact_attempts_lead ON public.contact_attempts USING btree (lead_id, created_at DESC);


--
-- Name: idx_leads_normalized_email; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_leads_normalized_email ON public.leads USING btree (email_normalized);


--
-- Name: idx_leads_normalized_phone; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_leads_normalized_phone ON public.leads USING btree (phone_normalized);


--
-- Name: idx_notes_entity; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_notes_entity ON public.notes USING btree (entity_type, entity_id);


--
-- Name: idx_policies_agent_eff_date; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_policies_agent_eff_date ON public.policies USING btree (agent_id, effective_date DESC);


--
-- Name: idx_policies_carrier_eff_date; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_policies_carrier_eff_date ON public.policies USING btree (carrier_id, effective_date DESC);


--
-- Name: idx_policies_carrier_policy_number; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_policies_carrier_policy_number ON public.policies USING btree (carrier_id, policy_number_normalized);


--
-- Name: idx_recruiting_candidates_email_normalized; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE UNIQUE INDEX idx_recruiting_candidates_email_normalized ON public.recruiting_candidates USING btree (email_normalized);


--
-- Name: idx_recruiting_candidates_phone_normalized; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE UNIQUE INDEX idx_recruiting_candidates_phone_normalized ON public.recruiting_candidates USING btree (phone_normalized);


--
-- Name: idx_recruiting_candidates_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_recruiting_candidates_status ON public.recruiting_candidates USING btree (stage);


--
-- Name: idx_system_notifications_is_read; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_system_notifications_is_read ON public.system_notifications USING btree (is_read);


--
-- Name: idx_system_notifications_user_id; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_system_notifications_user_id ON public.system_notifications USING btree (user_id);


--
-- Name: idx_tasks_assigned_status; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX idx_tasks_assigned_status ON public.tasks USING btree (assigned_to_user_id, status, due_date);


--
-- Name: audit_logs audit_no_update; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER audit_no_update BEFORE DELETE OR UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_modification();


--
-- Name: policies check_policy_consistency; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER check_policy_consistency BEFORE INSERT OR UPDATE ON public.policies FOR EACH ROW WHEN ((new.application_id IS NOT NULL)) EXECUTE FUNCTION public.enforce_policy_consistency();


--
-- Name: applications set_applications_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: clients set_clients_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: policy_commissions set_commissions_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_commissions_updated_at BEFORE UPDATE ON public.policy_commissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: leads set_leads_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: notes set_notes_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_notes_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: policies set_policies_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_policies_updated_at BEFORE UPDATE ON public.policies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: recruiting_candidates set_recruiting_candidates_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_recruiting_candidates_updated_at BEFORE UPDATE ON public.recruiting_candidates FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: tasks set_tasks_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_tasks_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: users set_users_updated_at; Type: TRIGGER; Schema: public; Owner: neondb_owner
--

CREATE TRIGGER set_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: activities activities_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: applications applications_agent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);


--
-- Name: applications applications_carrier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);


--
-- Name: applications applications_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE RESTRICT;


--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: carrier_import_rows carrier_import_rows_carrier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);


--
-- Name: carrier_import_rows carrier_import_rows_import_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_import_id_fkey FOREIGN KEY (import_id) REFERENCES public.carrier_imports(id) ON DELETE CASCADE;


--
-- Name: carrier_import_rows carrier_import_rows_matched_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_matched_application_id_fkey FOREIGN KEY (matched_application_id) REFERENCES public.applications(id) ON DELETE SET NULL;


--
-- Name: carrier_import_rows carrier_import_rows_matched_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_import_rows
    ADD CONSTRAINT carrier_import_rows_matched_policy_id_fkey FOREIGN KEY (matched_policy_id) REFERENCES public.policies(id) ON DELETE SET NULL;


--
-- Name: carrier_imports carrier_imports_carrier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);


--
-- Name: carrier_imports carrier_imports_uploaded_by_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.carrier_imports
    ADD CONSTRAINT carrier_imports_uploaded_by_id_fkey FOREIGN KEY (uploaded_by_id) REFERENCES public.users(id);


--
-- Name: clients clients_assigned_agent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_assigned_agent_id_fkey FOREIGN KEY (assigned_agent_id) REFERENCES public.users(id);


--
-- Name: clients clients_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE SET NULL;


--
-- Name: clients clients_source_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_source_lead_id_fkey FOREIGN KEY (source_lead_id) REFERENCES public.leads(id);


--
-- Name: contact_attempts contact_attempts_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE CASCADE;


--
-- Name: contact_attempts contact_attempts_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;


--
-- Name: contact_attempts contact_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contact_attempts
    ADD CONSTRAINT contact_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: documents documents_uploaded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_uploaded_by_user_id_fkey FOREIGN KEY (uploaded_by_user_id) REFERENCES public.users(id);


--
-- Name: lead_assignments lead_assignments_assigned_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_assigned_by_user_id_fkey FOREIGN KEY (assigned_by_user_id) REFERENCES public.users(id);


--
-- Name: lead_assignments lead_assignments_from_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_from_user_id_fkey FOREIGN KEY (from_user_id) REFERENCES public.users(id);


--
-- Name: lead_assignments lead_assignments_lead_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES public.leads(id) ON DELETE CASCADE;


--
-- Name: lead_assignments lead_assignments_to_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.lead_assignments
    ADD CONSTRAINT lead_assignments_to_user_id_fkey FOREIGN KEY (to_user_id) REFERENCES public.users(id);


--
-- Name: leads leads_assigned_agent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_assigned_agent_id_fkey FOREIGN KEY (assigned_agent_id) REFERENCES public.users(id);


--
-- Name: leads leads_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.lead_sources(id);


--
-- Name: notes notes_author_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_author_user_id_fkey FOREIGN KEY (author_user_id) REFERENCES public.users(id);


--
-- Name: policies policies_agent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);


--
-- Name: policies policies_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_application_id_fkey FOREIGN KEY (application_id) REFERENCES public.applications(id) ON DELETE RESTRICT;


--
-- Name: policies policies_carrier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_carrier_id_fkey FOREIGN KEY (carrier_id) REFERENCES public.carriers(id);


--
-- Name: policies policies_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policies
    ADD CONSTRAINT policies_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE RESTRICT;


--
-- Name: policy_commissions policy_commissions_agent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id);


--
-- Name: policy_commissions policy_commissions_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.policy_commissions
    ADD CONSTRAINT policy_commissions_policy_id_fkey FOREIGN KEY (policy_id) REFERENCES public.policies(id) ON DELETE CASCADE;


--
-- Name: recruiting_candidates recruiting_candidates_assigned_recruiter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_assigned_recruiter_id_fkey FOREIGN KEY (assigned_recruiter_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: recruiting_candidates recruiting_candidates_converted_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.recruiting_candidates
    ADD CONSTRAINT recruiting_candidates_converted_user_id_fkey FOREIGN KEY (converted_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: system_notifications system_notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.system_notifications
    ADD CONSTRAINT system_notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_assigned_to_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_assigned_to_user_id_fkey FOREIGN KEY (assigned_to_user_id) REFERENCES public.users(id);


--
-- Name: tasks tasks_completed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_completed_by_user_id_fkey FOREIGN KEY (completed_by_user_id) REFERENCES public.users(id);


--
-- Name: tasks tasks_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id);


--
-- Name: users users_manager_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: activities; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

--
-- Name: applications; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: carrier_import_rows; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.carrier_import_rows ENABLE ROW LEVEL SECURITY;

--
-- Name: carrier_imports; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.carrier_imports ENABLE ROW LEVEL SECURITY;

--
-- Name: carriers; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.carriers ENABLE ROW LEVEL SECURITY;

--
-- Name: clients; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

--
-- Name: contact_attempts; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.contact_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: documents; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

--
-- Name: lead_assignments; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.lead_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: lead_sources; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: leads; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

--
-- Name: notes; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

--
-- Name: activities pl_admin_all_activities; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_activities ON public.activities USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: applications pl_admin_all_apps; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_apps ON public.applications USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: lead_assignments pl_admin_all_assignments; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_assignments ON public.lead_assignments USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: contact_attempts pl_admin_all_attempts; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_attempts ON public.contact_attempts USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: audit_logs pl_admin_all_audit; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_audit ON public.audit_logs USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: carriers pl_admin_all_carriers; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_carriers ON public.carriers USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: clients pl_admin_all_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_clients ON public.clients USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: policy_commissions pl_admin_all_commissions; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_commissions ON public.policy_commissions USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: documents pl_admin_all_documents; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_documents ON public.documents USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: carrier_import_rows pl_admin_all_import_rows; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_import_rows ON public.carrier_import_rows USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: carrier_imports pl_admin_all_imports; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_imports ON public.carrier_imports USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: leads pl_admin_all_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_leads ON public.leads USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: notes pl_admin_all_notes; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_notes ON public.notes USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: policies pl_admin_all_policies; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_policies ON public.policies USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: lead_sources pl_admin_all_sources; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_sources ON public.lead_sources USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: tasks pl_admin_all_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_tasks ON public.tasks USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: users pl_admin_all_users; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_admin_all_users ON public.users USING (((public.app_user_role())::text = 'ADMIN'::text)) WITH CHECK (((public.app_user_role())::text = 'ADMIN'::text));


--
-- Name: activities pl_agent_insert_activities; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_activities ON public.activities FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (user_id = public.app_user_id())));


--
-- Name: applications pl_agent_insert_applications; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_applications ON public.applications FOR INSERT WITH CHECK ((agent_id = public.app_user_id()));


--
-- Name: contact_attempts pl_agent_insert_attempts; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_attempts ON public.contact_attempts FOR INSERT WITH CHECK ((user_id = public.app_user_id()));


--
-- Name: clients pl_agent_insert_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_clients ON public.clients FOR INSERT WITH CHECK ((assigned_agent_id = public.app_user_id()));


--
-- Name: documents pl_agent_insert_docs; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_docs ON public.documents FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (uploaded_by_user_id = public.app_user_id())));


--
-- Name: leads pl_agent_insert_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_leads ON public.leads FOR INSERT WITH CHECK ((assigned_agent_id = public.app_user_id()));


--
-- Name: notes pl_agent_insert_notes; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_notes ON public.notes FOR INSERT WITH CHECK ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND (author_user_id = public.app_user_id())));


--
-- Name: tasks pl_agent_insert_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_insert_tasks ON public.tasks FOR INSERT WITH CHECK (((assigned_to_user_id = public.app_user_id()) OR (created_by_user_id = public.app_user_id())));


--
-- Name: activities pl_agent_select_activities; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_activities ON public.activities FOR SELECT USING (public.user_owns_entity(entity_type, entity_id, public.app_user_id()));


--
-- Name: applications pl_agent_select_applications; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_applications ON public.applications FOR SELECT USING ((agent_id = public.app_user_id()));


--
-- Name: contact_attempts pl_agent_select_attempts; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_attempts ON public.contact_attempts FOR SELECT USING (((user_id = public.app_user_id()) OR (lead_id IN ( SELECT leads.id
   FROM public.leads
  WHERE (leads.assigned_agent_id = public.app_user_id()))) OR (client_id IN ( SELECT clients.id
   FROM public.clients
  WHERE (clients.assigned_agent_id = public.app_user_id())))));


--
-- Name: carriers pl_agent_select_carriers; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_carriers ON public.carriers FOR SELECT USING (true);


--
-- Name: clients pl_agent_select_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_clients ON public.clients FOR SELECT USING ((assigned_agent_id = public.app_user_id()));


--
-- Name: policy_commissions pl_agent_select_commissions; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_commissions ON public.policy_commissions FOR SELECT USING ((agent_id = public.app_user_id()));


--
-- Name: documents pl_agent_select_docs; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_docs ON public.documents FOR SELECT USING (public.user_owns_entity(entity_type, entity_id, public.app_user_id()));


--
-- Name: leads pl_agent_select_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_leads ON public.leads FOR SELECT USING ((assigned_agent_id = public.app_user_id()));


--
-- Name: notes pl_agent_select_notes; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_notes ON public.notes FOR SELECT USING ((public.user_owns_entity(entity_type, entity_id, public.app_user_id()) AND ((visibility = 'INTERNAL'::public.note_visibility) OR (author_user_id = public.app_user_id()))));


--
-- Name: policies pl_agent_select_policies; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_policies ON public.policies FOR SELECT USING ((agent_id = public.app_user_id()));


--
-- Name: lead_sources pl_agent_select_sources; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_sources ON public.lead_sources FOR SELECT USING (true);


--
-- Name: tasks pl_agent_select_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_tasks ON public.tasks FOR SELECT USING (((assigned_to_user_id = public.app_user_id()) OR (created_by_user_id = public.app_user_id())));


--
-- Name: users pl_agent_select_users; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_select_users ON public.users FOR SELECT USING (((id = public.app_user_id()) OR (manager_id = public.app_user_id()) OR (id IN ( SELECT users_1.manager_id
   FROM public.users users_1
  WHERE (users_1.id = public.app_user_id())))));


--
-- Name: applications pl_agent_update_applications; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_update_applications ON public.applications FOR UPDATE USING ((agent_id = public.app_user_id())) WITH CHECK ((agent_id = public.app_user_id()));


--
-- Name: clients pl_agent_update_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_update_clients ON public.clients FOR UPDATE USING ((assigned_agent_id = public.app_user_id())) WITH CHECK ((assigned_agent_id = public.app_user_id()));


--
-- Name: leads pl_agent_update_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_update_leads ON public.leads FOR UPDATE USING ((assigned_agent_id = public.app_user_id())) WITH CHECK ((assigned_agent_id = public.app_user_id()));


--
-- Name: notes pl_agent_update_notes; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_update_notes ON public.notes FOR UPDATE USING ((author_user_id = public.app_user_id())) WITH CHECK ((author_user_id = public.app_user_id()));


--
-- Name: tasks pl_agent_update_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_agent_update_tasks ON public.tasks FOR UPDATE USING ((assigned_to_user_id = public.app_user_id())) WITH CHECK ((assigned_to_user_id = public.app_user_id()));


--
-- Name: applications pl_manager_select_applications; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_applications ON public.applications FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: clients pl_manager_select_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_clients ON public.clients FOR SELECT USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: policy_commissions pl_manager_select_commissions; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_commissions ON public.policy_commissions FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: leads pl_manager_select_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_leads ON public.leads FOR SELECT USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: policies pl_manager_select_policies; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_policies ON public.policies FOR SELECT USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: tasks pl_manager_select_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_select_tasks ON public.tasks FOR SELECT USING ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: applications pl_manager_update_applications; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_update_applications ON public.applications FOR UPDATE USING ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: clients pl_manager_update_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_update_clients ON public.clients FOR UPDATE USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: leads pl_manager_update_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_update_leads ON public.leads FOR UPDATE USING ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_agent_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: tasks pl_manager_update_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_manager_update_tasks ON public.tasks FOR UPDATE USING ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id())))) WITH CHECK ((assigned_to_user_id IN ( SELECT users.id
   FROM public.users
  WHERE (users.manager_id = public.app_user_id()))));


--
-- Name: activities pl_ops_all_activities; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_activities ON public.activities USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: carriers pl_ops_all_carriers; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_carriers ON public.carriers USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: policy_commissions pl_ops_all_commissions; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_commissions ON public.policy_commissions USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: documents pl_ops_all_documents; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_documents ON public.documents USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: carrier_import_rows pl_ops_all_import_rows; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_import_rows ON public.carrier_import_rows USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: carrier_imports pl_ops_all_imports; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_imports ON public.carrier_imports USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: notes pl_ops_all_notes; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_notes ON public.notes USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: policies pl_ops_all_policies; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_policies ON public.policies USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: tasks pl_ops_all_tasks; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_all_tasks ON public.tasks USING (((public.app_user_role())::text = 'OPS'::text)) WITH CHECK (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: applications pl_ops_read_apps; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_apps ON public.applications FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: lead_assignments pl_ops_read_assignments; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_assignments ON public.lead_assignments FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: contact_attempts pl_ops_read_attempts; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_attempts ON public.contact_attempts FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: clients pl_ops_read_clients; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_clients ON public.clients FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: leads pl_ops_read_leads; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_leads ON public.leads FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: lead_sources pl_ops_read_sources; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_sources ON public.lead_sources FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: users pl_ops_read_users; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY pl_ops_read_users ON public.users FOR SELECT USING (((public.app_user_role())::text = 'OPS'::text));


--
-- Name: policies; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;

--
-- Name: policy_commissions; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.policy_commissions ENABLE ROW LEVEL SECURITY;

--
-- Name: recruiting_candidates rc_recruiter_insert; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY rc_recruiter_insert ON public.recruiting_candidates FOR INSERT WITH CHECK ((((public.app_user_role())::text = 'ADMIN'::text) OR ((public.app_user_role())::text = 'RECRUITER'::text)));


--
-- Name: recruiting_candidates rc_recruiter_select; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY rc_recruiter_select ON public.recruiting_candidates FOR SELECT USING ((((public.app_user_role())::text = 'ADMIN'::text) OR (((public.app_user_role())::text = 'RECRUITER'::text) AND ((assigned_recruiter_id IS NULL) OR (assigned_recruiter_id = public.app_user_id())))));


--
-- Name: recruiting_candidates rc_recruiter_update; Type: POLICY; Schema: public; Owner: neondb_owner
--

CREATE POLICY rc_recruiter_update ON public.recruiting_candidates FOR UPDATE USING ((((public.app_user_role())::text = 'ADMIN'::text) OR (((public.app_user_role())::text = 'RECRUITER'::text) AND ((assigned_recruiter_id IS NULL) OR (assigned_recruiter_id = public.app_user_id()))))) WITH CHECK ((((public.app_user_role())::text = 'ADMIN'::text) OR ((public.app_user_role())::text = 'RECRUITER'::text)));


--
-- Name: recruiting_candidates; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.recruiting_candidates ENABLE ROW LEVEL SECURITY;

--
-- Name: tasks; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: neondb_owner
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--

\unrestrict 4wWscqufbBhoR2ZutzVeQuMQXf8JapuUkBQ3N5uUAYBiA69bn3Ogok5V2aR7n5Q

