import uuid

def start_review(page):
    page.get_by_role('button',name='Create account',exact=True).click()
    dialog=page.get_by_role('dialog')
    dialog.get_by_label('Name',exact=True).fill('Demo tester')
    dialog.get_by_label('Email',exact=True).fill(uuid.uuid4().hex+'@example.com')
    dialog.get_by_label('Password (8+ characters)').fill('demo-password-123')
    dialog.get_by_role('button',name='Create account',exact=True).click()
    page.get_by_role('button',name='Start a brief review').click()
    page.get_by_label('Original project request').fill('Build a modern website with a contact form quickly. No shop.')

def check_accessibility(page,screen):
    import os
    from pathlib import Path
    if not os.environ.get('AXE_PATH'):
        return
    if not page.evaluate('Boolean(window.axe)'):
        page.evaluate(Path(os.environ['AXE_PATH']).read_text(encoding='utf-8')+'\n;void 0;')
    issues=page.evaluate('''async () => (await axe.run(document, {
        runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}
    })).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>n.target)])''')
    print('AXE',screen,issues,flush=True)
    if os.environ.get('AXE_STRICT'):
        assert not issues, (screen,issues)
