# Satis.az design

Satis helps a sales team answer customers and guide them through a choice on the site. Show the customer question and a useful answer before describing setup. The homepage example switches between individual and team email plans. Keep it local and separate from live conversations.

## Shared UI

- Use local IBM Plex Sans in regular and semibold. Use the speech mark in components/layout/SatisBrand.tsx.
- Use ink #181d33 on white, canvas #f5f6fa, borders #e2e5ed and primary actions #5040ce. Use #efedff for the active section. Use green for positive states and amber for work that needs a reply. Always include a text label for status.
- Workspace colors and their dark variants live in app/[lang]/workspaces/[tenantId]/workspace.css. Keep operator controls visually separate from the customer's own site colors.
- Use one horizontal navigation bar. Keep frequent destinations visible on desktop. Put the full role-filtered list and language control in the workspace menu. On small screens use that menu for navigation.
- Start with the next useful action and recent conversations. Keep the inbox searchable and show the channel, sender, latest message, reply status and time together.

## Conversations

Opening a conversation replaces navigation and the list. Back restores the list with its search and filters. Use the available window for chat and the customer view. At narrow widths stack them with the composer within reach. Let operators expand the view, focus on chat or open tools when needed.

Use the SDK customer renderer for shared content. Keep control state and handback visible. Support only registered SDK actions. Keep guidance, such as arrows and highlights, distinct from changes to customer selections.

## Checks

Use local fixtures with external requests blocked. Check 1440 and 375 pixel widths, the unprefixed Azerbaijani route, long names, search and return, and the paired customer and operator flow. See tests/sayt-inbox.browser.cjs and tests/aysel-pair.browser.cjs.
