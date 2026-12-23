import pytest

from e2e_tests.e2e.ui.pages.home import HomeRex
from playwright.async_api import expect


@pytest.mark.asyncio
@pytest.mark.parametrize("book_slug, page_slug", [("astronomy-2e", "preface")])
async def test_previous_link_hidden_on_first_page(
    chrome_page, base_url, book_slug, page_slug
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page)

    # THEN: Book page opens on the first page

    await home.content_page_previous_next_page_bar.scroll_into_view_if_needed()
    await expect(home.content_page_previous_next_page_bar).to_be_visible()

    first_page = chrome_page.url

    await home.click_content_page_next_link()

    next_page = chrome_page.url

    await chrome_page.keyboard.press("Escape")

    await home.content_page_previous_next_page_bar.scroll_into_view_if_needed()
    await expect(home.content_page_previous_next_page_bar).to_be_visible()

    assert first_page != next_page

    await home.click_content_page_previous_link()

    first_page_again = chrome_page.url

    assert first_page_again == first_page


@pytest.mark.asyncio
@pytest.mark.parametrize("book_slug, page_slug", [("statistics", "index")])
async def test_next_link_hidden_on_last_page(
    chrome_page, base_url, book_slug, page_slug
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page)

    await chrome_page.keyboard.press("Escape")

    # THEN: Book page opens on the last page

    await home.content_page_previous_next_page_bar.scroll_into_view_if_needed()
    await expect(home.content_page_previous_next_page_bar).to_be_visible()

    first_page = chrome_page.url

    await home.click_content_page_previous_link()

    next_page = chrome_page.url

    await chrome_page.keyboard.press("Escape")

    assert first_page != next_page
