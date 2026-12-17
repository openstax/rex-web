import pytest

from e2e_tests.e2e.ui.pages.studyguides import StudyGuides
from e2e_tests.e2e.ui.pages.home import HomeRex

from playwright.async_api import expect


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("principles-management", "3-2-the-italian-renaissance")]
)
async def test_study_guides(chrome_page, base_url, book_slug, page_slug):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    studyguides = StudyGuides(chrome_page)

    # THEN: Study Guides icon is visible (only present in Principles of Economics 2e, American Government 2e,
    # Introduction to Business, Principles of Management, and Psychology 2e books)
    await expect(studyguides.study_guides_icon).to_be_visible()

    await studyguides.study_guides_icon.click()

    # THEN: Study Guides page opens
    await expect(studyguides.study_guides_page).to_be_visible()

    await expect(studyguides.study_guides_filter_by_chapter).to_be_visible()
    await expect(studyguides.study_guides_filter_by_color).to_be_visible()

    await expect(studyguides.study_guides_other_filters).to_be_visible()

    assert "The Italian Renaissance" in await studyguides.study_guides_page.inner_text()

    await studyguides.study_guides_filter_by_chapter.click()

    await expect(studyguides.study_guides_filter_by_chapter_dropdown).to_be_visible()

    # THEN: Dismisses the Chapter dropdown
    await chrome_page.keyboard.press("Escape")

    await studyguides.study_guides_filter_by_color.click()

    await expect(studyguides.study_guides_filter_by_color_dropdown).to_be_visible()

    # THEN: Dismisses the Color dropdown and the Study Guide page
    await chrome_page.keyboard.press("Escape")
    await chrome_page.keyboard.press("Escape")

    await expect(studyguides.study_guides_page).to_be_hidden()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("principles-management", "3-2-the-italian-renaissance")]
)
async def test_study_guides_unlogged_banner_signup(
    chrome_page_unlogged, base_url, book_slug, page_slug
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page_unlogged.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    studyguides = StudyGuides(chrome_page_unlogged)
    home = HomeRex(chrome_page_unlogged)

    # THEN: Study Guides icon is visible (only present in Principles of Economics 2e, American Government 2e,
    # Introduction to Business, Principles of Management, and Psychology 2e books)
    await expect(studyguides.study_guides_icon).to_be_visible()

    await studyguides.study_guides_icon.click()

    # THEN: Study Guides signup banner opens
    await expect(studyguides.study_guides_unlogged_banner).to_be_visible()

    # THEN: Study Guides signup page opens
    await studyguides.study_guides_unlogged_banner_signup.click()
    await expect(home.signup_page).to_be_visible()

    await expect(home.signup_page_student).to_be_visible()
    await expect(home.signup_page_educator_researcher).to_be_visible()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug", [("principles-management", "3-2-the-italian-renaissance")]
)
async def test_study_guides_unlogged_banner_login(
    chrome_page_unlogged, base_url, book_slug, page_slug
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded
    await chrome_page_unlogged.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
    studyguides = StudyGuides(chrome_page_unlogged)
    home = HomeRex(chrome_page_unlogged)

    # THEN: Study Guides icon is visible (only present in Principles of Economics 2e, American Government 2e,
    # Introduction to Business, Principles of Management, and Psychology 2e books)
    await expect(studyguides.study_guides_icon).to_be_visible()

    await studyguides.study_guides_icon.click()

    # THEN: Study Guides login banner opens
    await expect(studyguides.study_guides_unlogged_banner).to_be_visible()

    # THEN: Study Guides login page opens
    await home.login_link.click()
    await expect(home.login_page).to_be_visible()

    await expect(home.signup_page_facebook_link).to_be_visible()
    await expect(home.signup_page_google_link).to_be_visible()
