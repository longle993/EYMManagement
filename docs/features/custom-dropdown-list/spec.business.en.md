# Business spec — Custom dropdown lists

## Outcome and scope

A catechist or administrator working in the Thiếu nhi workspace can find and choose a value from an EYM-styled dropdown. The selected value is easy to identify with a mouse, touch, keyboard, or screen reader.

The first release covers the four existing selections below. The interaction is reusable for future EYM screens.

| Location | Field | Behavior on selection |
|---|---|---|
| Thiếu nhi list filters | Ngành | Apply one division immediately. `Tất cả các ngành` clears only this filter. Offer search within the dropdown. |
| Thiếu nhi list filters | Sắp xếp | Apply `Tên A–Z` or `Tên Z–A` immediately. |
| Thiếu nhi list footer | Số dòng mỗi trang | Apply 10, 25, 50 or 100 rows per page immediately. The default is 25. |
| Thiếu nhi create and edit dialog | Ngành | Set one division in the form draft. Offer search within the dropdown. Save the draft through the existing form action. |

Use TopCV's location picker as a reference for search within the picker and feedback when no options match. EYM uses its own visual design and immediate single-value selection. Multi-select, hierarchical options, remote search, and redesigns of navigation or other fields are outside this release. [TopCV jobs page](https://www.topcv.vn/viec-lam)

## Rules and examples

- A closed dropdown shows its current value or its field-specific placeholder and a chevron. The open list marks the committed value with both a checkmark and the EYM selection treatment. Keyboard focus remains visually distinguishable from the committed value.
- In a searchable dropdown, the option search is local to the open list. It matches a substring of the label regardless of Vietnamese accents or case. For example, `nghia` matches `Nghĩa sĩ` and `au` matches `Ấu nhi`. Ignore leading and trailing spaces. An empty search restores all options in their original order. If nothing matches, show `Không tìm thấy lựa chọn`. Search text resets on close.
- Selecting a value closes the list. Escape, clicking or tapping outside, and tabbing away dismiss without changing the value. Enter in a searchable dropdown chooses the focused option if one is available. The dropdown itself never submits the form. When the dropdown is open inside a form, the first Escape closes only the dropdown. The form's existing close and discard behavior applies on a subsequent Escape.
- Applying a different list filter, sort or page size returns to page 1 and preserves the other active settings. Reload and browser Back or Forward restore the list selections from the URL. Typing in the options search or dismissing the dropdown has no effect on the list results or URL.
- The create form shows `Chọn ngành` before a value is selected. The edit form shows the saved division. The field is required, displays its existing Vietnamese validation message on an invalid submission, and remains unavailable while saving. A different division counts as an unsaved change. Searching or dismissing alone leaves the draft unchanged.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | Any of the four fields is visible | The user opens the dropdown and chooses an option by click or tap | The label and current value or placeholder are visible when closed. The list identifies the selected option when open, and the chosen value appears immediately after selection. |
| AC-02 | A Ngành dropdown is open | The user searches for `nghia`, replaces it with an unmatched term, then clears or reopens the search | The list shows `Nghĩa sĩ`, then the Vietnamese no-match message, then the full ordered list. The committed selection stays the same throughout. |
| AC-03 | A user operates a dropdown by keyboard | They open it with Enter or Space, move with the arrow keys, and choose with Enter | The active option is visible and announced, the selected value is committed once, the list closes and focus returns to its trigger. Tab continues through the surrounding screen or form in order. |
| AC-04 | A dropdown is open, including inside a form with unsaved edits | The user presses Escape, tabs away, or clicks or taps a non-action area outside the list | The dropdown closes without committing a value. Escape keeps the editor open and returns focus to the trigger. Tab moves to the next control and no form submit or discard prompt is triggered by dismissal. |
| AC-05 | The list is on a later page with active search or filters | The user changes Ngành, Sắp xếp or Số dòng mỗi trang, then reloads or navigates Back or Forward | A changed value returns to page 1 and retains the other settings. `Tất cả các ngành` clears Ngành only. The displayed selections and results match the URL at each navigation step. |
| AC-06 | A user opens the create or edit editor and the other fields are valid | They submit a blank Ngành in create mode, then select a valid division and save, or change Ngành in edit mode and attempt to close | Blank Ngành shows its field error and receives validation focus. A valid save uses the selected division. An unsaved change triggers the existing discard prompt. The dropdown cannot be changed during a save. |
| AC-07 | The viewport is 375, 768, 1024 or 1440 CSS pixels wide | The user opens a dropdown near a viewport edge or inside the scrolling editor | The popup and its focus indicators are visible and operable. Long option lists scroll inside the popup, which stays within the viewport without adding page-level horizontal overflow. |
| AC-08 | A developer opens `/design-system` | They try the dropdown examples | They can exercise the compact and searchable variants, including selected, placeholder, disabled, validation error, and no-match states. The showcase remains development-only. |

## Clarifications

Proposed rollout for approval: apply the same shared visual treatment to all four choices in the Thiếu nhi workspace, with search in the two Ngành fields. Keep immediate selection for list controls and the existing save action for the editor.
