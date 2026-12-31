"""Public site, accessibility, loading, error and account boundaries."""
import os
from playwright.sync_api import sync_playwright,expect
from dashboard_helpers import start_review, check_accessibility
base=os.environ.get('TEST_URL','http://127.0.0.1:3007')
routes=['/','/product','/use-cases','/pilot','/about','/contact','/help','/privacy','/terms']
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script("localStorage.setItem('briefready-theme','ember')")
    page.set_default_timeout(9000)
    for route in routes:
        response=page.goto(base+route,wait_until='networkidle')
        assert response.status==200,route
        expect(page.locator('main h1')).to_have_count(1)
        assert page.locator('html').get_attribute('data-theme')=='arctic'
        assert page.locator('.theme-picker,.theme-swatch,.project-entry,.sidebar').count()==0
        assert page.locator('img').evaluate_all('nodes=>nodes.every(n=>n.alt && n.complete && n.naturalWidth>0)')
        assert page.locator('html').get_attribute('lang')=='en'
        assert page.locator('button,a').evaluate_all('nodes=>nodes.every(n=>n.textContent.trim()||n.ariaLabel||n.querySelector("img[alt]"))')
        for width in [320,390,768,1024,1440]:
            page.set_viewport_size({'width':width,'height':900})
            page.wait_for_timeout(65)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(route,width)
            if os.environ.get('PREVIEW_DIR') and route=='/' and width in [390,1440]:
                page.screenshot(path=os.path.join(os.environ['PREVIEW_DIR'],'mobile.png' if width==390 else 'public.png'),full_page=width==1440)
        check_accessibility(page,route)
        if route=='/':
            page.keyboard.press('Tab')
            assert page.locator(':focus').count()==1
    assert page.goto(base+'/unknown-route').status==404
    assert page.goto(base+'/demo',wait_until='networkidle').status==200
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_role('button',name='Analyze request').click()
    expect(page.get_by_role('heading',name='Requirement review')).to_be_visible()
    expect(page.get_by_text('Optional · Feature',exact=True).first).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not page.context.cookies()
    page.set_viewport_size({'width':1440,'height':900})
    page.goto(base+'/help')
    page.get_by_role('link',name='Sign in').click()
    expect(page.get_by_role('dialog',name='Sign in')).to_be_visible()
    page.keyboard.press('Escape')
    start_review(page)
    page.get_by_role('button',name='Analyze request').click()
    page.get_by_text('Review generated').wait_for()
    page.get_by_label('Project name').fill('Permission check')
    page.get_by_role('button',name='Create project').click()
    page.get_by_text('Private project created').wait_for()
    page.get_by_role('button',name='Dashboard').click()
    expect(page.locator('.project-entry')).to_contain_text('Not agreed')
    def intercept(route):
        action=route.request.post_data_json.get('action')
        if action=='get':
            route.fulfill(status=403,json={'error':'No permission'})
        elif action=='list':
            route.fulfill(status=503,json={'error':'Service unavailable'})
        else:
            route.continue_()
    page.route('**/api/action',intercept)
    page.locator('.project-entry').click()
    expect(page.locator('main').get_by_role('alert')).to_contain_text('Access unavailable')
    expect(page.locator('.project-entry')).to_have_count(0)
    page.get_by_role('button',name='Retry').click()
    expect(page.locator('main').get_by_role('alert')).to_contain_text('Service unavailable')
    page.unroute('**/api/action')
    page.get_by_role('button',name='Retry').click()
    expect(page.locator('.project-entry')).to_have_count(1)
    assert not errors,errors
    print('ARCTIC PASS: 9 public routes at 5 widths, heading, keyboard, link and image checks, login, empty budget, 403 and 503 recovery.')
    browser.close()
