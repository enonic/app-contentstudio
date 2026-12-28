package com.enonic.app.contentstudio.rest.resource.content.task;

import java.util.List;

import com.enonic.app.contentstudio.json.task.AbstractRunnableTask;
import com.enonic.app.contentstudio.rest.resource.content.json.MarkAsReadyJson;
import com.enonic.xp.content.Content;
import com.enonic.xp.content.ContentId;
import com.enonic.xp.content.ContentIds;
import com.enonic.xp.content.ContentService;
import com.enonic.xp.content.UpdateWorkflowParams;
import com.enonic.xp.content.WorkflowInfo;
import com.enonic.xp.task.ProgressReporter;
import com.enonic.xp.task.TaskId;
import com.enonic.xp.task.TaskService;

public class MarkAsReadyRunnableTask
    extends AbstractRunnableTask
{
    private final MarkAsReadyJson params;

    private MarkAsReadyRunnableTask( Builder builder )
    {
        super( builder );
        this.params = builder.params;
    }

    @Override
    public void run( final TaskId id, final ProgressReporter progressReporter )
    {
        final List<ContentId> contentIds =
            params.getContentIds().stream().map( ContentId::from ).filter( contentService::contentExists ).toList();

        final MarkAsReadyRunnableTaskResult.Builder resultBuilder = MarkAsReadyRunnableTaskResult.create();

        int count = 0;
        for ( final ContentId contentId : contentIds )
        {
            // One item that cannot be marked must not stop the others.
            try
            {
                resultBuilder.succeeded( markAsReady( contentId ).getPath() );
            }
            catch ( final Exception e )
            {
                resultBuilder.failed( ContentIds.from( contentId ) );
            }

            progressReporter.progress( ++count, contentIds.size() );
        }

        progressReporter.info( resultBuilder.build().toJson() );
    }

    private Content markAsReady( final ContentId contentId )
    {
        final UpdateWorkflowParams updateParams =
            UpdateWorkflowParams.create().contentId( contentId ).editor( edit -> edit.workflow = WorkflowInfo.ready() ).build();

        return contentService.updateWorkflow( updateParams ).getContent();
    }

    public static Builder create()
    {
        return new Builder();
    }

    public static class Builder
        extends AbstractRunnableTask.Builder
    {
        private MarkAsReadyJson params;

        public Builder params( MarkAsReadyJson params )
        {
            this.params = params;
            return this;
        }

        @Override
        public Builder description( String description )
        {
            super.description( description );
            return this;
        }

        @Override
        public Builder taskService( TaskService taskService )
        {
            super.taskService( taskService );
            return this;
        }

        @Override
        public Builder contentService( ContentService contentService )
        {
            super.contentService( contentService );
            return this;
        }

        @Override
        public MarkAsReadyRunnableTask build()
        {
            return new MarkAsReadyRunnableTask( this );
        }
    }
}
