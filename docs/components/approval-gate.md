---
name: ApprovalGate
status: approved
intent: Present a consequential request and replace its actions with the host's decision record.
use-when:
  - A person must explicitly approve or decline an agent-proposed change.
avoid-when:
  - The action does not need a separate decision or can be reversed without a review.
composes-with:
  - Card supplies the passive surface and construction.
  - Button supplies the explicit approve and decline actions.
  - Plan can contain the gate as a waiting step result.
parts:
  - header
  - title
  - reference
  - facts
  - actions
  - note
  - record
  - record-text
  - impression
motions:
  - seat
  - slide
  - reveal
  - impress
tokens:
  - motion.duration.fast
  - motion.duration.impress
  - motion.easing.impress
  - color.accent.solid
  - color.bg.surface
  - radius.facet
  - size.control.md
  - space.0-5
  - space.1
  - space.2
  - space.3
  - space.4
  - stroke.hairline
  - type.caption
  - type.label
---

# ApprovalGate

## Anatomy

ApprovalGate marks its wrapper `data-zao-component="approval-gate"` and composes a Card. Its slots are `header`, `title`, optional `reference`, `facts`, `actions`, `note`, `record`, `record-text`, and `impression`. The facts use a native `dl`; action controls are shared Buttons. The approved impression is flat paint inside the record. Source: [approval-gate.tsx](../../packages/react/src/components/approval-gate.tsx), [Card](card.md), and [construction styles](../../packages/react/src/styles/theme.css).

## States

The host supplies `decision: null | { kind: 'approved' | 'declined'; by: string; at: string }`. Before decision, the action row contains Decline and primary Approve. While pending, Approve uses Button loading (its label stays, the face stays seated and the ticks run along its lower edge) and Decline is disabled. Once decided, the record replaces the actions in the same row. Only approved records carry the mark. `mark` is required until G2 is decided.

**Confirming a destructive approval (Nov 14, CR18; decides G1).** `confirm="hold"` makes the primary action a hold: pressed with the pointer, Space or Enter, its face seats in the Hold role's four steps while the seal fills a decorative `seal-well` drawn at the row's trailing end, and `onApprove` is called once when it is full. Releasing early cancels and the seal leaves on the fold exit. `confirm="dialog"` opens a confirming Dialog on a press, built from `approveLabel`, the note, the reference and `cancelLabel`. A hold falls back to that Dialog with reduced motion, and for an activation with no hold behind it, such as one from a screen reader. `holdLabel` is the held action's visible label; with one, the hidden hint reads “Press and hold to confirm. Release to cancel.” in place of “…to approve…”, so it does not contradict the label. Without `confirm` the gate takes one press, as before.

## Interaction

The host owns decision-making. ApprovalGate calls `onApprove` or `onDecline`; it never commits a decision itself. The host supplies both action and result labels, optional reference/facts/note, pending and disabled state, and a one- or two-character mark. Native `div` props are forwarded to the component wrapper.

```tsx
<ApprovalGate
  title="Remove 38 seats"
  approveLabel="Approve removal"
  approvedLabel="Approved removal"
  declineLabel="Decline"
  declinedLabel="Declined removal"
  mark="准"
  decision={decision}
  onApprove={approve}
  onDecline={decline}
/>
```

## Motion

Card retains its approved surface construction and press load path.

**The press is the strike (Dec 14; reopens the Oct 13 impression and CR18's row).** The approving press does not lift. The primary face stays seated through any pending state, and when the host's approved decision arrives it is drawn where it sat, in its pressed fill: it closes along the row to the seal's square at the trailing edge (the leading edge in RTL) on Slide, while the record's line arrives beside it on Reveal, and one Impress (`steps(3, jump-start)`) then lands the glyph. The action's label stays where it was and leaves under the closing edge. A completed hold has already filled its seal, so its face only closes into it. A press confirmed in a Dialog stays seated while the Dialog is open and strikes on its confirmation. The strike is paint on the record's impression, measured from the press: the record is in its final layout from the first frame, and its final layout is unchanged. Where the action row wraps, the face is drawn on the record's line.

A declined record has no seal and arrives on Reveal alone. An approved decision that arrives with no press behind it keeps the plain Impress. Restored decisions render at rest. Reduced motion and forced colors show the complete record and seal at once.

## Accessibility

Approve and Decline are native Buttons with visible labels. Pending state keeps Button's loading announcement and disables the other action. A record uses `role="status"`. Focus moves to the record only when a decision replaces a focused action; mounting a pre-decided record does not move focus. The seal is hidden from assistive technology because its mark is decorative. Forced colors use system CanvasText and Canvas paint. Coverage is in [plan-gate-drawing.spec.ts](../../apps/docs/e2e/plan-gate-drawing.spec.ts).

## Decisions

- **A1, Oct 13, 2026:** Yankun chose primary Button approval and an approved record carrying the seal impression. The seal remains limited to primary action, current selection, focus, and this approved record.
- **A2, Oct 13, 2026:** Yankun chose the solid cut 白文 impression: accent fill with the surface showing through as the mark.
- **Dec 14, 2026:** Yankun chose the strike: the pressed face becomes the seal. Seat, Slide, Reveal and Impress with the fold curves; no values of its own.
- **G2 remains open:** Until the host-default mark is decided, `mark` is required; docs pass 准.
- **WP 3.1–3.2:** [Components plan](../plans/2026-10-components/README.md) records the resolved rows and remaining gate.
