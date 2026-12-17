# Business spec — Excel Import and Export

## Outcome and scope

Authorized staff can use Excel to add or update Child records in bulk and download the Children list in a published layout. The first release delivers API support for the Children screen only. A trusted deployment operator publishes the XML templates; staff choose from the templates available for their screen and operation.

Import and Export remain separate, with their code and templates in separate `Import` and `Export` folders. The pilot ships at least two distinct, usable Import templates and two distinct, usable Export templates for Children. Application-side template authoring, workbook formats other than `.xlsx`, and support for other screens are outside this release.

## Rules and examples

### Templates and permissions

- Templates belong to one screen and one direction. For Import, XML defines which worksheet columns supply which Child fields. For Export, XML defines which fields appear and their output columns. Each template configures one data worksheet, title and subtitle, font family, font size, font style (including bold and italic), and the row that contains the column headers. The selected template governs the layout of a generated workbook and the data sheet, header row, and column mapping used to read an import workbook.
- A user with the screen's Import grant can select an Import template, download a blank workbook matching its layout, preview an import, and confirm it. The blank workbook contains the configured headings, formatting, and columns but no Child records.
- Access is granted separately per screen and direction. An Import grant does not confer Export, an Export grant does not confer Import, and a grant for another screen or ordinary catalog access does not confer either for Children. Administrators also need the corresponding grant. The application does not allow users to publish their own templates.

### Import

- An XML template declares the write modes it allows and its default. The user can keep that default or select another allowed mode: **non-overwrite** or **overwrite**. The user separately selects **summary-only** or **detailed** validation reporting.
- For keyed Children templates, the declared key is the system-generated Child ID. On a populated data row, a blank ID creates a new Child with a system-generated ID in either mode. An unknown nonblank ID or a nonblank ID repeated in the same workbook is an error in either mode. Names, birth dates, and parent phone numbers never determine a match.
- In **non-overwrite** mode, a row that matches an existing Child is skipped, counted as skipped, and leaves that Child unchanged. Workbook, layout, and ID checks still apply; values that would only have been written for a skipped row are not checked as a proposed update.
- In **overwrite** mode, a matched Child retains its ID. Only mapped fields can change. A blank mapped cell preserves the current value unless the template explicitly declares that a blank clears that field. Clearing is allowed only for a field that may be absent under the Children domain rules; a template cannot make a required field optional. Unmapped fields remain unchanged.
- New and updated records must meet the existing Children domain rules. The surname and middle name field (surname alone is accepted), given name, and a valid non-future date of birth are required. Saint name and parent phone remain optional, and a supplied phone number must be valid. Different children can share names, birth dates, or a parent phone. Completely blank data rows are ignored.
- Preview validates the selected workbook against the selected template and write mode and reports proposed creates, updates, intentional skips, and validation errors without writing any data. Summary-only shows the overall result and totals without individual errors or cell locations. Detailed shows the same summary plus errors with their worksheet row and column when attributable to a cell. Workbook-level errors, such as a missing configured worksheet, are described without invented cell locations.
- A successful preview does not save anything. The user must explicitly confirm the same workbook, the same template and template revision, and the same selected write mode. Without a successful matching preview, confirmation makes no changes. Changing any of those inputs requires a new preview before confirmation.
- Confirmation applies all eligible creates and updates together. If any validation or save error prevents the batch from being applied, none of its changes are saved. Intentional non-overwrite skips are not errors and do not prevent the eligible rows from being saved.

### Export

- A user with the Children Export grant can download the full Children list using the selected published Export template. The workbook contains only the fields mapped by that template and uses its configured layout.
- The default Export template includes only name fields. Birth dates and parent phone numbers appear only when the selected template explicitly maps the respective fields.

### Illustrative examples

- A basic Import template maps Child ID, surname and middle name, given name, and date of birth. A second layout adds saint name and parent phone and uses a different header row. Both layouts can create a Child from a populated row with a blank ID.
- A names-only Export template lists each Child's saint name, surname and middle name, and given name. An extended roster can also include date of birth or parent phone when mapped.
- In a workbook of fictitious records, one row matches an existing Child and another has a blank ID. Non-overwrite previews one skip and one create without changing either record. Adding an unknown ID on a third row prevents confirmation from saving the new Child.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | Children is the first enabled screen | Authorized users select templates for each direction | At least two distinct published templates per direction are selectable and usable for that operation. Import and Export code and templates are kept in separate `Import` and `Export` folders. |
| AC-02 | The deployment operator has published templates for a screen and direction | A user selects a template or attempts to supply a new template through the application | Only published templates for the authorized screen and direction are available to use; the user cannot publish a template through the application. |
| AC-03 | A user lacks the relevant Children Import or Export grant, including a user who is an Administrator or has only ordinary catalog, opposite-direction, or other-screen grants | They attempt to list templates, download a workbook, preview, confirm, or export in the unauthorized direction | Access is denied and the operation returns no protected data and makes no changes. |
| AC-04 | Two Import templates define different layouts or field mappings | A user downloads a blank workbook for each template and fills it according to that layout | Each blank `.xlsx` has the configured data sheet, title, subtitle, font family, size, style (including configured bold and italic), header row, and mapped columns, with no Child records. Preview reads each populated workbook using its selected layout and field mapping. |
| AC-05 | A workbook is not `.xlsx` or is missing the selected Import template's configured data sheet or required mapped columns | The user previews it | Validation fails without saving any Child data. The error appears at the reporting level selected by the user. |
| AC-06 | The selected Import template declares its default and allowed write modes | The user leaves the mode at its default, chooses a different allowed mode, or submits a disallowed mode | The first two cases use the applicable allowed mode; the disallowed mode is rejected and no data is saved. The reporting option is independent of the write mode. |
| AC-07 | A keyed Import workbook has a valid populated row with a blank ID and may also contain fully blank rows | The user previews and confirms the batch in either allowed write mode | Preview reports a proposed create for the populated row and no create for blank rows. Confirmation creates the new Child with a generated ID, even if an existing Child shares the supplied personal details. |
| AC-08 | A keyed workbook contains an unknown nonblank ID or repeats a nonblank ID, even if other rows are valid | The user previews it in either write mode | The ID condition is reported as an error. No row from the batch can be saved on confirmation. |
| AC-09 | Non-overwrite is selected and the workbook contains an existing Child ID and a valid new Child row | The user previews and confirms the batch, including when a mapped non-key value in the matched row would be invalid if saved | The matched row is counted as a skip, not an error, and makes no changes to the existing Child. The valid new Child is created. |
| AC-10 | Overwrite is selected and an existing Child matches the declared ID | The user confirms a successfully previewed row with changed mapped values, a blank mapped field with no clearing rule, a blank mapped optional field explicitly configured to clear, and unmapped fields | The ID remains unchanged; the mapped values are updated, the first blank and unmapped fields preserve their existing values, and the optional field configured to clear becomes absent. |
| AC-11 | A row to be created or updated would violate an existing Children rule, including clearing a required field, a missing required name or birth date, a future birth date, or an invalid supplied parent phone number | The user previews the workbook | The validation error prevents batch persistence. No template can waive the domain rule. |
| AC-12 | A workbook contains row-level validation errors and the user may select either reporting option | The user previews the same workbook and write mode once with each reporting option | Summary-only returns the overall result and counts with no individual errors or cell locations. Detailed returns the same summary and identifies each cell-level validation error by worksheet row and column. Errors not attributable to a cell are explained without cell locations. |
| AC-13 | A valid workbook would create or update one or more Children | The user previews the workbook but does not confirm it | Preview reports the proposed outcome, including counts for creates, updates, skips, and errors; the existing Children data and record count remain unchanged. |
| AC-14 | The user has no successful preview for the exact proposed batch, or the workbook, selected template, template revision, or write mode differs from the successful preview | The user attempts to confirm | Confirmation is rejected and nothing is saved. A successful preview of the exact inputs and a subsequent explicit confirmation are required. |
| AC-15 | The user explicitly confirms a successful preview for the same workbook, template revision, and write mode | The batch is applied or an error occurs while attempting to apply it | On success all eligible creates and updates are saved. On error no create or update from the batch is saved. |
| AC-16 | The Children list has records and both the default and another Export template are published | An authorized user downloads an `.xlsx` using each template | Each workbook includes the full list and follows its selected sheet, title, subtitle, font settings, header row, and field mapping. The default contains only name fields, and another template includes birth date or parent phone only if it explicitly maps that field. |

## Clarifications

- Confirmed decisions Q1–Q9 are recorded in [routing.md](routing.md) and reflected in the rules above.
- Pilot defaults for review: ignore fully blank data rows; apply field-value validation to rows that would be written, while still applying workbook, layout, and ID checks to intentional skips; omit cell coordinates for errors that do not refer to a cell. The example template names and layouts are illustrative.
- Approval of this exact English specification is pending.
