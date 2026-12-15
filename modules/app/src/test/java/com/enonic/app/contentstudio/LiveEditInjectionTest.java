package com.enonic.app.contentstudio;

import java.util.List;
import java.util.Locale;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;

import com.google.common.base.Charsets;
import com.google.common.io.Resources;

import jakarta.servlet.http.HttpServletRequest;

import com.enonic.xp.portal.PortalRequest;
import com.enonic.xp.portal.PortalResponse;
import com.enonic.xp.portal.RenderMode;
import com.enonic.xp.portal.postprocess.HtmlTag;
import com.enonic.xp.portal.url.AssetUrlParams;
import com.enonic.xp.portal.url.PortalUrlService;
import com.enonic.xp.project.ProjectName;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.withSettings;

@ExtendWith(MockitoExtension.class)
class LiveEditInjectionTest
{
    PortalRequest portalRequest;

    PortalResponse portalResponse;

    LiveEditInjection injection;

    PortalUrlService portalUrlService;

    private HttpServletRequest request;

    @BeforeEach
    public void setup()
    {
        this.portalRequest = new PortalRequest();
        this.portalResponse = PortalResponse.create().build();
        this.request = mockCurrentContextHttpRequest();

        this.portalUrlService = mock( PortalUrlService.class );
        this.injection = new LiveEditInjection( portalUrlService );
    }

    @Test
    public void testNoInjection()
    {
        this.portalRequest.setMode( RenderMode.EDIT );

        final List<String> result1 = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.HEAD_END );
        assertNull( result1 );

        final List<String> result2 = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_BEGIN );
        assertNull( result2 );

        final List<String> result3 = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.HEAD_BEGIN );
        assertNull( result3 );

        this.portalRequest.setMode( RenderMode.LIVE );

        final List<String> result4 = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNull( result4 );
    }

    @Test
    public void testInjectBodyEnd()
        throws Exception
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.EDIT );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );

        final String result = list.get( 0 );
        assertNotNull( result );
        final String nonce = this.portalRequest.getContentSecurityPolicy().nonceScriptSrc();
        assertEquals( readResource( "liveEditInjectionBodyEnd.html" ).trim().replace( "{{nonce}}", nonce ), result.trim() );
    }

    @Test
    public void testInjectInlineBodyEndAddsScriptSrcSelfForTheViewer()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );

        final String result = list.get( 0 );
        assertFalse( result.contains( "nonce" ) );
        assertEquals( "base-uri 'self'; script-src 'self'", this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    @Test
    public void testInjectInlineBodyEndForcesScriptSrcSelfOverAStrictPage()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        this.portalRequest.getContentSecurityPolicy().add( "script-src", "'none'" );

        this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );

        // the injected viewer must run even over a page that declared script-src 'none'
        assertEquals( "base-uri 'self'; script-src 'self'", this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    @Test
    public void testInjectInlineBodyEndDoesNotStampANonceForANonceOnlyPage()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        // a nonce without 'strict-dynamic' does not defeat 'self', which already admits the same-origin
        // viewer, so no nonce is stamped on it
        this.portalRequest.getContentSecurityPolicy().nonceScriptSrc();

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );
        assertFalse( list.get( 0 ).contains( "nonce" ) );
    }

    @Test
    public void testInjectInlineBodyEndStampsThePageNonceUnderStrictDynamic()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        final String nonce = this.portalRequest.getContentSecurityPolicy().nonceScriptSrc();
        this.portalRequest.getContentSecurityPolicy().add( "script-src", "'strict-dynamic'" );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );
        // 'strict-dynamic' ignores 'self', so the viewer must carry the page's nonce to load
        assertTrue( list.get( 0 ).contains( " nonce=\"" + nonce + "\"" ) );
    }

    @Test
    public void testInjectInlineBodyEndMintsANonceForAHashBasedStrictPage()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        // a hash-based 'strict-dynamic' page has no nonce of its own and ignores 'self'
        this.portalRequest.getContentSecurityPolicy().add( "script-src", "'strict-dynamic'", "'sha256-abc'" );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );
        final String nonce = this.portalRequest.getContentSecurityPolicy().nonceScriptSrc();
        assertTrue( list.get( 0 ).contains( " nonce=\"" + nonce + "\"" ) );
        assertTrue( this.portalRequest.getContentSecurityPolicy().serialize().contains( "'nonce-" + nonce + "'" ) );
    }

    @Test
    public void testInjectInlineBodyEndMirrorsSelfIntoADeclaredScriptSrcElem()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        this.portalRequest.getContentSecurityPolicy().add( "script-src-elem", "https://cdn.example.com" );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );
        assertFalse( list.get( 0 ).contains( "nonce" ) );
        // script-src-elem governs script elements, so 'self' is mirrored into it for the viewer
        assertEquals( "base-uri 'self'; script-src 'self'; script-src-elem https://cdn.example.com 'self'",
                      this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    @Test
    public void testInjectInlineBodyEndWiresNonceIntoScriptSrcElemUnderStrictDynamic()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        this.portalRequest.getContentSecurityPolicy().add( "script-src-elem", "'strict-dynamic'", "'sha256-abc'" );

        final List<String> list = this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );
        assertNotNull( list );
        final String nonce = this.portalRequest.getContentSecurityPolicy().nonceScriptSrcElem();
        assertTrue( list.get( 0 ).contains( " nonce=\"" + nonce + "\"" ) );
        assertTrue( this.portalRequest.getContentSecurityPolicy().serialize().contains( "'nonce-" + nonce + "'" ) );
    }

    @Test
    public void testInjectInlineBodyEndForcesBaseUriSelfOverAPageDeclaredBaseUri()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        // a page that allows its public domain in base-uri would let its <base href> re-root viewer.js
        this.portalRequest.getContentSecurityPolicy().add( "base-uri", "https://www.my-site.com" );

        this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );

        assertEquals( "base-uri 'self'; script-src 'self'", this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    @Test
    public void testInjectInlineBodyEndKeepsAPageDeclaredBaseUriNone()
    {
        mockPortalUrlService();
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.setRawRequest( this.request );
        this.portalRequest.setRepositoryId( ProjectName.from( "myproject" ).getRepoId() );
        this.portalRequest.getContentSecurityPolicy().add( "base-uri", "'none'" );

        this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.BODY_END );

        assertEquals( "base-uri 'none'; script-src 'self'", this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    @Test
    public void testNoInjectionInInlineModeLeavesBaseUriUntouched()
    {
        this.portalRequest.setMode( RenderMode.INLINE );
        this.portalRequest.getContentSecurityPolicy().add( "base-uri", "https://www.my-site.com" );

        // nothing is injected at this tag, so the page's own base-uri is not taken over
        assertNull( this.injection.inject( this.portalRequest, this.portalResponse, HtmlTag.HEAD_END ) );
        assertEquals( "base-uri https://www.my-site.com", this.portalRequest.getContentSecurityPolicy().serialize() );
    }

    private HttpServletRequest mockCurrentContextHttpRequest()
    {
        final HttpServletRequest req = mock( HttpServletRequest.class, withSettings().lenient() );

        when( req.getScheme() ).thenReturn( "http" );
        when( req.getServerName() ).thenReturn( "localhost" );
        when( req.getLocalPort() ).thenReturn( 80 );
        when( req.getLocale() ).thenReturn( Locale.forLanguageTag( "no" ) );

        return req;
    }

    private String readResource( final String resourceName )
        throws Exception
    {
        return Resources.toString( getClass().getResource( resourceName ), Charsets.UTF_8 );
    }

    private void mockPortalUrlService() {
        when( portalUrlService.assetUrl( Mockito.any( AssetUrlParams.class ) ) ).thenReturn( "/_/asset/com.enonic.app.contentstudio" );
    }
}
