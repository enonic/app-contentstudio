import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../main/resources/apis/session/session.js', import.meta.url), 'utf8');

function handler(user) {
    const context = {
        exports: {},
        require: () => ({ getUser: () => user, getMemberships: () => [{ key: 'role:system.admin' }] }),
        __: { newBean: () => ({ getTimeoutMillis: () => 1_800_000 }) },
    };
    vm.runInNewContext(source, context);
    return context.exports.post;
}

test('renewal returns effective timeout and the current identity without session identifiers', () => {
    const post = handler({ key: 'user:system:alice' });
    const result = post({ contentType: 'application/json;charset=UTF-8' });
    assert.equal(result.status, 200);
    assert.equal(result.headers['Cache-Control'], 'no-store');
    assert.deepEqual(JSON.parse(JSON.stringify(result.body)), {
        user: { key: 'user:system:alice' },
        principals: [{ key: 'role:system.admin' }],
        timeoutMs: 1_800_000,
    });
});

test('renewal rejects form posts and anonymous requests', () => {
    const post = handler(null);
    assert.equal(post({ contentType: 'application/x-www-form-urlencoded' }).status, 415);
    assert.equal(post({ contentType: 'application/json' }).status, 401);
});
