const { test, expect } = require('@playwright/test');

test('signs in, adds iPhone X, and completes purchase', async ({ page }) => {
    await page.goto('https://rahulshettyacademy.com/loginpagePractise/');

    // fill credentials (visible on page)
    await page.fill('#username', 'rahulshettyacademy');
    await page.fill('#password', 'Learning@830$3mK2');

    // agree to terms if not already checked
    const terms = page.locator('#terms');
    if (await terms.count() && !(await terms.isChecked())) await terms.check();

    // click sign in and wait for navigation to shop
    await page.click('#signInBtn');
    await page.waitForURL('**/angularpractice/shop', { timeout: 15000 });
    await expect(page).toHaveURL(/.*angularpractice\/shop/);

    // find and add "iPhone X" to cart
    const products = page.locator('.card');
    const count = await products.count();
    for (let i = 0; i < count; i++) {
        const title = await products.nth(i).locator('h4 a').textContent();
        if (title && title.toLowerCase().includes('iphone x')) {
            await products.nth(i).locator('button:has-text("Add")').click();
            break;
        }
    }

    // go to checkout (nav)
    const navCheckout = page.locator('a:has-text("Checkout")').first();
    await navCheckout.click();

    // on cart page, proceed to checkout (button may be labeled Checkout or Proceed)
    const cartCheckoutBtn = page.locator('button:has-text("Checkout")');
    if (await cartCheckoutBtn.count() > 0) {
        await cartCheckoutBtn.first().click();
    } else {
        const proceedBtn = page.locator('button:has-text("Proceed")');
        if (await proceedBtn.count() > 0) await proceedBtn.first().click();
    }

    // Fill country (type slowly to trigger suggestions) and select India
    const countryInput = page.locator('#country');
    let countryField;
    if (await countryInput.count() === 0) {
        // fallback to common placeholder selector
        countryField = page.locator('input[placeholder="Country"]').first();
    } else {
        countryField = countryInput;
    }

    await countryField.click();
    // type slowly per character so suggestions load reliably
    const slowText = 'ind';
    for (const ch of slowText) {
        await countryField.type(ch, { delay: 150 });
    }

    // wait for suggestions and click India
    await page.waitForSelector('.suggestions', { timeout: 10000 });
    await page.click('text=India');
    // wait for suggestions dropdown to disappear before proceeding
    await page.waitForSelector('.suggestions', { state: 'hidden', timeout: 5000 });

    // agree terms on checkout page and complete purchase
    // robustly toggle the checkbox: prefer clicking its label (if present),
    // otherwise set `.checked` via JS (dispatching change event) as a fallback.
    const checkboxLocator = page.locator('input[type="checkbox"]').first();
    if (await checkboxLocator.count() > 0) {
        const checkboxId = await checkboxLocator.getAttribute('id');
        let clicked = false;
        if (checkboxId) {
            const label = page.locator(`label[for="${checkboxId}"]`);
            if (await label.count() > 0) {
                try {
                    await label.click({ timeout: 3000 });
                    clicked = true;
                } catch (err) {
                    // ignore and fall back
                }
            }
        }
        if (!clicked) {
            // If clicking the label failed (or no label), set the checkbox directly and emit events
            await checkboxLocator.evaluate((el) => {
                el.checked = true;
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
            });
        }
        // small pause to allow any UI reactions
        await page.waitForTimeout(250);
    }

    // click Purchase / Place Order button (try normal click then force as fallback)
    const purchaseBtn = page.locator('input[type="submit"], button:has-text("Purchase"), button:has-text("Place Order")').first();
    try {
        await purchaseBtn.click({ timeout: 5000 });
    } catch (err) {
        await purchaseBtn.click({ force: true });
    }

    // assert that a success/confirmation message appears
    const success = page.locator('.alert-success, .alert');
    await expect(success).toContainText(/Success|Success!|Thank you|Order/);
});
