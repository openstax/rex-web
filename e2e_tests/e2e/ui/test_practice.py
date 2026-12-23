import pytest

from e2e_tests.e2e.ui.pages.practice import Practice
from e2e_tests.e2e.ui.pages.home import HomeRex

from playwright.async_api import expect
import re


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug, question_count",
    [("physics", "2-1-relative-motion-distance-and-displacement", 6)],
)
async def test_physics_book_practice_opens(
    chrome_page, base_url, book_slug, page_slug, question_count
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded and the Practice modal is opened
    practice = Practice(chrome_page)
    await practice.open(base_url, book_slug, page_slug)

    # THEN: Practice modal opens with correct chapter title and elements
    modal_title = await practice.practice_modal_title.inner_text()
    assert re.sub(r"[^a-z0-9]+", "-", modal_title.lower()).strip("-") == page_slug

    await expect(practice.practice_modal_progress_bar).to_have_count(question_count)

    await expect(practice.practice_modal_questions_section).to_be_visible()

    await expect(practice.practice_modal_progress_bar.first).to_be_visible()

    await expect(practice.practice_modal_start_button).to_be_visible()

    # THEN: Practice modal closes with Esc key
    await chrome_page.keyboard.press("Escape")

    await expect(practice.practice_modal).to_be_hidden()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug, question_count",
    [("physics", "13-3-wave-interaction-superposition-and-interference", 11)],
)
async def test_physics_book_practice_questions(
    chrome_page, base_url, book_slug, page_slug, question_count
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded and the Practice modal is opened
    practice = Practice(chrome_page)
    await practice.open(base_url, book_slug, page_slug)

    # THEN: Practice modal opens with correct chapter title and elements
    modal_title = await practice.practice_modal_title.inner_text()
    assert re.sub(r"[^a-z0-9]+", "-", modal_title.lower()).strip("-") == page_slug

    await expect(practice.practice_modal_progress_bar).to_have_count(question_count)

    # THEN: Chapter&Section menu opens
    await practice.practice_modal_chapter_section_filters.click()

    await expect(practice.practice_modal_chapter_section_filters).to_have_attribute(
        "aria-expanded", "true"
    )

    assert await practice.practice_modal_chapter_section_filters_list.count() > 1

    # THEN: Correct chapter is selected (blue text) in the list of chapters
    await expect(practice.practice_modal_one_chapter).to_have_attribute(
        "aria-current", "true"
    )

    await chrome_page.keyboard.press("Escape")

    # THEN: Click on Start now button closes the chapter&section filter menu
    await practice.practice_modal_start_button.click()

    # THEN: Answer list is shown
    await expect(practice.practice_modal_chapter_section_answers.first).to_be_visible()

    await expect(
        practice.practice_modal_chapter_section_answers_skip_button
    ).to_be_enabled()
    await expect(
        practice.practice_modal_chapter_section_answers_submit_button
    ).to_be_disabled()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug, question_count",
    [("physics", "20-3-electromagnetic-induction", 2)],
)
async def test_physics_book_practice_questions_answers(
    chrome_page, base_url, book_slug, page_slug, question_count
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded and the Practice modal is opened
    practice = Practice(chrome_page)
    await practice.open(base_url, book_slug, page_slug)

    # THEN: Practice modal opens with correct chapter title and elements
    modal_title = await practice.practice_modal_title.inner_text()
    assert re.sub(r"[^a-z0-9]+", "-", modal_title.lower()).strip("-") == page_slug

    await expect(practice.practice_modal_progress_bar).to_have_count(question_count)

    # THEN: Click on Start now button starts the practice session
    await practice.practice_modal_start_button.click()

    # THEN: Answer list is shown
    await expect(practice.practice_modal_chapter_section_answers.first).to_be_visible()

    await expect(
        practice.practice_modal_chapter_section_answers_skip_button
    ).to_be_enabled()
    await expect(
        practice.practice_modal_chapter_section_answers_submit_button
    ).to_be_disabled()

    # THEN: Picking and submitting answers happens according to
    # what answer is picked (correct or incorrect)
    await practice.practice_modal_chapter_section_incorrect_answer.click()
    await practice.practice_modal_chapter_section_answers_submit_button.click()

    await expect(
        practice.practice_modal_chapter_section_incorrect_answer.locator(
            ".answer-result"
        )
    ).to_have_text("Incorrect")

    await expect(practice.practice_modal_chapter_section_show_answer).to_be_visible()

    await practice.practice_modal_chapter_section_show_answer.click()

    await expect(
        practice.practice_modal_chapter_section_correct_answer.locator(".answer-result")
    ).to_have_text("Correct")

    await practice.practice_modal_chapter_section_answers_next_button.click()

    await practice.practice_modal_chapter_section_correct_answer2.click()
    await practice.practice_modal_chapter_section_answers_submit_button.click()

    await expect(
        practice.practice_modal_chapter_section_correct_answer2.locator(
            ".answer-result"
        )
    ).to_have_text("Correct")

    await practice.practice_modal_chapter_section_answers_finish_button.click()

    await expect(
        practice.practice_modal_chapter_section_answers_final_screen
    ).to_be_visible()

    await expect(
        practice.practice_modal_chapter_section_answers_continue_button
    ).to_be_visible()
    await expect(
        practice.practice_modal_chapter_section_answers_continue_button
    ).to_be_enabled()

    await chrome_page.keyboard.press("Escape")

    await expect(
        practice.practice_modal_chapter_section_answers_final_screen
    ).to_be_hidden()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug, question_count",
    [("physics", "3-1-acceleration", 3)],
)
async def test_physics_book_practice_questions_all_answers_skipped(
    chrome_page, base_url, book_slug, page_slug, question_count
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded and the Practice modal is opened
    practice = Practice(chrome_page)
    await practice.open(base_url, book_slug, page_slug)

    # THEN: Practice modal opens with correct chapter title and elements
    modal_title = await practice.practice_modal_title.inner_text()
    assert re.sub(r"[^a-z0-9]+", "-", modal_title.lower()).strip("-") == page_slug

    await expect(practice.practice_modal_progress_bar).to_have_count(question_count)

    # THEN: Click on Start now button starts the practice session
    await practice.practice_modal_start_button.click()

    # THEN: Answer list is shown and all questions can be skipped
    await expect(practice.practice_modal_chapter_section_answers.first).to_be_visible()

    await practice.practice_modal_chapter_section_answers_skip_button.click()

    await expect(
        practice.practice_modal_chapter_section_answers_submit_button
    ).to_be_disabled()

    await expect(
        practice.practice_modal_chapter_section_answers_next_button
    ).to_be_hidden()

    await practice.practice_modal_chapter_section_answers_skip_button.click()

    await expect(
        practice.practice_modal_chapter_section_answers_submit_button
    ).to_be_disabled()

    await expect(
        practice.practice_modal_chapter_section_answers_next_button
    ).to_be_hidden()

    await practice.practice_modal_chapter_section_answers_skip_button.click()

    await expect(
        practice.practice_modal_chapter_section_answers_next_button
    ).to_be_hidden()

    await expect(
        practice.practice_modal_chapter_section_answers_finish_button
    ).to_be_hidden()

    await expect(
        practice.practice_modal_chapter_section_answers_final_screen
    ).to_be_visible()

    await expect(
        practice.practice_modal_chapter_section_answers_continue_button
    ).to_be_visible()
    await expect(
        practice.practice_modal_chapter_section_answers_continue_button
    ).to_be_enabled()

    await chrome_page.keyboard.press("Escape")

    await expect(
        practice.practice_modal_chapter_section_answers_final_screen
    ).to_be_hidden()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "book_slug, page_slug, question_count",
    [("physics", "1-introduction", 6)],
)
async def test_physics_book_practice_questions_selection(
    chrome_page, base_url, book_slug, page_slug, question_count
):

    # GIVEN: Playwright, chromium and the rex_base_url

    # WHEN: The Home page is fully loaded and the Practice modal is opened
    practice = Practice(chrome_page)
    await practice.open(base_url, book_slug, page_slug)

    # THEN: Practice modal opens with correct chapter title and elements
    modal_title = await practice.practice_modal_title.inner_text()
    assert re.sub(r"[^a-z0-9]+", "-", modal_title.lower()).strip("-") in page_slug

    # THEN: Click Chapter&Section button to open the filter menu
    await practice.practice_modal_chapter_section_filters.click()

    await expect(
        practice.practice_modal_chapter_section_filters_list.first
    ).to_be_visible()

    # THEN: Click chapter and subchapter titles to open the start page
    await practice.practice_modal_chapter_section_mirrors_and_lenses_title.click()
    await practice.practice_modal_chapter_section_mirrors_and_lenses_subtitle.click()

    await expect(practice.practice_modal_progress_bar).to_have_count(question_count)

    await expect(practice.practice_modal_questions_section).to_be_visible()

    await expect(practice.practice_modal_progress_bar.first).to_be_visible()

    await expect(practice.practice_modal_start_button).to_be_visible()

    await expect(practice.practice_modal_title).to_have_text("16.3 Lenses")
