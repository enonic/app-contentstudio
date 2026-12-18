`@enonic/input-types@0.8.0` is patched for Content Studio issue #11586:

- Give internal input components the ID of their visible `InputLabel` text, without help text or actions.
- Use that label for the built-in ComboBox.
- Expose fieldset, item set and option set titles as level-three headings, below the wizard's level-two tab headings.

The application tests in `SelectorInputLabels.test.tsx` and `FormHeadings.test.tsx` exercise the installed patch.
Remove this patch when these changes are available in a toolkit release.
