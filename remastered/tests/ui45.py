"""Browser test actions that use the visible game controls, including compact layouts."""
from pathlib import Path
import os
from urllib.parse import unquote, urlparse


def launch(engine):
    executable = os.getenv("CHROMIUM_PATH") if engine.name == "chromium" else None
    return engine.launch(executable_path=executable)


def open_game(page, url):
    # Keep file-based testing by default. In managed browsers, serve those same
    # bytes in memory on a single local origin, including on reload.
    if os.getenv("BW_TEST_HTTP") == "1" and url.startswith("file:"):
        path = Path(unquote(urlparse(url).path))
        url = "http://localhost:3201/" + path.name
        # Playwright also transports the bundled game over its control channel.
        # Allow for that transfer separately from the short action timeouts.
        page.set_default_navigation_timeout(15000)
        page.route(url, lambda r: r.fulfill(path=path, content_type="text/html"))
    page.goto(url)


def topic(page, title):
    page.locator(".topics45").get_by_role("button", name=title, exact=True).click()


def action(page, key):
    box, stage = page.locator("#box"), page.locator("#map-window")
    root = box if box.is_visible() else stage if stage.is_visible() else page
    button = root.locator(f'[data-act="{key}"]:visible').first
    if not button.count() and root is page and key.startswith(("page:", "pane:")):
        # The phone has five dock items. The remaining destinations are in All tasks.
        dest = {"page:desk": "pane:team", "page:strategy": "pane:identity"}.get(key, key)
        page.locator('[data-act="page:manage"]:visible').first.click()
        button = page.locator(f'.directory45 [data-act="{dest}"]:visible').first
    button.click()


def choose(field, value):
    """Exercise either a native setup field, inline choices or a searchable picker."""
    value = str(value)
    if field.is_visible():
        field.select_option(value)
        return
    options = field.locator('option').evaluate_all("items => items.map(o=>o.value)")
    index = options.index(value)
    control = field.locator("xpath=following-sibling::*[1]")
    if control.get_attribute("aria-haspopup") == "dialog":
        control.click()
        choices = field.page.locator("dialog.picker45 .pickerOptions45 button")
        choices.nth(index).click()
    else:
        control.locator("button").nth(index).click()
