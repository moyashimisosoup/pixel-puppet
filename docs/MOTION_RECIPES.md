# E23b semantic motion recipes (authoring evaluation)
Motion Studio > 動作レシピ. Enter a new clip name. Roles are explicit layer metadata; IDs are not interpreted as roles. Only a unique eligible part is preselected; ambiguous slots need user selection. Each slot must use a distinct layer. No automatic drawing, no inferred shapes. Preview the candidate, play/step, cancel or explicitly add; source edits, changes to recipe controls or new name invalidate preview. Added clip is unsaved editor state and undoable. Optional parent links use the current saved graph and mark the clip baked; baked descendants cannot be re-linked. All output must pass the existing compiler (bounds, locks, original restoration, budgets). No consumer/Runtime changes.

| Recipe | Required role / variant | Behavior |
| --- | --- | --- |
| breath | body | Existing 1px breath template |
| sleep | eyes / closed | One shot ends closed, no return-to-base |
| wake | eyes / closed | Closed to original |
| turn | head | Existing anchor reflection template, not a 3D turn |
| surprise | head + tail | Existing bob and twitch combined, one shot |
| walk | two distinct foot or feet / step | Alternating existing step shapes, no translational gait |
| stretch | body / stretch | Hold explicit shape then return |
| poke | head / poke | Hold explicit shape then return |

These are starter recipes, not automatic animation quality guarantees. Symmetrical head reflection can look unchanged; body movement may need an explicitly configured rig. No arbitrary shape generation or external code. Saved generation is authoring metadata, not cryptographic provenance. Source layers, variants and original remain unchanged. Recipe parameters do not create live dependencies.

## E24a ready-to-use practice sprite
Motion Studio > すぐ動かせる猫 loads an original synthetic 16×16 six-part cat with saved links and explicit closed/step/stretch/poke shapes. Each of the eight recipes can be previewed and adopted; select the two distinct feet for walk. This is a teaching example, not a production-quality character. Roles can be edited on existing parts, and the parent tree selects parts without altering poses. The tree limits indentation for narrow screens. Preview and status remain independent of saved output.

## E24b quick preview
The optional automatic-name button picks the recipe ID, then `-2`, `-3`, etc. if necessary. It never overwrites a clip, changes the manual name input, or saves the candidate. The preview displays its proposed ID; adopting remains explicit. The manual-name path is unchanged. Save committed work as v2 JSON or use the separate workspace slot to resume selection and history. Pending recipe previews are intentionally not persisted.
