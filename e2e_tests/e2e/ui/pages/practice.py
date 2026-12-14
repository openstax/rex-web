import pytest
from playwright.async_api import expect


class Practice:
    # Practice option for Practice Questions (Physics book)
    def __init__(self, page):
        self.page = page

    @property
    def practice_icon(self):
        return self.page.get_by_role("button", name="Practice", exact=True)

    @property
    def practice_modal(self):
        return self.page.get_by_test_id("show-practice-questions-body")

    @property
    def practice_modal_title(self):
        return self.page.locator("h2.show-practice-questions-section-title")

    @property
    def practice_modal_chapter_section_filters(self):
        return self.page.get_by_role(
            "button", name="Select Practice Questions by Chapter & Section"
        )

    @property
    def practice_modal_questions_section(self):
        return self.page.locator(".show-practice-questions-wrapper")

    @property
    def practice_modal_start_button(self):
        return self.page.get_by_role("button", name="Start now")

    @property
    def practice_modal_progress_bar(self):
        return self.page.locator("li.progress-bar-item--disabled")

    @property
    def practice_modal_chapter_section_filters_list(self):
        # Chapter&Section list of chapter/subchapter links
        return self.page.get_by_role("list", name="Filter by chapters").get_by_role(
            "listitem"
        )

    @property
    def practice_modal_one_chapter(self):
        return self.page.get_by_role(
            "button",
            name="Select Practice Questions by "
            "13.3 Wave Interaction: Superposition and Interference",
        )

    @property
    def practice_modal_chapter_section_answers(self):
        return self.page.locator(".answer-wrapper")

    @property
    def practice_modal_chapter_section_answers_skip_button(self):
        return self.page.get_by_role("button", name="Skip", exact=True)

    @property
    def practice_modal_chapter_section_answers_submit_button(self):
        return self.page.get_by_role("button", name="Submit", exact=True)

    @property
    def practice_modal_chapter_section_incorrect_answer(self):
        return self.page.locator("label.answer-block").filter(
            has_text="An electric current is induced if a bar magnet is placed near the wire loop."
        )

    @property
    def practice_modal_chapter_section_correct_answer(self):
        return self.page.locator("label.answer-block").filter(
            has_text="An electric current is induced if a bar magnet is moved through the wire loop."
        )

    @property
    def practice_modal_chapter_section_show_answer(self):
        return self.page.get_by_test_id("show-answer")

    @property
    def practice_modal_chapter_section_answers_next_button(self):
        return self.page.get_by_role("button", name="Next", exact=True)

    @property
    def practice_modal_chapter_section_correct_answer2(self):
        # Correct answer to the second question
        return self.page.locator("label.answer-block").filter(
            has_text="No, because magnetic flux through the loop remains constant."
        )

    @property
    def practice_modal_chapter_section_answers_finish_button(self):
        return self.page.get_by_role("button", name="Finish", exact=True)

    @property
    def practice_modal_chapter_section_answers_final_screen(self):
        return self.page.locator(".final-screen").get_by_text(
            "You have reached the end of this set!"
        )

    @property
    def practice_modal_chapter_section_answers_continue_button(self):
        # Continue button to the next question
        return self.page.get_by_role("button", name="Continue", exact=True)

    @property
    def practice_modal_chapter_section_mirrors_and_lenses_title(self):
        return self.page.get_by_role("button", name="Mirrors and Lenses")

    @property
    def practice_modal_chapter_section_mirrors_and_lenses_subtitle(self):
        return self.page.get_by_role(
            "button", name="Select Practice Questions by 16.3 Lenses"
        )

    async def open(self, base_url, book_slug, page_slug):
        await self.page.goto(f"{base_url}/books/{book_slug}/pages/{page_slug}")
        await expect(self.practice_icon).to_be_visible()
        await self.practice_icon.click()
        await expect(self.practice_modal).to_be_visible()
