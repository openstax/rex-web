# REX end-to-end tests

Playwright tests for REX, written in Python with pytest.

* `e2e/ui/` holds the browser tests. CI runs these with `.github/workflows/playwright.yml`.
* `pdf-tools/` and `docx-tools/` hold scripts that compare generated PDF and DOCX files. CI does not
  run them. Read the comment at the top of each script before running it.

# Run the tests

Testing requires [Python](https://www.python.org/downloads/) 3.11 or later.

### Install dependencies

From the `e2e_tests` directory:

`pip install -r requirements.txt`

`playwright install chromium`

### Run the tests

The tests log in to REX, so they need a test account:

`pytest --base-url=https://staging.openstax.org --rex_user EMAIL --rex_password PASSWORD e2e`

Replace `EMAIL` and `PASSWORD` with the test account's login. You can set the `REX_USER` and
`REX_PASSWORD` environment variables instead of passing `--rex_user` and `--rex_password`.

To keep those variables in a `.env` file in this directory, which git ignores, run the tests
through `dotenv`:

`dotenv run -- pytest --base-url=https://staging.openstax.org e2e`

To see which test code ran, add `--cov=e2e --cov-report=html` and open `htmlcov/index.html`. This
covers only the Python test code, not REX itself.

Point `--base-url` at another environment, such as `https://openstax.org`, to test it instead of
staging.

### Browser options

These options come from `pytest-playwright`:

* `--headed` shows the browser window.
* `--slowmo 500` waits 500 milliseconds between browser actions instead of the default 1800.
* `--browser firefox` runs the tests in Firefox instead of Chromium. Run
  `playwright install firefox` first.
* `--browser-channel chrome` uses an installed Google Chrome instead of Playwright's Chromium.
* `--device "iPhone 13"` makes the test pages emulate that device instead of using the default
  1920×1080 window. Logging in still uses the desktop window.

The tests start their own browsers, so `pytest-playwright`'s `page` fixture and its `--video`,
`--tracing` and `--screenshot` options have no effect on them.
