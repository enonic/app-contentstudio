package com.enonic.app.contentstudio.rest.resource.content;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import com.enonic.app.contentstudio.rest.resource.content.json.ContentSelectorQueryJson;
import com.enonic.xp.app.ApplicationWildcardMatcher;
import com.enonic.xp.content.Content;
import com.enonic.xp.content.ContentId;
import com.enonic.xp.content.ContentPath;
import com.enonic.xp.content.ContentQuery;
import com.enonic.xp.content.ContentService;
import com.enonic.xp.content.Mixin;
import com.enonic.xp.content.Mixins;
import com.enonic.xp.data.PropertyTree;
import com.enonic.xp.icon.Icon;
import com.enonic.xp.schema.content.ContentType;
import com.enonic.xp.schema.content.ContentTypeName;
import com.enonic.xp.schema.content.ContentTypeNames;
import com.enonic.xp.schema.content.ContentTypeService;
import com.enonic.xp.schema.content.ContentTypes;
import com.enonic.xp.schema.mixin.MixinName;
import com.enonic.xp.security.PrincipalKey;
import com.enonic.xp.site.Site;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

public class ContentSelectorQueryJsonToContentQueryConverterTest
{

    private ContentService contentService;

    private ContentTypeService contentTypeService;

    private final String currentTime = "2013-08-23T12:55:09.162Z";

    @BeforeEach
    public void setUp()
    {
        contentService = Mockito.mock( ContentService.class );
        contentTypeService = Mockito.mock( ContentTypeService.class );
    }

    @Test
    public void testSelectorQueryWithFewAllowPaths()
    {
        Mockito.when( contentTypeService.getAll() ).thenReturn( ContentTypes.from( createContentType( "myApplication:comment" ) ) );

        final Content content = createContent( "content-id", "my-content", ContentTypeName.folder() );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        final List<String> contentTypeNames = new ArrayList();
        contentTypeNames.add( "myApplication:comment" );

        final List<String> allowPaths = new ArrayList();
        allowPaths.add( "*" );
        allowPaths.add( "/path/to/parent" );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", contentTypeNames, allowPaths, "testapp" );
        ContentSelectorQueryJsonToContentQueryConverter processor = ContentSelectorQueryJsonToContentQueryConverter.create()
            .contentQueryJson( contentQueryJson )
            .contentService( contentService )
            .contentTypeService( contentTypeService )
            .build();

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals( ContentTypeNames.from( "myApplication:comment" ), contentQuery.getContentTypes() );
        assertEquals( "(_path LIKE '/content/*' OR _path LIKE '/content/path/to/parent*')", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testPathsWithSiteResolved()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.folder() );

        final Site site = createSite( "site-id", "my-site" );

        final List<String> allowPaths = new ArrayList();
        allowPaths.add( "${site}/path1" );
        allowPaths.add( "${site}/path2/path3" );
        allowPaths.add( "parent-path/child-path" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        Mockito.when( contentService.getNearestSite( Mockito.isA( ContentId.class ) ) ).thenReturn( site );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(), allowPaths,
                                          null );
        ContentSelectorQueryJsonToContentQueryConverter processor = ContentSelectorQueryJsonToContentQueryConverter.create()
            .contentQueryJson( contentQueryJson )
            .contentService( contentService )
            .contentTypeService( contentTypeService )
            .build();

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals(
            "((_path LIKE '/content/my-site/path1*' OR _path LIKE '/content/my-site/path2/path3*') OR _path LIKE '/content/parent-path/child-path*')",
            contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testBareSiteWildcardMatchesSiteAndSubtree()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.folder() );

        final Site site = createSite( "site-id", "my-site" );

        final List<String> allowPaths = List.of( "${site}" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        Mockito.when( contentService.getNearestSite( Mockito.isA( ContentId.class ) ) ).thenReturn( site );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(), allowPaths, null );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertEquals( "(_path LIKE '/content/my-site' OR _path LIKE '/content/my-site/*')", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testBareSiteWildcardWithoutSiteMatchesWholeRepository()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.folder() );

        final List<String> allowPaths = List.of( "${site}" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        Mockito.when( contentService.getNearestSite( Mockito.isA( ContentId.class ) ) ).thenReturn( null );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(), allowPaths, null );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertEquals( "_path LIKE '/content/*'", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testSiteSubtreeWildcardMatchesDescendantsOnly()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.folder() );

        final Site site = createSite( "site-id", "my-site" );

        final List<String> allowPaths = List.of( "${site}/*" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        Mockito.when( contentService.getNearestSite( Mockito.isA( ContentId.class ) ) ).thenReturn( site );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(), allowPaths, null );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertEquals( "_path LIKE '/content/my-site/*'", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testPathWithAllowTypePassedFromJson()
    {
        Mockito.when( contentTypeService.getAll() )
            .thenReturn( ContentTypes.from( createContentType( "myApplication:type1" ), createContentType( "myApplication:type2" ) ) );

        final Content content = createContent( "content-id", "my-content", ContentTypeName.shortcut() );

        final List<String> allowPaths = new ArrayList();
        allowPaths.add( "parent-path/child-path" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        final List<String> allowTypesFromJson = Arrays.asList( "myApplication:type1", "myApplication:type2", "myApplication:type2" );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", allowTypesFromJson, allowPaths, null );
        ContentSelectorQueryJsonToContentQueryConverter processor = ContentSelectorQueryJsonToContentQueryConverter.create()
            .contentQueryJson( contentQueryJson )
            .contentService( contentService )
            .contentTypeService( contentTypeService )
            .build();

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals( ContentTypeNames.from( "myApplication:type1", "myApplication:type2", "myApplication:type2" ),
                      contentQuery.getContentTypes() );
        assertEquals( "_path LIKE '/content/parent-path/child-path*'", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testNullSiteResolved()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.shortcut() );

        final List<String> allowPaths = new ArrayList<>();
        allowPaths.add( "${site}/*" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        Mockito.when( contentService.getNearestSite( Mockito.isA( ContentId.class ) ) ).thenReturn( null );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(), allowPaths,
                                          "testapp" );
        ContentSelectorQueryJsonToContentQueryConverter processor = ContentSelectorQueryJsonToContentQueryConverter.create()
            .contentQueryJson( contentQueryJson )
            .contentService( contentService )
            .build();

        final ContentQuery contentQuery = processor.createQuery();
        assertEquals( "_path LIKE '/content/*'", contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testQueryWithSearchAndNoPaths()
    {
        final Content content = createContent( "content-id", "my-content", ContentTypeName.media() );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        ContentSelectorQueryJson contentQueryJson = new ContentSelectorQueryJson(
            "(fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND')) " +
                "ORDER BY _modifiedTime DESC", 0, 100, "summary", "content-id", "inputName", Collections.emptyList(),
            Collections.emptyList(),  null );
        ContentSelectorQueryJsonToContentQueryConverter processor = getProcessor( contentQueryJson );

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals(
            "(fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND')) ORDER BY _modifiedtime DESC",
            contentQuery.getQueryExpr().toString() );
    }

    private ContentSelectorQueryJsonToContentQueryConverter getProcessor( final ContentSelectorQueryJson json )
    {
        return ContentSelectorQueryJsonToContentQueryConverter.create()
            .contentQueryJson( json )
            .contentService( contentService )
            .contentTypeService( contentTypeService )
            .build();
    }

    @Test
    public void testQueryWithSearch()
    {
        Mockito.when( contentTypeService.getAll() ).thenReturn( ContentTypes.from( createContentType( "myApplication:comment" ) ) );

        final Content content = createContent( "content-id", "my-content", ContentTypeName.shortcut() );

        final List<String> allowPaths = new ArrayList();
        allowPaths.add( "/*" );

        final List<String> contentTypeNames = new ArrayList();
        contentTypeNames.add( "myApplication:comment" );

        Mockito.when( contentService.getById( Mockito.isA( ContentId.class ) ) ).thenReturn( content );

        ContentSelectorQueryJson contentQueryJson = new ContentSelectorQueryJson(
            "(fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND')) " +
                "ORDER BY _modifiedTime DESC", 0, 100, "summary", "content-id", "inputName", contentTypeNames, allowPaths, null );
        ContentSelectorQueryJsonToContentQueryConverter processor = getProcessor( contentQueryJson );

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals( ContentTypeNames.from( "myApplication:comment" ), contentQuery.getContentTypes() );
        assertEquals( "(_path LIKE '/content/*' AND (fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') " +
                          "OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND'))) ORDER BY _modifiedtime DESC",
                      contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testNoContentAndNoAppKey()
    {
        Mockito.when( contentTypeService.getAll() ).thenReturn( ContentTypes.from( createContentType( "myApplication:comment" ) ) );

        final List<String> allowPaths = new ArrayList();
        allowPaths.add( "${site}/path1" );

        final List<String> contentTypeNames = new ArrayList();
        contentTypeNames.add( "myApplication:comment" );

        ContentSelectorQueryJson contentQueryJson = new ContentSelectorQueryJson(
            "(fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND')) " +
                "ORDER BY _modifiedTime DESC", 0, 100, "summary", "content-id", "inputName", contentTypeNames, allowPaths,  null );
        ContentSelectorQueryJsonToContentQueryConverter processor = getProcessor( contentQueryJson );

        final ContentQuery contentQuery = processor.createQuery();

        assertEquals( 0, contentQuery.getFrom() );
        assertEquals( 100, contentQuery.getSize() );
        assertEquals( ContentTypeNames.from( "myApplication:comment" ), contentQuery.getContentTypes() );
        assertEquals( "(_path LIKE '/content/path1*' AND (fulltext('displayName^5,_name^3,_alltext', 'check', 'AND') " +
                          "OR ngram('displayName^5,_name^3,_alltext', 'check', 'AND'))) ORDER BY _modifiedtime DESC",
                      contentQuery.getQueryExpr().toString() );
    }

    @Test
    public void testAllowTypeThatMatchesNoContentType()
    {
        Mockito.when( contentTypeService.getAll() ).thenReturn( ContentTypes.from( createContentType( "myApplication:comment" ) ) );

        final List<String> contentTypeNames = List.of( "myApplication:ghost" );

        final List<String> allowPaths = List.of( "/path/to/parent" );

        ContentSelectorQueryJson contentQueryJson = new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName",
                                                                                  contentTypeNames, allowPaths, "myApplication" );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertFalse( contentQuery.getContentTypes().isEmpty() );
        assertFalse( contentQuery.getContentTypes().contains( ContentTypeName.from( "myApplication:comment" ) ) );
    }

    @Test
    public void testAllowTypeIgnoresCase()
    {
        Mockito.when( contentTypeService.getAll() )
            .thenReturn( ContentTypes.from( createContentType( "myApplication:Artikkel" ), createContentType( "myApplication:comment" ) ) );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", List.of( "myapplication:artikkel" ),
                                          List.of( "/path/to/parent" ), "myApplication" );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertEquals( ContentTypeNames.from( "myApplication:Artikkel" ), contentQuery.getContentTypes() );
    }

    @Test
    public void testAllowTypeWithAppWildcardIgnoresCase()
    {
        Mockito.when( contentTypeService.getAll() )
            .thenReturn( ContentTypes.from( createContentType( "myApplication:Artikkel" ), createContentType( "myApplication:comment" ) ) );

        ContentSelectorQueryJson contentQueryJson =
            new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName", List.of( "${app}:ART*", "COMMENT" ),
                                          List.of( "/path/to/parent" ), "myApplication" );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertEquals( ContentTypeNames.from( "myApplication:Artikkel", "myApplication:comment" ), contentQuery.getContentTypes() );
    }

    @Test
    public void testAllowTypeWildcardThatMatchesNoContentType()
    {
        Mockito.when( contentTypeService.getAll() ).thenReturn( ContentTypes.from( createContentType( "otherApplication:article" ) ) );

        final List<String> contentTypeNames = List.of( "myApplication:*" );

        final List<String> allowPaths = List.of( "/path/to/parent" );

        ContentSelectorQueryJson contentQueryJson = new ContentSelectorQueryJson( "", 0, 100, "summary", "content-id", "inputName",
                                                                                  contentTypeNames, allowPaths, "myApplication" );

        final ContentQuery contentQuery = getProcessor( contentQueryJson ).createQuery();

        assertFalse( contentQuery.getContentTypes().isEmpty() );
    }

    private Content createContent( final String id, final String name, final ContentTypeName contentTypeName )
    {
        final PropertyTree metadata = new PropertyTree();

        final Content parent1 = Content.create()
            .id( ContentId.from( id ) )
            .parentPath( ContentPath.ROOT )
            .name( "parent-content-1" )
            .valid( true )
            .createdTime( Instant.parse( this.currentTime ) )
            .creator( PrincipalKey.from( "user:system:admin" ) )
            .owner( PrincipalKey.from( "user:myStore:me" ) )
            .language( Locale.ENGLISH )
            .displayName( "My Content" )
            .modifiedTime( Instant.parse( this.currentTime ) )
            .modifier( PrincipalKey.from( "user:system:admin" ) )
            .type( contentTypeName )
            .mixins( Mixins.create().add( new Mixin( MixinName.from( "myApplication:myField" ), metadata ) ).build() )
            .build();

        final Content parent2 = Content.create()
            .id( ContentId.from( id ) )
            .parentPath( parent1.getPath() )
            .name( "parent-content-2" )
            .valid( true )
            .createdTime( Instant.parse( this.currentTime ) )
            .creator( PrincipalKey.from( "user:system:admin" ) )
            .owner( PrincipalKey.from( "user:myStore:me" ) )
            .language( Locale.ENGLISH )
            .displayName( "My Content" )
            .modifiedTime( Instant.parse( this.currentTime ) )
            .modifier( PrincipalKey.from( "user:system:admin" ) )
            .type( contentTypeName )
            .mixins( Mixins.create().add( new Mixin( MixinName.from( "myApplication:myField" ), metadata ) ).build() )
            .build();

        return Content.create()
            .id( ContentId.from( id ) )
            .parentPath( parent2.getPath() )
            .name( name )
            .valid( true )
            .createdTime( Instant.parse( this.currentTime ) )
            .creator( PrincipalKey.from( "user:system:admin" ) )
            .owner( PrincipalKey.from( "user:myStore:me" ) )
            .language( Locale.ENGLISH )
            .displayName( "My Content" )
            .modifiedTime( Instant.parse( this.currentTime ) )
            .modifier( PrincipalKey.from( "user:system:admin" ) )
            .type( contentTypeName )
            .mixins( Mixins.create().add( new Mixin( MixinName.from( "myApplication:myField" ), metadata ) ).build() )
            .build();
    }

    private Site createSite( final String id, final String name )
    {
        return Site.create()
            .id( ContentId.from( id ) )
            .parentPath( ContentPath.ROOT )
            .name( name )
            .valid( true )
            .createdTime( Instant.parse( this.currentTime ) )
            .creator( PrincipalKey.from( "user:system:admin" ) )
            .owner( PrincipalKey.from( "user:myStore:me" ) )
            .language( Locale.ENGLISH )
            .displayName( "My Content" )
            .modifiedTime( Instant.parse( this.currentTime ) )
            .modifier( PrincipalKey.from( "user:system:admin" ) )
            .type( ContentTypeName.site() )
            .build();
    }

    private ContentType createContentType( String name )
    {
        return ContentType.create()
            .superType( ContentTypeName.structured() )
            .title( "My type" )
            .name( name )
            .icon( Icon.from( new byte[]{123}, "image/gif", Instant.now() ) )
            .build();
    }
}
