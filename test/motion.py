"""Responsive and motion regression checks against a running BriefReady instance."""
from playwright.sync_api import sync_playwright
import os
from dashboard_helpers import start_review
base=os.environ.get('TEST_URL','http://127.0.0.1:3007')
with sync_playwright() as p:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if os.environ.get('CHROMIUM_EXECUTABLE'): opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
    browser=p.chromium.launch(**opts)
    desktop=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    desktop.on('pageerror',lambda e:errors.append(str(e)))
    desktop.goto(base,wait_until='networkidle')
    assert desktop.locator('html').get_attribute('data-theme')=='arctic'
    assert desktop.locator('.site-header').evaluate('el=>getComputedStyle(el).backdropFilter')=='none'
    desktop.get_by_role('button',name='Sign in').click()
    assert desktop.get_by_role('dialog').is_visible()
    desktop.keyboard.press('Escape')
    assert not desktop.get_by_role('dialog').is_visible()
    start_review(desktop)
    desktop.get_by_role('button',name='Analyze request').click()
    desktop.get_by_text('Review generated').wait_for()
    desktop.get_by_role('button',name='Missing',exact=True).click()
    assert desktop.locator('.requirement-list .requirement').count()>0
    assert desktop.locator('.requirement-list .badge:not(.missing)').count()==0
    desktop.get_by_role('button',name='All',exact=True).click()
    desktop.get_by_role('button',name='Projects',exact=False).click()
    desktop.get_by_role('heading',name='Project list').wait_for()
    desktop.get_by_role('button',name='Brief reviewer').click()
    assert desktop.get_by_role('heading',name='Requirement review').is_visible()
    desktop.get_by_role('button',name='Analyze request').click()
    desktop.get_by_text('Review generated').wait_for()
    desktop.locator('.toast').wait_for(state='hidden',timeout=6000)
    desktop.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    if os.environ.get('DESKTOP_SCREENSHOT'): desktop.screenshot(path=os.environ['DESKTOP_SCREENSHOT'])
    for width in [390,320,768]:
        mobile=browser.new_page(storage_state=desktop.context.storage_state(),viewport={'width':width,'height':844},reduced_motion='reduce')
        mobile.on('pageerror',lambda e:errors.append(str(e)))
        mobile.goto(base,wait_until='networkidle')
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth"), f'Initial overflow at {width}'
        assert float(mobile.locator('.view').evaluate("(el)=>parseFloat(getComputedStyle(el).animationDuration)")) < .01
        mobile.get_by_role('button',name='Start a brief review').click()
        mobile.get_by_label('Original project request').fill('Build a modern website with a contact form quickly.')
        mobile.get_by_role('button',name='Analyze request').click()
        mobile.get_by_text('Review generated').wait_for()
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth"), f'Result overflow at {width}'
        assert mobile.get_by_role('heading',name='Editable brief and next steps').is_visible()
        original=mobile.get_by_label('Project brief').input_value()
        mobile.get_by_label('Project brief').fill('Mobile draft')
        assert mobile.get_by_label('Project brief').input_value()=='Mobile draft'
        mobile.get_by_label('Project brief').fill(original)
        mobile.locator('h1').click()
        if width==390 and os.environ.get('MOBILE_SCREENSHOT'):
            mobile.locator('.toast').wait_for(state='hidden',timeout=6000)
            mobile.evaluate("window.scrollTo({top:0,behavior:'instant'}); document.querySelector('[aria-label=\"Project brief\"]').scrollTop=0")
            mobile.screenshot(path=os.environ['MOBILE_SCREENSHOT'],full_page=True)
        mobile.close()
    assert not errors,errors
    print('MOTION UI PASS: flat header, filters, navigation, modal Escape, editing, reduced motion, 320/390/768px layout without horizontal overflow; no page errors.')
    browser.close()
