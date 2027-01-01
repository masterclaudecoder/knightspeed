# Knightspeed interface review

The public site helps a player install the app and point a phone at a real board. A signed-in player's library shows only games that player saved. Use the Android knight, the same Nunito family, warm charcoal, and green for actions and board focus.

## Anti-patterns to reject

- **Invented activity.** No seeded games in a library, simulated player ratings, stock testimonials, fake counters or fictional tracking status. Test fixtures belong in tests. Show the empty library with a single next step. Check again after deleting the last game.
- **A dashboard as an introduction.** A visitor should see the physical board, what the camera does, Android support and the download before any sign-in request. Keep account functions behind their own links.
- **Template decoration.** Avoid glowing gradient text, floating badges, rows of interchangeable feature cards and nested panels. The green corner marks trace the actual knight in the artwork. Use contrast behind text only where the photograph needs it.
- **Filler copy.** No pre-headings, claims about accuracy without measurements, repeated slogans or redundant buttons. Name the concrete action. Keep help short and expandable.
- **Unclear controls.** Use the filled green button for the main action. Make information look like text and links identifiable. Check narrow widths, keyboard focus, touch targets, text contrast and reduced motion.
- **Illustrations presented as evidence.** The home knight is generated editorial artwork. Never present it as a camera capture or recognition benchmark. Use actual measurements for performance claims.

## Research behind the checklist

[Anthropic's design experiments](https://claude.com/resources/articles/improving-frontend-design-through-skills) describe recurring generated styling defaults. [Nielsen Norman Group's homepage guidance](https://www.nngroup.com/articles/homepage-design-principles/) prioritizes a clear purpose and obvious next action. [Carbon's empty states](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states) guide the player to the next task when no records exist. These checks are project decisions, not a way to determine who made a site.
