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

Point `--base-url` at another environment, such as `https://openstax.org`, to test it instead of
staging.
