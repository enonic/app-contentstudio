package com.enonic.app.contentstudio.rest.resource.content.task;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import com.enonic.app.contentstudio.rest.resource.content.json.MarkAsReadyJson;
import com.enonic.xp.content.Content;
import com.enonic.xp.content.ContentId;
import com.enonic.xp.content.UpdateWorkflowParams;
import com.enonic.xp.content.UpdateWorkflowResult;
import com.enonic.xp.task.SubmitLocalTaskParams;
import com.enonic.xp.task.TaskId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;

class MarkAsReadyRunnableTaskTest
    extends AbstractRunnableTaskTest
{
    private MarkAsReadyJson params;

    @BeforeEach
    void setUp()
    {
        this.params = new MarkAsReadyJson();
        this.params.setContentIds( contents.stream().map( content -> content.getId().toString() ).toList() );

        Mockito.when( contentService.contentExists( Mockito.isA( ContentId.class ) ) ).thenReturn( true );
    }

    @Override
    protected MarkAsReadyRunnableTask createAndRunTask()
    {
        final MarkAsReadyRunnableTask task = MarkAsReadyRunnableTask.create()
            .params( params )
            .description( "Mark content as ready" )
            .taskService( taskService )
            .contentService( contentService )
            .build();

        task.run( TaskId.from( "taskId" ), progressReporter );

        return task;
    }

    @Test
    void create_message_multiple()
    {
        mockMarkable( contents.get( 0 ), contents.get( 1 ), contents.get( 2 ) );

        final MarkAsReadyRunnableTask task = createAndRunTask();
        task.createTaskResult();

        Mockito.verify( contentService, Mockito.times( 3 ) ).updateWorkflow( Mockito.isA( UpdateWorkflowParams.class ) );
        Mockito.verify( progressReporter ).progress( 1, 3 );
        Mockito.verify( progressReporter ).progress( 2, 3 );
        Mockito.verify( progressReporter ).progress( 3, 3 );
        Mockito.verify( taskService, Mockito.times( 1 ) ).submitLocalTask( any( SubmitLocalTaskParams.class ) );

        assertEquals( "{\"state\":\"SUCCESS\",\"message\":\"3 items have been marked as ready.\"}", getResultMessage() );
    }

    @Test
    void create_message_single()
    {
        params.setContentIds( List.of( "id1" ) );
        mockMarkable( contents.get( 0 ) );

        createAndRunTask();

        assertEquals( "{\"state\":\"SUCCESS\",\"message\":\"Item \\\"content1\\\" has been marked as ready.\"}", getResultMessage() );
    }

    @Test
    void create_message_partial_failure()
    {
        mockMarkable( contents.get( 0 ), contents.get( 2 ) );

        createAndRunTask();

        // The item that failed did not stop the one after it.
        Mockito.verify( progressReporter ).progress( 3, 3 );

        assertEquals(
            "{\"state\":\"WARNING\",\"message\":\"2 items have been marked as ready. Failed to mark 1 item as ready.\"}",
            getResultMessage() );
    }

    @Test
    void create_message_all_failed()
    {
        mockMarkable();

        createAndRunTask();

        assertEquals( "{\"state\":\"ERROR\",\"message\":\"Failed to mark 3 items as ready.\"}", getResultMessage() );
    }

    @Test
    void create_message_missing_content_skipped()
    {
        Mockito.when( contentService.contentExists( ContentId.from( "id2" ) ) ).thenReturn( false );
        mockMarkable( contents.get( 0 ), contents.get( 2 ) );

        createAndRunTask();

        Mockito.verify( contentService, Mockito.times( 2 ) ).updateWorkflow( Mockito.isA( UpdateWorkflowParams.class ) );
        Mockito.verify( progressReporter ).progress( 2, 2 );

        assertEquals( "{\"state\":\"SUCCESS\",\"message\":\"2 items have been marked as ready.\"}", getResultMessage() );
    }

    @Test
    void create_message_none()
    {
        Mockito.when( contentService.contentExists( Mockito.isA( ContentId.class ) ) ).thenReturn( false );

        createAndRunTask();

        Mockito.verify( contentService, Mockito.never() ).updateWorkflow( Mockito.isA( UpdateWorkflowParams.class ) );

        assertEquals( "{\"state\":\"WARNING\",\"message\":\"Nothing to mark as ready.\"}", getResultMessage() );
    }

    // Only the given contents can be marked: the update of any other one fails.
    private void mockMarkable( final Content... markable )
    {
        Mockito.when( contentService.updateWorkflow( Mockito.isA( UpdateWorkflowParams.class ) ) ).thenAnswer( invocation -> {
            final ContentId contentId = invocation.<UpdateWorkflowParams>getArgument( 0 ).getContentId();

            return Stream.of( markable )
                .filter( content -> content.getId().equals( contentId ) )
                .findFirst()
                .map( content -> UpdateWorkflowResult.create().content( content ).build() )
                .orElseThrow( () -> new IllegalStateException( "Cannot be modified" ) );
        } );
    }

    private String getResultMessage()
    {
        Mockito.verify( progressReporter ).info( contentQueryArgumentCaptor.capture() );

        return contentQueryArgumentCaptor.getValue();
    }
}
