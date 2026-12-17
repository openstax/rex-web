import pytest
from playwright.async_api import TimeoutError as PlaywrightTimeoutError, expect

from e2e_tests.e2e.ui.pages.home import HomeRex
from e2e_tests.e2e.ui.pages.nursingbooks import NursingBooks

from playwright.async_api import expect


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
        tour = nursing.study_tools_tour
        # 1) Try Escape, which many tours support
        await page.keyboard.press("Escape")
        try:
            await expect(tour).to_be_hidden(timeout=1_500)
            return
        except AssertionError:
            pass
        # 2) Otherwise click the first button-like element inside the tour
        try:
            await tour.locator(
                "button, [role='button'], [aria-label*='lose' i]"
            ).first.click(timeout=3_000)
        except PlaywrightTimeoutError:
            html = await tour.evaluate("el => el.outerHTML")
            pytest.fail(
                f"Could not close the study-tools tour. Its HTML:\n{html[:3000]}"
            )

    await page.add_locator_handler(nursing.study_tools_tour, close_study_tools_tour)

    await page.wait_for_url("**/maternal-newborn-nursing/pages/1-introduction*")

    # Dismiss any Ok dialog that appears: the nursing content warning and the
    # "free account required" notice both use the same Ok button.
    ok_button = page.get_by_role("button", name="Ok", exact=True)
    wait_ms = 10_000
    for _ in range(3):
        try:
            await ok_button.wait_for(state="visible", timeout=wait_ms)
        except PlaywrightTimeoutError:
            break
        await ok_button.click()
        await expect(ok_button).to_be_hidden()
        wait_ms = 3_000  # a second dialog would appear quickly, so don't wait long

    # Everything is dismissed once the scroll-lock overlay is gone
    overlay = page.locator("[data-testid='scroll-lock-overlay']")
    try:
        await expect(overlay).to_be_hidden(timeout=30_000)
    except AssertionError:
        await page.screenshot(path="overlay_stuck_ci.png", full_page=True)
        info = await page.evaluate(
            """() => ({
                url: location.href,
                gate: !!document.querySelector('.login-gate-centered'),
                dialogs: [...document.querySelectorAll('[role=dialog],[role=alertdialog]')]
                    .map(d => (d.innerText || '').slice(0, 150)),
                nudge: !!document.querySelector('[data-analytics-region*=Nudge]'),
                clickBlocker: !!document.querySelector('.nudge-click-blocker'),
                topElement: (document.elementFromPoint(innerWidth / 2, innerHeight / 2) || {}).outerHTML?.slice(0, 300),
            })"""
        )
        print("OVERLAY DEBUG:", info)
        raise

    await home.click_logged_in_user_dropdown()
    await expect(home.logout_link).to_be_visible()
