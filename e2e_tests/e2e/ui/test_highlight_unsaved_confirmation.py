import pytest

from e2e_tests.e2e.ui.pages.home import HomeRex
from playwright.async_api import expect


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("astronomy-2e", "9-3-impact-craters")]
)
async def test_highlight_unsaved_confirmation_on_chapter_change(
    chrome_page, base_url, book_slug, page_slug, rex_user, rex_password
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page)

    # THEN: Book page opens, highlight box appears, note is saved
    await chrome_page.keyboard.press("Escape")

    await home.double_click_text()

    await expect(home.highlight_infobox).to_be_visible()

    await home.oneclick_highlight_infobox()

    await expect(home.highlight_box).to_be_visible()

    await home.fill_highlight_box_note_field("autotest highlight")

    await home.click_new_chapter()

    # THEN: Click another chapter with unsaved highlights and confirmation dialog pops up
    await expect(home.unsaved_highlight_dialog).to_be_visible()
    await expect(home.unsaved_highlight_dialog_discard_button).to_be_visible()
    await expect(home.unsaved_highlight_dialog_cancel_button).to_be_visible()

    await home.click_cancel_changes_button()

    await expect(home.unsaved_highlight_dialog).to_be_hidden()

    # THEN: Escape key has to be pressed twice to dismiss both the edit and info boxes
    await chrome_page.keyboard.press("Escape")
    await chrome_page.keyboard.press("Escape")

    await expect(home.highlight_box_trash_icon).to_be_hidden()

    await chrome_page.keyboard.press("Enter")

    await home.fill_highlight_box_note_field("new note")

    await home.click_new_chapter()

    await home.click_discard_changes_button()

    assert "9-4-the-origin-of-the-moon" in chrome_page.url
    assert "Ideas for the Origin of the Moon" in await chrome_page.content()

    # THEN: Delete existing highlights
    await home.delete_existing_highlight()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("astronomy-2e", "9-3-impact-craters")]
)
async def test_highlight_unsaved_confirmation_on_previous_next_page_change(
    chrome_page, base_url, book_slug, page_slug, rex_user, rex_password
):
    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page)

    # THEN: Book page opens, highlight box appears, note is saved
    await chrome_page.keyboard.press("Escape")

    await home.double_click_text()

    await expect(home.highlight_infobox).to_be_visible()

    await home.oneclick_highlight_infobox()

    await expect(home.highlight_box).to_be_visible()

    await home.fill_highlight_box_note_field("autotest highlight")

    # THEN: Click next page, then click previous page link with unsaved highlights
    # and confirmation dialog pops up
    await home.click_content_page_next_link()

    await expect(home.unsaved_highlight_dialog).to_be_visible()

    await home.click_cancel_changes_button()

    await expect(home.unsaved_highlight_dialog).to_be_hidden()

    await home.click_content_page_previous_link()

    await expect(home.unsaved_highlight_dialog).to_be_visible()

    await home.click_cancel_changes_button()

    await expect(home.unsaved_highlight_dialog).to_be_hidden()

    await home.fill_highlight_box_note_field("autotest highlight-2")

    await home.click_highlight_box_save_button()

    await expect(home.small_highlighted_note_box).to_be_visible()

    # THEN: Delete existing highlights
    await home.delete_existing_highlight()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("astronomy-2e", "9-3-impact-craters")]
)
async def test_highlight_unsaved_confirmation_on_small_highlight_dialog(
    chrome_page, base_url, book_slug, page_slug, rex_user, rex_password
):
    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page)

    # THEN: Book page opens, highlight box appears, note is saved
    await chrome_page.keyboard.press("Escape")

    await home.double_click_text()

    await expect(home.highlight_infobox).to_be_visible()

    await home.oneclick_highlight_infobox()

    await expect(home.highlight_box).to_be_visible()

    await home.click_highlight_box_note_field()

    await home.fill_highlight_box_note_field("autotest highlight")

    await home.click_highlight_box_save_button()

    await expect(home.small_highlighted_note_box).to_be_visible()

    # THEN: Click next page, then click previous page link
    # with unsaved highlights and confirmation dialog pops up
    await home.click_small_highlight_box_dropdown()
    await home.click_small_highlight_box_edit_button()

    await home.click_highlight_box_note_field()

    await home.fill_highlight_box_note_field("autotest highlight-2")

    await home.click_content_page_next_link()

    await expect(home.unsaved_highlight_dialog).to_be_visible()

    await home.click_cancel_changes_button()

    await expect(home.unsaved_highlight_dialog).to_be_hidden()

    await home.click_content_page_previous_link()

    await expect(home.unsaved_highlight_dialog).to_be_visible()

    await home.click_discard_changes_button()

    await expect(home.unsaved_highlight_dialog).to_be_hidden()
    await expect(home.small_highlighted_note_box).to_be_hidden()

    await home.click_highlights_option()

    assert (
        "You have no highlights in this book"
        not in await home.highlights_option_page_is_empty.inner_text()
    )

    await chrome_page.keyboard.press("Escape")

    await home.click_astronomy_book_chapter93()

    await expect(home.highlight_box).not_to_be_visible()

    # THEN: Delete existing highlights
    await home.delete_existing_highlight()

    assert (
        "You have no highlights in this book"
        in await home.highlights_option_page_is_empty.inner_text()
    )
