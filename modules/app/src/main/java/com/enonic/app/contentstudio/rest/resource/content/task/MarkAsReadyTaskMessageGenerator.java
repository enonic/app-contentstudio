package com.enonic.app.contentstudio.rest.resource.content.task;

class MarkAsReadyTaskMessageGenerator
    extends TaskMessageGenerator<MarkAsReadyRunnableTaskResult>
{
    @Override
    String getNoResultsMessage()
    {
        return "Nothing to mark as ready.";
    }

    // A failed item is known by its id only, so the failures are told by their number.
    @Override
    void appendMessageForSingleFailure( final StringBuilder builder, final MarkAsReadyRunnableTaskResult result )
    {
        builder.append( "Failed to mark 1 item as ready." );
    }

    @Override
    void appendMessageForMultipleFailure( final StringBuilder builder, final MarkAsReadyRunnableTaskResult result )
    {
        builder.append( String.format( "Failed to mark %s items as ready.", result.getFailureCount() ) );
    }

    @Override
    void appendMessageForSingleSuccess( final StringBuilder builder, final MarkAsReadyRunnableTaskResult result )
    {
        builder.append( String.format( "Item \"%s\" has been marked as ready.", result.getSucceeded().get( 0 ).getName() ) );
    }

    @Override
    void appendMessageForMultipleSuccess( final StringBuilder builder, final MarkAsReadyRunnableTaskResult result )
    {
        builder.append( String.format( "%s items have been marked as ready.", result.getSuccessCount() ) );
    }
}
