package com.enonic.app.contentstudio.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.junit.jupiter.api.Test;

import com.enonic.xp.portal.PortalRequest;
import com.enonic.xp.script.bean.BeanContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SessionInfoBeanTest
{
    @Test
    void usesEffectiveSessionTimeout()
    {
        final HttpSession session = mock( HttpSession.class );
        when( session.getMaxInactiveInterval() ).thenReturn( 1800 );
        assertEquals( 1_800_000L, createBean( session ).getTimeoutMillis() );
    }

    @Test
    void supportsSessionsWithoutTimeout()
    {
        final HttpSession session = mock( HttpSession.class );
        when( session.getMaxInactiveInterval() ).thenReturn( -1 );
        assertEquals( 0L, createBean( session ).getTimeoutMillis() );
    }

    @Test
    void doesNotCreateSession()
    {
        assertEquals( 0L, createBean( null ).getTimeoutMillis() );
    }

    private SessionInfoBean createBean( final HttpSession session )
    {
        final HttpServletRequest rawRequest = mock( HttpServletRequest.class );
        when( rawRequest.getSession( false ) ).thenReturn( session );
        final PortalRequest request = new PortalRequest();
        request.setRawRequest( rawRequest );
        final BeanContext context = mock( BeanContext.class );
        when( context.getBinding( PortalRequest.class ) ).thenReturn( () -> request );
        final SessionInfoBean bean = new SessionInfoBean();
        bean.initialize( context );
        return bean;
    }
}
