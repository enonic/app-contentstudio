import { useEffect } from 'react';
import { loadIssueDialogComments } from '../../../model/commands/comments';
import { loadIssueDialogIssue } from '../../../model/commands/issue';

export const useIssueDialogData = (issueId: string | undefined, hasIssueData: boolean): void => {
    useEffect(() => {
        if (!issueId || hasIssueData) {
            return;
        }
        void loadIssueDialogIssue(issueId);
    }, [issueId, hasIssueData]);

    useEffect(() => {
        if (!issueId) {
            return;
        }
        void loadIssueDialogComments(issueId);
    }, [issueId]);
};
