var auth = require('/lib/xp/auth');

// This request intentionally renews the session. It is called only after an explicit user action.
exports.post = function (request) {
    if ((request.contentType || '').split(';')[0] !== 'application/json') {
        return { status: 415 };
    }

    var user = auth.getUser();
    if (!user) {
        return { status: 401 };
    }

    var session = __.newBean('com.enonic.app.contentstudio.session.SessionInfoBean');
    return {
        status: 200,
        contentType: 'application/json',
        headers: { 'Cache-Control': 'no-store' },
        body: {
            user: user,
            principals: auth.getMemberships(user.key, true),
            timeoutMs: session.getTimeoutMillis(),
        },
    };
};
