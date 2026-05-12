import { GenericExceptionTable } from './GenericExceptionTable';

export function AutomationExceptionsTable() {
    return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/automations" />;
}
