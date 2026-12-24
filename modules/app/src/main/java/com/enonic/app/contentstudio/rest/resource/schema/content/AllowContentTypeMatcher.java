package com.enonic.app.contentstudio.rest.resource.schema.content;

import java.util.Collection;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.regex.Pattern;

import com.enonic.xp.app.ApplicationKey;
import com.enonic.xp.schema.content.ContentTypeName;

/**
 * Matches content type names against the <code>allowContentType</code> patterns of a selector input.
 * Follows the pattern rules of {@link com.enonic.xp.app.ApplicationWildcardMatcher}, but ignores the case.
 */
public final class AllowContentTypeMatcher
{
    private static final String APP_WILDCARD = "${app}";

    private static final String SPECIAL_CHARACTERS = ":\\^$.|?*+()[{";

    private AllowContentTypeMatcher()
    {
    }

    public static Optional<Predicate<ContentTypeName>> anyOf( final ApplicationKey applicationKey, final Collection<String> patterns )
    {
        return patterns.stream().map( pattern -> createPredicate( applicationKey, pattern ) ).reduce( Predicate::or );
    }

    private static Predicate<ContentTypeName> createPredicate( final ApplicationKey applicationKey, final String pattern )
    {
        final String withApp = isFullExpression( pattern ) ? pattern : APP_WILDCARD + ":" + pattern;
        final String regex = withApp.replace( APP_WILDCARD, Pattern.quote( applicationKey.getName() ) ).replace( "*", ".*" );
        final Predicate<String> matches = Pattern.compile( regex, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE ).asMatchPredicate();

        return name -> matches.test( name.toString() );
    }

    private static boolean isFullExpression( final String pattern )
    {
        return pattern.chars().anyMatch( ch -> SPECIAL_CHARACTERS.indexOf( ch ) >= 0 );
    }
}
