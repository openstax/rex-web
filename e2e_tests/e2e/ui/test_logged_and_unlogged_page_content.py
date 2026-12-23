import pytest

from e2e_tests.e2e.ui.pages.home import HomeRex
from playwright.async_api import expect

import requests


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("astronomy-2e", "9-333-impact-craters")]
)
async def test_logged_and_unlogged_page_content(
    chrome_page_unlogged, base_url, book_slug, page_slug, rex_user, rex_password
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page_unlogged.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    home = HomeRex(chrome_page_unlogged)

    resp_code = requests.head(chrome_page_unlogged.url)

    # THEN: Error page is shown
    assert 404 == resp_code.status_code

    incorrect_page_slug = chrome_page_unlogged.url
    correct_page_slug = incorrect_page_slug.replace(
        "9-333-impact-craters", "9-3-impact-craters"
    )

    await chrome_page_unlogged.goto(f"{correct_page_slug}")

    # THEN: Correct book page opens
    resp_code = requests.head(chrome_page_unlogged.url)

    assert 200 == resp_code.status_code

    assert "impact craters" in await chrome_page_unlogged.content()

    # THEN: User logs in and sees the same content
    await home.login_link.click()

    await home.fill_user_field(rex_user)
    await home.fill_password_field(rex_password)

    await home.click_continue_login()

    await chrome_page_unlogged.keyboard.press("Escape")

    assert "impact craters" in await chrome_page_unlogged.content()

    await expect(home.logged_in_user_dropdown).to_be_visible()

    await home.click_logged_in_user_dropdown()

    await expect(home.logout_link).to_be_visible()
