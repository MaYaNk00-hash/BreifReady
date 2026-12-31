import os
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('TEST_URL', 'http://127.0.0.1:3317')

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page = browser.new_page(viewport={'width': 943, 'height': 990})
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda error: errors.append(error))

    def provider(route):
        action = route.request.post_data_json['action']
        if action == 'capabilities':
            route.fulfill(json={'recovery': True})
        elif action == 'me':
            route.fulfill(json={'user': None})
        elif action == 'login':
            route.fulfill(status=401, json={'error': 'Invalid email or password.'})
        elif action == 'forgotPassword':
            route.fulfill(json={'ok': True})
        elif action == 'signup':
            route.fulfill(json={'verificationRequired': True})
        else:
            route.abort()

    page.route('**/api/action', provider)
    page.goto(base + '/?auth=login')
    modal = page.get_by_role('dialog')
    modal.get_by_label('Email').fill('fixture@example.com')
    modal.get_by_label('Password').fill('example-only')
    modal.get_by_role('button', name='Sign in', exact=True).click()
    expect(modal.get_by_role('alert')).to_contain_text('Invalid email')
    page.keyboard.press('Escape')
    expect(modal).to_have_count(0)
    expect(page.locator('main').get_by_role('alert')).to_have_count(0)
    page.get_by_role('button', name='Sign in', exact=True).click()
    expect(modal.get_by_label('Password')).to_have_value('')
    modal.get_by_text('Forgot password?').click()
    modal.get_by_role('button', name='Send recovery email').click()
    expect(modal.get_by_role('status')).to_contain_text('recovery link')
    modal.get_by_text('Need an account? Register').click()
    expect(modal.get_by_role('status')).to_have_count(0)
    modal.get_by_label('Name', exact=True).fill('Fixture')
    modal.get_by_label('Password').fill('example-only')
    modal.get_by_role('button', name='Create account').click()
    expect(modal.get_by_role('status')).to_contain_text('confirmation link')
    page.goto(base + '/?callback=1#access_token=synthetic&type=signup')
    expect(modal.get_by_role('status')).to_contain_text('Email confirmed')
    assert '#' not in page.url
    page.goto(base + '/?callback=2#error=access_denied&error_code=otp_expired')
    expect(modal.get_by_role('status')).to_contain_text('expired')
    assert '#' not in page.url
    page.goto(base + '/?callback=3#access_token=synthetic&type=recovery')
    expect(modal.get_by_role('button', name='Update password')).to_be_visible()
    assert '#' not in page.url
    page.keyboard.press('Escape')
    page.get_by_role('button', name='Sign in', exact=True).click()
    expect(modal.get_by_label('Email')).to_be_visible()
    assert not errors
    browser.close()
    print('AUTH UI PASS: failure dismissal, password clearing, registration, recovery, confirmation and expired callbacks.')
