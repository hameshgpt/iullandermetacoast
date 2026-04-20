import { test, describe } from 'node:test';
import assert from 'node:assert';
import { createPolicySchema, updatePolicySchema } from '@/lib/validators/policies';

describe('Validation Proof', () => {
    test('fails when issued_product_variant is missing on create', () => {
        const payload = {
            application_id: '123e4567-e89b-12d3-a456-426614174000',
            policy_number: 'TEST-123',
            carrier_id: '31308d14-2220-4482-805c-7a8c1075152a',
            status: 'IN_FORCE'
        };
        const result = createPolicySchema.safeParse(payload);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            console.log("Create Error Path:", result.error.issues[0].path);
            assert.strictEqual(result.error.issues.some(e => e.path.includes('issued_product_variant')), true);
        }
    });

    test('fails when carrier_id is missing on create', () => {
        const payload = {
            application_id: '123e4567-e89b-12d3-a456-426614174000',
            policy_number: 'TEST-123',
            status: 'IN_FORCE',
            issued_product_variant: 'STANDARD'
        };
        const result = createPolicySchema.safeParse(payload);
        assert.strictEqual(result.success, false);
        if (!result.success) {
            assert.strictEqual(result.error.issues.some(e => e.path.includes('carrier_id')), true);
        }
    });

    test('succeeds when issued_product_variant and carrier_id are present', () => {
        const payload = {
            application_id: '123e4567-e89b-12d3-a456-426614174000',
            policy_number: 'TEST-123',
            carrier_id: '31308d14-2220-4482-805c-7a8c1075152a',
            status: 'IN_FORCE',
            issued_product_variant: 'STANDARD'
        };
        const result = createPolicySchema.safeParse(payload);
        assert.strictEqual(result.success, true);
    });
});
