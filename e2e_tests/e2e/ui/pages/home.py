import re

import pytest

from playwright.async_api import expect
import re


class HomeRex:
    def __init__(self, page):
        self.page = page

    # openstax.org homepage

    @pytest.mark.asyncio
    async def click_openstax_logo(self):
        await self.page.get_by_test_id("navbar").get_by_role("img").click()

    # Subjects homepage

    @property
    def book_toc_slideout_is_visible(self):
        return self.page.get_by_test_id("toc")

    @pytest.mark.asyncio
    async def click_book_cover_link(self):
        await self.page.locator("a").get_by_text("Calculus Volume 1").click()

    # Highlights and Notes

    @pytest.mark.asyncio
    async def highlights_option_is_visible(self):
        return await self.page.locator("#nudge-study-tools").is_visible()

    @pytest.mark.asyncio
    async def click_highlights_option(self):
        await self.page.locator("#nudge-study-tools > button").click()

    @pytest.mark.asyncio
    async def close_highlights_option_page(self):
        await self.page.get_by_test_id("close-highlights-popup").click()

    @property
    def highlights_option_page(self):
        return self.page.locator("div").get_by_test_id("highlights-popup-wrapper")

    @pytest.mark.asyncio
    async def click_highlights_option_page_menu(self):
        await self.page.get_by_test_id("highlight-dropdown-menu-toggle").first.click()

    @pytest.mark.asyncio
    async def click_highlights_option_page_menu_edit(self):
        await self.page.locator("li").get_by_role("button", name="Edit").click()

    @pytest.mark.asyncio
    async def fill_highlights_option_edit_note_field(self, value):
        await self.page.locator("textarea[placeholder='Add a note']").fill(value)

    @pytest.mark.asyncio
    async def click_highlights_option_edit_save_button(self):
        await self.page.locator("div").get_by_role("button", name="Save").click()

    @pytest.mark.asyncio
    async def click_highlights_option_page_menu_delete(self):
        await self.page.locator("li").get_by_role("button", name="Delete").click()

    @pytest.mark.asyncio
    async def click_highlights_option_page_menu_delete_delete(self):
        await self.page.locator("div").get_by_test_id("delete").click()

    @property
    def highlights_option_page_is_empty(self):
        return self.page.locator("div").get_by_test_id("show-myhighlights-body")

    # Book page navigation

    @pytest.mark.asyncio
    async def content_page_previous_next_page_bar_is_visible(self):
        prevnext_locator = self.page.locator('[data-analytics-region="prev-next"]')
        await prevnext_locator.scroll_into_view_if_needed()
        return await prevnext_locator.is_visible()

    @pytest.mark.asyncio
    async def click_content_page_previous_link(self):
        prev_locator = self.page.locator(
            '[data-analytics-region="prev-next"] [data-analytics-label="prev"]'
        )
        await prev_locator.scroll_into_view_if_needed()
        await prev_locator.click()

    @pytest.mark.asyncio
    async def click_content_page_next_link(self):
        next_locator = self.page.locator(
            '[data-analytics-region="prev-next"] [data-analytics-label="next"]'
        )
        await next_locator.scroll_into_view_if_needed()
        await next_locator.click()

    @property
    def subject_listing_book(self):
        return self.page.locator("a").get_by_text("Astronomy")

    @pytest.mark.asyncio
    async def click_cookieyes_accept(self):
        await self.page.get_by_role("button", name="Accept All").click()

    # Login

    @property
    def login_page(self):
        return self.page.locator("#login-page")

    @property
    def signup_page(self):
        return self.page.get_by_role("heading", name="Welcome! Join OpenStax as")

    @property
    def signup_page_student(self):
        return self.page.get_by_role("link", name="Student")

    @property
    def signup_page_educator_researcher(self):
        return self.page.get_by_role("link", name="Educator / Researcher")

    @property
    def signup_page_facebook_link(self):
        return self.page.get_by_role("link", name="Facebook")

    @property
    def signup_page_google_link(self):
        return self.page.get_by_role("link", name="Google")

    @property
    def login_link(self):
        return self.page.get_by_role("link", name="Log in")

    @pytest.mark.asyncio
    async def fill_user_field(self, value):
        await self.page.locator("#login_form_email").fill(value)

    @pytest.mark.asyncio
    async def fill_password_field(self, value):
        await self.page.locator("#login_form_password").fill(value)

    @pytest.mark.asyncio
    async def click_continue_login(self):
        await self.page.locator("input.primary").get_by_text("Continue").click()

    @pytest.mark.asyncio
    async def logged_in_user_dropdown_is_visible(self):
        return (
            await self.page.locator("div")
            .get_by_test_id("user-nav-toggle")
            .is_visible()
        )

    async def click_logged_in_user_dropdown(self):
        toggle = self.page.get_by_test_id("user-nav-toggle")
        await expect(toggle).to_be_enabled()

        await toggle.click()
        try:
            await expect(toggle).to_have_attribute(
                "aria-expanded", "true", timeout=2000
            )
        except AssertionError:
            await toggle.click()
            await expect(toggle).to_have_attribute("aria-expanded", "true")

    @pytest.mark.asyncio
    async def logout_link_is_visible(self):
        return await self.page.get_by_role("menuitem", name="Log out").is_visible()

    @pytest.mark.asyncio
    async def click_logout_link(self):
        await self.page.get_by_role("menuitem", name="Log out").click()

    @property
    def small_login_box(self):
        return self.page.get_by_text(
            "Log in to highlight and take notes. It’s 100% free.Log inCancel"
        )

    @pytest.mark.asyncio
    async def click_small_login_box_cancel(self):
        await self.page.get_by_role("button", name="Cancel").click()

    @pytest.mark.asyncio
    async def click_small_login_box_login(self):
        await self.page.get_by_test_id("confirm").click()

    # Book chapter section

    @pytest.mark.asyncio
    async def double_click_text(self):
        await self.page.locator("p#eip-342").dblclick()

    async def double_click_chemistry_text(self):
        await self.page.locator("p").filter(
            has_text="As described in the previous module"
        ).dblclick()

    @pytest.mark.asyncio
    async def click_other_text(self):
        await self.page.locator("#fs-id1170323854379").click()

    async def double_click_other_text(self):
        other_text = (
            self.page.locator("p").filter(has_text="extremely rare on Earth").first
        )
        await other_text.click(click_count=3)

    @pytest.mark.asyncio
    async def select_text(self):
        await self.page.locator("p:has-text('impact history')").select_text()

    @pytest.mark.asyncio
    async def click_astronomy_book_chapter93(self):
        await self.page.get_by_test_id("content-link-test").get_by_text(
            "Impact Craters"
        ).click()

    # Highlight box and highlights

    async def highlight_box_trash_icon_is_visible(self):
        return await self.page.get_by_test_id("editcard-trash-icon").is_visible()

    @property
    def highlight_box_trash_icon(self):
        return self.page.get_by_test_id("editcard-trash-icon")

    async def click_highlight_box_trash_icon(self):
        await self.page.get_by_test_id("editcard-trash-icon").click()

    @pytest.mark.asyncio
    async def oneclick_highlight_infobox(self):
        # This element has 2 selector states, edit highlight and create highlight,
        # so let's use a generic one
        await self.highlight_infobox.get_by_role(
            "button",
            name=re.compile(r"click here to (create|edit) highlight", re.IGNORECASE),
        ).click()

    @property
    def closed_highlight_infobox(self):
        # This element has 2 selector states, edit highlight and create highlight,
        # so let's use a generic one
        return self.page.get_by_role(
            "button",
            name=re.compile(r"click here to (create|edit) highlight", re.IGNORECASE),
        )

    @property
    def next_equation(self):
        return self.page.locator("mjx-container").filter(
            has=self.page.locator(
                'mjx-math[data-semantic-structure="(29 (20 (17 0 16 1) 2 (19 3 18 4)) 6 '
                '(28 8 21 9 22 10 23 11 24 12 25 13 26 14 27 15))"]'
            )
        )

    @property
    def highlight_infobox(self):
        return self.page.get_by_role("dialog", name="Edit highlighted note")

    @property
    def highlight_box(self):
        # This element has 2 selector states, Add a note and Edit note,
        # so let's use a generic one
        return self.highlight_infobox.get_by_role(
            "textbox", name=re.compile(r"^(Add a note|Edit note)$")
        )

    @pytest.mark.asyncio
    async def click_highlight_box_note_field(self):
        await self.highlight_box.click()

    @pytest.mark.asyncio
    async def fill_highlight_box_note_field(self, value):
        await self.highlight_box.fill(value)

    @property
    def highlight_box_colors(self):
        return self.highlight_infobox.get_by_test_id("highlight-colors-picker")

    @pytest.mark.asyncio
    async def click_highlight_box_purple_color(self):
        await self.page.locator("div").get_by_title("purple").first.click()

    @pytest.mark.asyncio
    async def click_highlights_option_green_color(self):
        await self.page.locator("div").get_by_title("green").first.click()

    @property
    def highlights_option_text_color_check_purple(self):
        return self.page.locator(".highlight-content-wrapper").filter(
            has_text="notepurple"
        )

    @property
    def highlights_option_text_color_check_yellow(self):
        return self.page.get_by_test_id("color-indicator").filter(
            has=self.page.locator('input[type="radio"][name="yellow"]')
        )

    @property
    def yellow_color_input(self):
        return self.highlights_option_text_color_check_yellow.locator("input")

    @property
    def highlights_option_text_color_check_green(self):
        return self.page.locator(".highlight-content-wrapper").filter(
            has_text="notegreen"
        )

    @pytest.mark.asyncio
    async def small_highlighted_note_box_is_visible(self):
        return (
            await self.page.get_by_role("dialog")
            .filter(has=self.page.get_by_label("Actions"))
            .is_visible()
        )

    @property
    def small_highlight_box(self):
        return self.page.get_by_role("dialog").filter(
            has=self.page.get_by_label("Actions")
        )

    @property
    def small_highlight_box_3dot_icon(self):
        return self.page.get_by_role("button", name="Actions for highlighted text")

    @pytest.mark.asyncio
    async def click_small_highlight_box_dropdown(self):
        await self.page.get_by_test_id("card").get_by_role("button").click()

    @pytest.mark.asyncio
    async def click_small_highlight_box_delete_button(self):
        await self.page.get_by_test_id("card").get_by_text("Delete").click()

    @pytest.mark.asyncio
    async def click_delete_highlight_button(self):
        await self.page.locator("div").get_by_test_id("confirm").click()

    @pytest.mark.asyncio
    async def click_small_highlight_box_edit_button(self):
        await self.page.get_by_test_id("card").get_by_text("Edit").click()

    @property
    def yellow_highlighted_text(self):
        # Highlighted text has 2 states (selected, not selected), making it universal
        return self.page.locator("mark").filter(
            has=self.page.get_by_role(
                "note", name=re.compile(r"^Start (selected )?yellow highlight$")
            )
        )

    @property
    def yellow_highlighted_text_start(self):
        # The tab stop inside the highlight: the screen-reader "Start ... highlight" note
        return self.yellow_highlighted_text.get_by_role(
            "note", name=re.compile(r"^Start (selected )?yellow highlight$")
        )

    @pytest.mark.asyncio
    async def click_highlight_box_save_button(self):
        await self.page.locator("div").get_by_test_id("save").click()

    @property
    def highlight_box_save_button(self):
        return self.page.get_by_test_id("save")

    @property
    def highlight_box_cancel_button(self):
        return self.page.get_by_test_id("cancel")

    @property
    def overlapping_highlights_message(self):
        return self.page.locator("div").get_by_test_id("banner-body")

    @pytest.mark.asyncio
    async def overlapping_highlights_message_is_visible(self):
        return await self.page.locator("div").get_by_test_id("banner-body").is_visible()

    @pytest.mark.asyncio
    async def click_new_chapter(self):
        await self.page.locator("div").get_by_text("The Origin of the Moon").click()

    async def click_show_hide_solution_link(self):
        summary = self.page.locator('summary[data-content="Show/Hide Solution"]').first

        await expect(summary).to_be_attached(timeout=60000)
        await summary.scroll_into_view_if_needed()
        await expect(summary).to_be_visible()

        await summary.click()

    # Unsaved highlight dialog

    @pytest.mark.asyncio
    async def unsaved_highlight_dialog_is_visible(self):
        return (
            await self.page.locator("div")
            .get_by_text("Discard unsaved changes?")
            .is_visible()
        )

    @pytest.mark.asyncio
    async def unsaved_highlight_dialog_discard_button_is_visible(self):
        return (
            await self.page.locator("div")
            .get_by_test_id("discard-changes")
            .is_visible()
        )

    @pytest.mark.asyncio
    async def click_discard_changes_button(self):
        await self.page.locator("div").get_by_test_id("discard-changes").click()

    @pytest.mark.asyncio
    async def unsaved_highlight_dialog_cancel_button_is_visible(self):
        return (
            await self.page.locator("div").get_by_test_id("cancel-discard").is_visible()
        )

    @pytest.mark.asyncio
    async def click_cancel_changes_button(self):
        await self.page.locator("div").get_by_test_id("cancel-discard").click()

    # Error states and pages

    @property
    def subjects_error_page(self):
        return self.page.locator("h1").get_by_text("Subject not found")

    @pytest.mark.asyncio
    async def click_view_all_subjects_link(self):
        await self.page.locator("a").get_by_text("View all").click()

    # Content search

    @property
    def content_search_field_is_visible(self):
        return self.page.get_by_test_id("desktop-search-input")

    @pytest.mark.asyncio
    async def click_search(self):
        await self.content_search_field_is_visible.click()

    @pytest.mark.asyncio
    async def fill_search_field(self, value):
        await self.content_search_field_is_visible.fill(value)

    @pytest.mark.asyncio
    async def click_search_magnifier_icon(self):
        await self.page.get_by_role("button", name="Search").click()

    @property
    def search_result_is_visible(self):
        return self.page.get_by_test_id("search-results-sidebar")

    @pytest.mark.asyncio
    async def close_unsuccessful_search_result_sidebar(self):
        await self.page.get_by_test_id("close-search-noresults").click()

    @pytest.mark.asyncio
    async def close_successful_search_result_sidebar(self):
        await self.page.get_by_test_id("close-search").click()

    @pytest.mark.asyncio
    async def click_first_search_result(self):
        await self.page.locator("details > ol > li > a:nth-child(2)").first.click()

    @pytest.mark.asyncio
    async def click_search_result(self):
        await self.page.locator("div").get_by_test_id("search-result").get_by_text(
            "about the Sun (88"
        ).click()

    # Citation and Attribution

    async def click_citation_attribution_dropdown(self):
        citation_locator = self.page.get_by_label("Citation/Attribution")
        await citation_locator.scroll_into_view_if_needed()
        await citation_locator.click()

    async def citation_attribution_heading_is_visible(self, heading_name: str):
        citation_locator = self.page.get_by_role("heading", name=heading_name, level=3)
        await citation_locator.scroll_into_view_if_needed()
        return await citation_locator.is_visible()

    @property
    def citation_attribution_locator(self):
        return self.page.get_by_test_id("attribution-details")

    @property
    def citation_attribution_paragraphs(self):
        # Get all li elements within the attribution details
        li_items = self.citation_attribution_locator.locator("li")
        return li_items

    # Clears blockers/overlays

    @pytest.mark.asyncio
    async def clear_all_blockers(self):
        await self.page.evaluate(
            """() => {
            document.querySelectorAll('div[class*="ClickBlocker"]').forEach(el => el.remove());
        }"""
        )

    # Checks selected text

    async def get_selected_text(self) -> str:
        return await self.page.evaluate("() => window.getSelection().toString()")

    # Highlight deletion

    async def delete_highlight_from_page_menu(self):
        """Deletes the highlight via the page menu. The Highlights panel must be already open."""
        await self.click_highlights_option_page_menu()
        await self.click_highlights_option_page_menu_delete()
        await self.click_highlights_option_page_menu_delete_delete()

    async def delete_existing_highlight(
        self, open_highlights: bool = True, discard_changes: bool = False
    ):
        """Deletes the highlight via the Highlights page menu.

        open_highlights=False: the Highlights panel is already open, so don't click
            the option again (clicking it a second time could close the panel).
        discard_changes=True: there is an unsaved note; leaving the highlight box
            asks to discard changes first.
        """
        if open_highlights:
            await self.click_highlights_option()
        if discard_changes:
            await self.click_discard_changes_button()
        await self.delete_highlight_from_page_menu()
