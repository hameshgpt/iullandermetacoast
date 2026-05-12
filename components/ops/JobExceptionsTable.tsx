import { GenericExceptionTable } from './GenericExceptionTable';
export function JobExceptionsTable() { return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/jobs" />; }