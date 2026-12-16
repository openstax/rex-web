import pytest
from playwright.async_api import expect

from e2e_tests.e2e.ui.pages.keyboard_nav import KeyboardNavigation
from e2e_tests.e2e.ui.pages.studyguides import StudyGuides


@pytest.mark.asyncio
@pytest.mark.parametrize("book_slug, page_slug", [("physics", "1-introduction")])
async def test_practice_modal_tabbing_order(
    chrome_page, base_url, book_slug, page_slug
):
    keyboard_nav = KeyboardNavigation(chrome_page)

    # GIVEN: The Physics introduction page, fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    await keyboard_nav.dismiss_cookie_banner()

    # WHEN: The Practice modal is opened
    await chrome_page.get_by_role("button", name="Practice", exact=True).click()
    modal = chrome_page.get_by_test_id("practice-questions-popup-wrapper")
    await expect(modal).to_be_visible()

    # THEN: Tab order is as expected and wraps back to the X (Close) button
    await keyboard_nav.assert_modal_tab_order(
        close_button=modal.get_by_role("button", name="Close Practice Questions modal"),
        expected_stops=keyboard_nav.practice_modal_tab_stops,
        modal_name="Practice",
    )


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("principles-management", "7-1-entrepreneurship")]
)
async def test_study_modal_tabbing_order(chrome_page, base_url, book_slug, page_slug):
    studyguides = StudyGuides(chrome_page)
    keyboard_nav = KeyboardNavigation(chrome_page)

    # GIVEN: The Principles of Management page, fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    await keyboard_nav.dismiss_cookie_banner()

    # WHEN: The Study Guides modal is opened
    await studyguides.study_guides_icon.click()
    await expect(studyguides.study_guides_page_wrapper).to_be_visible()

    # THEN: Tab order is as expected and wraps back to the X (Close) button
    await keyboard_nav.assert_modal_tab_order(
        close_button=studyguides.study_guides_close_button,
        expected_stops=keyboard_nav.study_guides_tab_stops,
        modal_name="Study Guides",
    )
