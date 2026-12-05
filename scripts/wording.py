STANDARD = {
    'heroPhrase': 'Something sweet.\nSomething delicious.',
    'heroButton': 'Treat yourself',
    'heroLine': 'Small-batch bakery on wheels · Chelmsford, MA',
    'heroImage': 'assets/splashscreen/airstream3.WebP',
    'heroImageAlt': 'Cindy’s silver bakery trailer.',
    'standHeading': 'At the stand today.',
    'preorderHeading': 'Pre-order from Whisk.',
    'preorderIntro': 'Whole bakes, planned ahead.',
    'preorderPageHeading': 'Pre-order menu.',
    'menuPageHeading': 'The menu.',
    'findKicker': 'Next stop',
    'findHeading': 'Find Whisk.',
    'aboutImage': 'assets/splashscreen/about.webp',
    'aboutImageAlt': 'Cindy serving visitors from the open window of the silver Whisk bakery trailer',
    'faqHeading': 'Good to know.',
    'faqIntro': 'Ordering, pickup, and ingredients.',
    'contactHeading': 'Say hello.',
    'contactIntro': 'For questions about the menu, pickup, or an existing order.',
    'privacyHeading': 'Privacy Policy',
    'contactNote': 'For an existing order, include your order number and pickup date. Please don’t send card details.',
}

FAQ = [
    {'id': 'order-went-through', 'question': 'How do I know my order went through?', 'answer': 'Look for Square’s confirmation and receipt. If checkout fails or you’re unsure whether you paid, check for a receipt and contact Cindy before trying again. A visit to this website is not proof of payment.'},
    {'id': 'storing', 'question': 'How should I store my baked goods?', 'answer': 'Look for storage notes in each menu item’s details, or ask Cindy when you collect your order.'},
    {'id': 'cookies', 'question': 'Does this website use tracking cookies?', 'answer': 'We haven’t added advertising trackers, analytics, or tracking cookies. The hosting provider may keep standard security logs. Square and social platforms have their own privacy policies when you visit their websites.'},
]

def words(site, key):
    value = site.get(key, '')
    return value if isinstance(value, str) and value.strip() else STANDARD[key]

def policy(text):
    from html import escape
    import re
    def inline(t):
        t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', escape(t))
        return re.sub(r'[^\s<>@]+@[^\s<>@]+\.[a-z]{2,}', lambda m: f'<a href="mailto:{m.group(0)}">{m.group(0)}</a>', t)
    out = ''
    for block in re.split(r'\n\s*\n', text.strip()):
        rows, para = [r.strip() for r in block.splitlines() if r.strip()], []
        def flush():
            nonlocal out, para
            if para: out += '<p>' + '<br>'.join(inline(r) for r in para) + '</p>'
            para = []
        n = 0
        while n < len(rows):
            r = rows[n]
            if r.startswith('## '):
                flush(); out += '<h2>' + inline(r[3:]) + '</h2>'
            elif r.startswith('- '):
                flush(); items = []
                while n < len(rows) and rows[n].startswith('- '):
                    items.append('<li>' + inline(rows[n][2:]) + '</li>'); n += 1
                out += '<ul>' + ''.join(items) + '</ul>'; continue
            else:
                para.append(r)
            n += 1
        flush()
    return out

def faq(site):
    return site['faq'] if isinstance(site.get('faq'), list) else FAQ
