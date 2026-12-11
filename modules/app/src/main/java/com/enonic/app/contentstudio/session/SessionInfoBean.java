package com.enonic.app.contentstudio.session;

import java.util.function.Supplier;

import jakarta.servlet.http.HttpSession;

import com.enonic.xp.portal.PortalRequest;
import com.enonic.xp.script.bean.BeanContext;
import com.enonic.xp.script.bean.ScriptBean;

/**
 * Reads the effective timeout of the authenticated HTTP session without changing its policy.
 */
public final class SessionInfoBean
    implements ScriptBean
{
    private Supplier<PortalRequest> request;

    @Override
    public void initialize( final BeanContext context )
    {
        this.request = context.getBinding( PortalRequest.class );
    }

    public long getTimeoutMillis()
    {
        final HttpSession session = this.request.get().getRawRequest().getSession( false );
        return session == null ? 0 : Math.max( 0L, session.getMaxInactiveInterval() * 1000L );
    }
}
