package com.enonic.app.contentstudio.json.content;

import com.enonic.app.contentstudio.rest.resource.schema.content.ContentTypeIconUrlResolver;
import com.enonic.xp.content.ContentDependenciesAggregation;
import com.enonic.xp.schema.content.ContentTypeName;

public class DependenciesAggregationJson
{
    private final String type;

    private final Long count;

    private final String iconUrl;

    private final String title;

    public DependenciesAggregationJson( final ContentDependenciesAggregation aggregation,
                                        final ContentTypeIconUrlResolver contentTypeIconUrlResolver, final String title )
    {
        this.type = aggregation.getType().toString();
        this.count = aggregation.getCount();
        this.iconUrl = contentTypeIconUrlResolver.resolve( ContentTypeName.from( this.type ) );
        this.title = title;
    }

    public String getType()
    {
        return type;
    }

    public long getCount()
    {
        return count;
    }

    public String getIconUrl()
    {
        return iconUrl;
    }

    public String getTitle()
    {
        return title;
    }
}
