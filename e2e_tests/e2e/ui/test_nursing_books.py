import pytest
from playwright.async_api import TimeoutError as PlaywrightTimeoutError, expect

from e2e_tests.e2e.ui.pages.home import HomeRex
from e2e_tests.e2e.ui.pages.nursingbooks import NursingBooks


@pytest.mark.asyncio
async def test_nursing_book_content_warning_logged_in(chrome_page, base_url):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/subjects/nursing")
    nursing = NursingBooks(chrome_page)

    await chrome_page.keyboard.press("Escape")

    await nursing.click_get_the_maternal_newborn_book_link()

    await nursing.click_maternal_newborn_book_view_online_link()
    await nursing.click_nursing_content_warning_dialog_goto()

    # THEN: Content warning dialog opens with user already logged in
    await expect(nursing.nursing_material_warning_dialog).to_be_visible()

    await nursing.dismiss_nursing_material_warning_dialog()

    assert "maternal-newborn-nursing/pages/1-introduction" in chrome_page.url


@pytest.mark.asyncio
async def test_nursing_book_content_warning_signup(chrome_page_unlogged, base_url):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded for Maternal-newborn nursing and Clinical nursing skills
    await chrome_page_unlogged.goto(f"{base_url}/subjects/nursing")
    nursing = NursingBooks(chrome_page_unlogged)

    await chrome_page_unlogged.keyboard.press("Escape")

    is_staging = "staging" in chrome_page_unlogged.url

    if is_staging:
        await nursing.click_get_the_maternal_newborn_book_link()
    else:
        await nursing.click_get_the_clinical_nursing_book_link()

    await nursing.click_maternal_newborn_book_view_online_link()
    await nursing.click_nursing_content_warning_dialog_goto()

    # THEN: Content warning dialog opens and user can sign up
    await expect(nursing.nursing_material_warning_dialog).to_be_visible()

    if await nursing.nursing_content_warning_dialog_login.is_visible():
        await nursing.click_nursing_content_warning_dialog_create()

        assert "accounts/i/signup/student" in chrome_page_unlogged.url

    else:
        pytest.fail("Nursing content warning dialog is not visible")


import pytest
from playwright.async_api import TimeoutError as PlaywrightTimeoutError, expect

from e2e_tests.e2e.ui.pages.home import HomeRex
from e2e_tests.e2e.ui.pages.nursingbooks import NursingBooks


@pytest.mark.asyncio
async def test_nursing_book_content_warning_login(
    chrome_page_unlogged, base_url, rex_user, rex_password
):
    page = chrome_page_unlogged
    nursing = NursingBooks(page)
    home = HomeRex(page)

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded for Maternal-newborn nursing
    await page.goto(f"{base_url}/subjects/nursing")
    await page.keyboard.press("Escape")

    await nursing.click_get_the_maternal_newborn_book_link()
    await nursing.click_maternal_newborn_book_view_online_link()
    await nursing.click_nursing_content_warning_dialog_goto()

    # THEN: Content warning dialog opens and user can log in
    await expect(nursing.nursing_material_warning_dialog).to_be_visible()
    await expect(nursing.nursing_content_warning_dialog_login).to_be_visible()

    await nursing.click_nursing_content_warning_dialog_login()

    await home.fill_user_field(rex_user)
    await home.fill_password_field(rex_password)
    await home.click_continue_login()

    # The "study tools" tour can appear after login. It puts a click-blocking
    # layer over the page and holds the scroll lock, so close it when it shows up.
    async def close_study_tools_tour(_locator):
        await page.keyboard.press("Escape")
        try:
            await expect(nursing.study_tools_tour).to_be_hidden(timeout=1_500)
        except AssertionError:
            await nursing.study_tools_tour.locator(
                "button, [role='button'], [aria-label*='lose' i]"
            ).first.click(timeout=3_000)

    await page.add_locator_handler(nursing.study_tools_tour, close_study_tools_tour)

    await page.wait_for_url("**/maternal-newborn-nursing/pages/1-introduction*")

    await nursing.dismiss_ok_dialogs()

    # Everything is dismissed once the scroll-lock overlay is gone
    await expect(page.locator("[data-testid='scroll-lock-overlay']")).to_be_hidden(
        timeout=30_000
    )

    await home.click_logged_in_user_dropdown()
    await expect(home.logout_link).to_be_visible()
