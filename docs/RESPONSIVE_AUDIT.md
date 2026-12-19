# Responsive audit

The frontend was reviewed at 375 px, 768 px, and 1280 px.

| Viewport | Behavior                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 375 px   | Mobile Sheet navigation, hidden page-title/view-switch chrome, single-column cards, touch-friendly check-in controls, responsive tabs and action bars |
| 768 px   | Mobile/tablet navigation remains available, two-column card grids where useful, topbar language/notification/account controls remain visible          |
| 1280 px  | Desktop sidebar, collapsible width, table layouts, two-column report/context grids, and chart panels                                                  |

## Applied fixes

- Added `min-w-0` to app shell and main content containers.
- Added `overflow-x-hidden` at document level to prevent page-level horizontal scroll.
- Kept chart containers `min-w-0` with fixed responsive heights.
- Kept incident tables inside overflow wrappers and switch to mobile cards below `lg`.
- Kept report detail in one column below `lg` and two columns at desktop.
- Kept settings tabs in 2 columns on mobile and 4 columns from `sm`.
- Hid nonessential topbar labels at narrow widths.
- Kept `/checkin` in a max-width phone layout with large touch targets.
- Added print-specific styles that remove app chrome and preserve the report body.

## Remaining browser-level QA

Run a final browser pass in Chrome DevTools at 375, 768, and 1280 px after
backend integration. Confirm no `scrollWidth > clientWidth` on any route.
