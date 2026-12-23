import re

from playwright.async_api import TimeoutError as PlaywrightTimeoutError, expect


class NursingBooks:
    def __init__(self, page):
        self.page = page

    @property
    def nursing_content_warning_dialog_login(self):
        return self.page.get_by_test_id("navbar").get_by_test_id("nav-login")

    async def click_nursing_content_warning_dialog_login(self):
        await self.page.get_by_test_id("centered-content-row").get_by_test_id(
            "nav-login"
        ).click()

    @property
    def nursing_material_warning_dialog(self):
        return self.page.locator(
            ".content-warning-text",
            has_text=re.compile(
                r"^This material is intended for " r"a post-secondary student audience",
                re.IGNORECASE,
            ),
        )

    @property
    def ok_button(self):
        return self.page.get_by_role("button", name="Ok", exact=True)

    async def dismiss_nursing_material_warning_dialog(self):
        await self.ok_button.click()

    async def dismiss_ok_dialogs(self, max_dialogs=3):
        """Dismiss every dialog with an Ok button: the nursing content warning
        and the 'free account required' notice both use it. Either may or may
        not show, so only the wait is optional."""
        wait_ms = 10_000
        for _ in range(max_dialogs):
            try:
                await self.ok_button.wait_for(state="visible", timeout=wait_ms)
            except PlaywrightTimeoutError:
                return
            await self.ok_button.click()
            await expect(self.ok_button).to_be_hidden()
            wait_ms = 3_000  # a second dialog would appear quickly

    async def click_nursing_content_warning_dialog_create(self):
        await self.page.locator("a[href*='signup/student']").click()

    async def click_get_the_maternal_newborn_book_link(self):
        get_book = self.page.locator("button#books\\/maternal-newborn-nursing-ddb")
        await get_book.scroll_into_view_if_needed()
        await get_book.click()

    async def click_get_the_clinical_nursing_book_link(self):
        get_book2 = self.page.locator("button#books\\/clinical-nursing-skills-ddb")
        await get_book2.scroll_into_view_if_needed()
        await get_book2.click()

    async def click_maternal_newborn_book_view_online_link(self):
        maternal_view = self.page.get_by_role("menuitem", name="View online")
        await maternal_view.scroll_into_view_if_needed()
        await maternal_view.click()

    async def click_nursing_content_warning_dialog_goto(self):
        link = self.page.get_by_role("link", name="Go to your book")
        await link.wait_for(state="visible")
        await link.click()

    @property
    def study_tools_tour(self):
        return self.page.locator("[data-analytics-region='Nudge Study Tools']")

    @property
    def study_tools_tour_close_button(self):
        return self.page.locator("[aria-label='close overlay']")
