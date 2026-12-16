import pytest
import pytest_asyncio
from playwright.async_api import expect

from e2e_tests.e2e.ui.pages.keyboard_nav import KeyboardNavigation
from e2e_tests.e2e.ui.pages.home import HomeRex

# Same page for every test; asyncio mark applies to all of them
pytestmark = [
    pytest.mark.asyncio,
    pytest.mark.parametrize(
        "book_slug, page_slug", [("chemistry-2e", "12-3-rate-laws")]
    ),
]


@pytest_asyncio.fixture
async def keyboard_nav(chrome_page):
    return KeyboardNavigation(chrome_page)


@pytest_asyncio.fixture
async def home(chrome_page, keyboard_nav, base_url, book_slug, page_slug):
    """Chemistry page loaded, with the highlight box opened on selected text."""
    home = HomeRex(chrome_page)
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    await keyboard_nav.dismiss_cookie_banner()
    await chrome_page.keyboard.press("Escape")
    await home.double_click_chemistry_text()
    return home


async def test_highlight_box_tabbing(chrome_page, keyboard_nav, home):
    await keyboard_nav.tab_to(home.closed_highlight_infobox)

    # THEN: Tabbing past the highlight info box
    await chrome_page.keyboard.press("Tab")
    await expect(home.closed_highlight_infobox).to_be_hidden()
    await expect(home.next_equation).to_be_focused()

    await chrome_page.keyboard.press("Tab")
    await expect(home.next_equation).not_to_be_focused()


async def test_highlight_box_tabbing_text(chrome_page, keyboard_nav, home):
    await keyboard_nav.tab_to(home.closed_highlight_infobox)

    # THEN: Highlight box opens
    await chrome_page.keyboard.press("Enter")

    await keyboard_nav.tab_to(home.yellow_color_input)
    await keyboard_nav.tab_to(home.highlight_box_trash_icon)
    await keyboard_nav.tab_to(home.highlight_box)

    await chrome_page.keyboard.press("Escape")
    await expect(home.closed_highlight_infobox).to_be_visible()

    await chrome_page.keyboard.press("Escape")
    await expect(home.closed_highlight_infobox).to_be_hidden()

    await expect(home.yellow_highlighted_text).to_be_visible()
    await expect(home.yellow_highlighted_text).to_have_attribute(
        "data-highlighted", "true"
    )
    await expect(home.yellow_highlighted_text_start).to_be_focused()

    await chrome_page.keyboard.press("Enter")
    await expect(home.closed_highlight_infobox).to_be_hidden()
    await expect(home.highlight_box).to_be_visible()

    await keyboard_nav.tab_to(home.yellow_color_input)

    # THEN: Delete any existing highlights
    await home.delete_existing_highlight()


async def test_highlight_box_tabbing_note(chrome_page, keyboard_nav, home):
    await keyboard_nav.tab_to(home.closed_highlight_infobox)
    await chrome_page.keyboard.press("Enter")
    await home.fill_highlight_box_note_field("yellow autotest highlight")

    await keyboard_nav.tab_to(home.highlight_box_save_button)
    await keyboard_nav.tab_to(home.highlight_box_cancel_button)
    await keyboard_nav.tab_to(home.yellow_color_input)

    # THEN: Discard the unsaved note, then delete any existing highlights
    await home.click_highlights_option()

    await home.click_discard_changes_button()

    await home.click_highlights_option_page_menu()
    await home.click_highlights_option_page_menu_delete()
    await home.click_highlights_option_page_menu_delete_delete()


async def test_highlight_box_tabbing_save_note(chrome_page, keyboard_nav, home):
    await keyboard_nav.tab_to(home.closed_highlight_infobox)
    await chrome_page.keyboard.press("Enter")
    await home.fill_highlight_box_note_field("yellow autotest highlight")

    # THEN: Tab to the Save button and save the highlight note
    await chrome_page.keyboard.press("Tab")
    await chrome_page.keyboard.press("Enter")
    await expect(home.small_highlight_box).to_be_visible()

    await keyboard_nav.tab_to(home.small_highlight_box_3dot_icon)

    # THEN: Delete any existing highlights
    await home.delete_existing_highlight()
