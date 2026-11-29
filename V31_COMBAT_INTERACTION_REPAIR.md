# V31 — Help, Vex, Cover, and Range Interaction Repair

## Scope

V31 repairs the active combat-interaction findings from the V30/V26 attack audit. The work is implemented as a final runtime integration layer plus exact-count builder transformations, so the generated standalone and PWA builds use the same behavior.

## Resolved behavior

- **Advantage and Disadvantage:** all collected sources are combined before selecting dice. They cancel to one normal d20. This includes condition modifiers, Help, Vex, spell-granted Advantage, nearby threats, Sap, and long-range attacks.
- **Help:** in multiplayer, Help is tied to a target and helper. The helper cannot consume their own benefit. The first ally attack against that target consumes it, and it expires when the helper starts their next turn.
- **Vex and weapon mastery:** active solo and multiplayer weapon attacks dispatch supported weapon mastery effects. Vex grants Advantage on the next attack against the same target and is consumed by that attack. Its lifetime is preserved through the turn that triggers it and through the owner's next turn. Hit-triggered mastery uses the resolved hit state, not HP loss, so immunity does not erase a successful hit.
- **Threatened ranged attacks:** nearby capable hostile creatures impose Disadvantage for ranged attacks. Incapacitated, Stunned, Paralyzed, Petrified, and Unconscious creatures do not threaten; Blinded alone does not remove the threat.
- **Cover:** solo monster attacks and solo stat-block attacks apply mapped terrain cover to the hero's AC. Multiplayer monster attacks retain their existing cover calculation.
- **Player weapon range:** normal range, long range, maximum range, thrown weapon ranges, and weapon reach are distinct. Long-range attacks roll with Disadvantage; attacks beyond maximum range are rejected.
- **Monster weapon range:** parsed normal/long ranges are enforced in the active stat-block action route. Long-range attacks receive Disadvantage and out-of-maximum-range attacks are rejected.
- **Grid distance:** the existing Manhattan convention is retained: one orthogonal square is 5 feet and a one-square diagonal displacement totals 10 feet. This remains the project's grid-distance rule for movement and combat geometry.

## Regression coverage

`tests/solo_realms_v31_combat_interactions_test.cjs` runs against the generated standalone runtime and seeds:
- Help/Disadvantage cancellation, helper ownership, and expiry;
- Vex/Disadvantage cancellation, consumption, and next-turn expiry;
- spell Advantage cancellation;
- threatened ranged attacks and incapacitated-hostile exclusion;
- normal/long/thrown weapon range and reach;
- long-range Disadvantage;
- solo terrain cover;
- monster stat-block maximum range and long-range Disadvantage;
- weapon mastery on an immune target;
- the Manhattan diagonal-distance convention.

The test is included in `tests/run_v18.sh`. Full repository regression and V18 hardening remain required merge gates.

## Evidence boundary

The automated suite verifies deterministic source/runtime integration. It does not replace manual solo play or two-device multiplayer playtesting. Those live-session checks are outside this repair pass.
