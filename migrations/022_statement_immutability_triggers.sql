BEGIN;

CREATE OR REPLACE FUNCTION check_statement_line_immutability()
RETURNS TRIGGER AS $$
DECLARE
    stmt_status TEXT;
    bypass_enabled TEXT;
BEGIN
    bypass_enabled := COALESCE(current_setting('mcf.bypass_immutability', true), 'false');

    IF TG_TABLE_NAME = 'producer_statement_lines' THEN
        IF TG_OP = 'INSERT' THEN
            SELECT status INTO stmt_status
            FROM producer_statements
            WHERE id = NEW.producer_statement_id;
        ELSE
            SELECT status INTO stmt_status
            FROM producer_statements
            WHERE id = OLD.producer_statement_id;
        END IF;
    ELSIF TG_TABLE_NAME = 'agency_statement_lines' THEN
        IF TG_OP = 'INSERT' THEN
            SELECT status INTO stmt_status
            FROM agency_statements
            WHERE id = NEW.agency_statement_id;
        ELSE
            SELECT status INTO stmt_status
            FROM agency_statements
            WHERE id = OLD.agency_statement_id;
        END IF;
    END IF;

    IF stmt_status IS NULL THEN
        RAISE EXCEPTION 'Could not resolve parent statement status for immutability check. Invalid parent statement ID.';
    END IF;

    IF stmt_status IN ('LOCKED', 'FINALIZED', 'PAID') THEN
        IF bypass_enabled <> 'true' THEN
            RAISE EXCEPTION 'Cannot modify statement lines for a % statement without explicit admin repair bypass.', stmt_status;
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_producer_statement_lines_immutability ON producer_statement_lines;
CREATE TRIGGER trg_producer_statement_lines_immutability
BEFORE INSERT OR UPDATE OR DELETE ON producer_statement_lines
FOR EACH ROW EXECUTE FUNCTION check_statement_line_immutability();

DROP TRIGGER IF EXISTS trg_agency_statement_lines_immutability ON agency_statement_lines;
CREATE TRIGGER trg_agency_statement_lines_immutability
BEFORE INSERT OR UPDATE OR DELETE ON agency_statement_lines
FOR EACH ROW EXECUTE FUNCTION check_statement_line_immutability();

COMMIT;
