"""Page object for keyboard (Tab) navigation checks on REX pages."""

import re

import pytest
from playwright.async_api import expect


class KeyboardNavigation:
    MAX_TABS = 100

    # Elements a keyboard user is expected to be able to reach with Tab.
    TABBABLE_SELECTOR = (
        "a[href], button, input:not([type=hidden]), select, textarea, summary, "
        "[tabindex]:not([tabindex='-1']), [contenteditable='true']"
    )

    # Runs in the page. Describes the focused element and checks that it comes after
    # the previously focused one in document order (i.e. tab order follows the DOM).
    FOCUS_INFO_JS = """() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      window.__visited = window.__visited || new WeakSet();
      const follows = window.__prev
        ? !!(window.__prev.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
        : true;
      window.__prev = el;
      window.__visited.add(el);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      // The ring may sit on the element or on a wrapper (e.g. the search box's parent)
      const ringOn = (n) => {
        const s = getComputedStyle(n);
        return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
      };
      const hasRing = ringOn(el) || (el.parentElement && ringOn(el.parentElement));
      const label = el.getAttribute('aria-label') || (el.innerText || '').trim()
          || el.getAttribute('title') || el.querySelector('img')?.alt || '';
      return {
        tag: el.tagName.toLowerCase(),
        name: label.slice(0, 60),
        role: el.getAttribute('role'),
        href: el.getAttribute('href'),
        tabindex: el.getAttribute('tabindex'),
        visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden',
        focusIndicator: hasRing,
        followsPrevious: follows,
      };
    }"""

    # Tabbable elements that were never focused. Composite widgets (treegrid) are
    # skipped: Tab stops once on them and arrow keys move inside.
    MISSED_JS = """(selector) => Array.from(document.querySelectorAll(selector))
      .filter(el => !el.disabled && el.tabIndex >= 0
          && el.checkVisibility({checkVisibilityCSS: true, checkOpacity: false})
          && !el.closest('[inert], [aria-hidden="true"]')
          && !el.closest('[role="treegrid"]'))
      .filter(el => !window.__visited.has(el))
      .map(el => `${el.tagName.toLowerCase()}: ${(el.getAttribute('aria-label') || el.innerText 
      || el.getAttribute('href') || '').trim().slice(0, 60)}`)"""

    # First line of an ARIA snapshot, e.g.  - link "Log in":
    ROLE_AND_NAME = re.compile(r'^- (\w+)(?: "((?:[^"\\]|\\.)*)")?')

    def __init__(self, page):
        self.page = page

    async def dismiss_cookie_banner(self):
        reject = self.page.get_by_role("button", name="Reject All")
        try:
            await reject.click(timeout=3000)
            await expect(reject).to_be_hidden()
        except Exception:
            pass  # banner not shown

    async def _press_tab(self):
        """Press Tab. Return False once focus has left the page."""
        await self.page.keyboard.press("Tab")
        return not await self.page.evaluate("document.activeElement === document.body")

    async def tab_to(self, locator):
        """Press Tab and assert focus landed on `locator`."""
        await self.page.keyboard.press("Tab")
        await expect(locator).to_be_focused()

    def _too_many_tabs(self):
        pytest.fail(
            f"Focus never left the page after {self.MAX_TABS} Tab presses (keyboard trap?)"
        )

    async def tab_through(self):
        """Tab through the page once. Return a dict per stop (see FOCUS_INFO_JS)."""
        stops = []
        for _ in range(self.MAX_TABS):
            await self.page.keyboard.press("Tab")
            info = await self.page.evaluate(self.FOCUS_INFO_JS)
            if info is None:  # focus moved to the browser UI: one full cycle done
                return stops
            stops.append(info)
        self._too_many_tabs()

    async def tab_through_roles_and_names(self):
        """Tab through the page once. Return (role, accessible name) per stop."""
        stops: list[tuple[str, str]] = []
        for _ in range(self.MAX_TABS):
            if not await self._press_tab():
                return stops
            snapshot = await self.page.locator(":focus").aria_snapshot()
            first_line = snapshot.splitlines()[0]
            match = self.ROLE_AND_NAME.match(first_line)
            assert match, f"Could not read role/name from: {first_line!r}"
            role: str = match.group(1)
            name: str = (match.group(2) or "").replace('\\"', '"')
            stops.append((role, name))
        self._too_many_tabs()

    async def tab_cycle(self, start, max_tabs=None):
        """Tab from `start` (which must be focused) until focus returns to it.
        Return (role, accessible name) for every stop visited, ending with `start`
        itself. If focus has not come back after max_tabs presses, the stops seen so
        far are returned without the closing `start` stop (i.e. the loop is longer
        than expected, or focus is not trapped where it should be).
        """
        max_tabs = max_tabs or self.MAX_TABS
        stops: list[tuple[str, str]] = []
        for _ in range(max_tabs):
            await self.page.keyboard.press("Tab")
            snapshot = await self.page.locator(":focus").aria_snapshot()
            first_line = snapshot.splitlines()[0]
            match = self.ROLE_AND_NAME.match(first_line)
            assert match, f"Could not read role/name from: {first_line!r}"
            role: str = match.group(1)
            name: str = (match.group(2) or "").replace('\\"', '"')
            stops.append((role, name))
            if await start.evaluate("el => el === document.activeElement"):
                break
        return stops

    async def missed_tabbable_elements(self):
        """Tabbable elements never reached. Call after tab_through()."""
        # Scroll back first: the sticky book banner swaps which of its links is tabbable
        await self.page.evaluate("window.scrollTo(0, 0)")
        await expect(self.page.get_by_test_id("details-link-expanded")).to_be_visible()
        return await self.page.evaluate(self.MISSED_JS, self.TABBABLE_SELECTOR)

    async def assert_modal_tab_order(self, close_button, expected_stops, modal_name):
        """Check Tab order inside a modal whose X (Close) button has focus on open.

        expected_stops: (role, name) per stop, ending with the close button itself.
        """
        # Focus starts on the X (Close) button
        await expect(close_button).to_be_focused()

        # Tab until focus comes back to the X. A few extra presses are allowed so an
        # added tab stop is detected instead of just timing out.
        tab_count = len(expected_stops)
        stops = await self.tab_cycle(close_button, max_tabs=tab_count + 5)

        # Exactly tab_count stops: more means a stop was added (or focus escapes the
        # modal); fewer means one was removed.
        assert len(stops) == tab_count, (
            f"Expected {tab_count} tab stops in the {modal_name} modal, found a loop of "
            f"{len(stops)} (or none within {tab_count + 5} presses). Stops seen: {stops}"
        )

        # In the expected order, wrapping back to the X (Close) button
        assert stops == expected_stops

    @property
    def study_guides_tab_stops(self):
        """Expected Tab order in the Study Guides modal, as (role, accessible name)."""
        return [
            ("button", "Filter study guides by Chapter"),
            ("button", "Filter study guides by Color"),
            ("button", "print"),
            ("button", "Remove chapter 7 Entrepreneurship"),
            ("button", "Remove label Important Concepts"),
            ("button", "Remove label Connections & Relationships"),
            ("button", "Remove label Enrichment"),
            ("button", "Remove label Key Terms"),
            ("link", "9"),
            ("button", "Go back to top"),
            ("button", "Close Study Guides"),
        ]

    @property
    def practice_modal_tab_stops(self):
        """Expected Tab order in the Practice modal, as (role, accessible name)."""
        return [
            ("button", "Select Practice Questions by Chapter & Section"),
            ("button", "Continue"),
            ("button", "Close Practice Questions modal"),
        ]
