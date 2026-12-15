package com.enonic.app.contentstudio.rest.resource.content.json;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import com.enonic.xp.content.ContentId;
import com.enonic.xp.content.ContentIds;

public class FindIdsByParentsResultJson
{
    private final Map<String, List<String>> idsByParent;

    private FindIdsByParentsResultJson( Builder builder )
    {
        idsByParent = new LinkedHashMap<>();
        builder.idsByParent.forEach( ( parentId, childrenIds ) -> idsByParent.put( parentId.toString(), childrenIds.stream()
            .map( ContentId::toString )
            .collect( Collectors.toList() ) ) );
    }

    public static Builder create()
    {
        return new Builder();
    }

    @SuppressWarnings("unused")
    public Map<String, List<String>> getIdsByParent()
    {
        return idsByParent;
    }

    public static final class Builder
    {

        private Map<ContentId, ContentIds> idsByParent = Map.of();

        private Builder()
        {
        }

        public Builder setIdsByParent( final Map<ContentId, ContentIds> idsByParent )
        {
            this.idsByParent = idsByParent;
            return this;
        }

        public FindIdsByParentsResultJson build()
        {
            return new FindIdsByParentsResultJson( this );
        }
    }
}
