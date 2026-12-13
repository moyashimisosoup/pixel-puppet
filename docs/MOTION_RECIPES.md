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
