package com.enonic.app.contentstudio.rest.resource.content.task;

public class MarkAsReadyRunnableTaskResult
    extends RunnableTaskResult
{

    private MarkAsReadyRunnableTaskResult( Builder builder )
    {
        super( builder );
    }

    @Override
    public String getMessage()
    {
        return new MarkAsReadyTaskMessageGenerator().generate( this );
    }

    public static Builder create()
    {
        return new Builder();
    }

    public static class Builder
        extends RunnableTaskResult.Builder<Builder>
    {
        private Builder()
        {
            super();
        }

        @Override
        public MarkAsReadyRunnableTaskResult build()
        {
            return new MarkAsReadyRunnableTaskResult( this );
        }
    }
}
