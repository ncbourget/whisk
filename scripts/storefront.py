"""Public pages generated from the same menu maintained by the editor."""
from html import escape as e
import json
import re
from urllib.parse import quote, urlencode
from pathlib import Path
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from concept import render_concept, more_tile, SOCIAL_ICONS
from product_photos import render_photo, live as sq_live, label as sq_label
from wording import words, policy

ROOT=Path(__file__).resolve().parents[1]
OUT='<svg class="arrow-icon" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 9 9 3M4.5 3H9v4.5"/></svg>'
BACK='<svg class="arrow-icon" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 6H2.5M5.5 3 2.5 6l3 3"/></svg>'
def render_storefront(data, legacy):
    site=data['site']; base=site['basePath'].rstrip('/')
    items=sorted((i for i in data['menu'] if i['available']),key=lambda i:i['position'])
    preorders=sorted((i for i in data.get('preorders', []) if i['available']),key=lambda i:i['position'])
    home=render_concept(data)
    # Top nav: white condensed logo on Whisk Blue.
    home=home.replace('src="'+e(base)+'/assets/brand/final/condensed-logo.webp"','src="'+e(base)+'/assets/brand/final/condensed-logo-white.webp"')
    # Hero: a small torn-paper tag overlapping the bottom of the panel, linking to the pre-order menu.
    home=home.replace('</div><span class="hero-aside','<p class="hero-line">'+e(words(site,'heroLine'))+'</p></div><span class="hero-aside',1)
    if site.get('showPreorderMenu',True):
        home=home.replace('</div><span class="hero-aside','<a class="hero-cta" href="'+e(base)+'/preorder/"><span>'+e(words(site,'heroButton'))+'</span><span class="hero-cta-arrow" aria-hidden="true">'+OUT+'</span></a></div><span class="hero-aside',1)
    # Hero panel: white logo on Whisk Blue (Meredith's 'Full-White' variation).
    home=home.replace('class="hero-logo" src="'+e(base)+'/assets/brand/final/full-logo.webp"','class="hero-logo" src="'+e(base)+'/assets/brand/final/full-logo-white.webp"',1)
    if not site.get('showStandMenu',True):
        home=re.sub(r'<section class="recipe" aria-labelledby="possibilities">.*?</section>', '', home, count=1, flags=re.S)
    home=home.replace(f'href="{e(base)}/about/"',f'href="{e(base)}/#about"')
    home=home.replace(f'href="{e(base)}/find-us/"',f'href="{e(base)}/#find-whisk"')
    # Public cart contains no administrative data, credentials, or payment information.
    catalog=[{**{k:i[k] for k in ['id','name','price','soldOut','image','imageAlt']},'orderOpens':i.get('orderOpens',''),'orderCloses':i.get('orderCloses','')} for i in preorders] if site.get('showPreorderMenu',True) else []
    for item,source in zip(catalog,preorders): item['linked']=bool(source.get('squareVariationId'))
    runtime=json.dumps({'items':catalog,'currency':site['currency'],'base':base,'demo':site['demo'],'siteOpens':site.get('orderOpens',''),'siteCloses':site.get('orderCloses',''),'timezone':site.get('timezone','America/New_York')}).replace('<','\\u003c')
    scripts=f'<script id="cart-data" type="application/json">{runtime}</script><script defer src="{e(base)}/assets/js/cart.js"></script>'
    home=home.replace('</head>',f'<link rel="stylesheet" href="{e(base)}/assets/css/storefront.css"><link rel="stylesheet" href="{e(base)}/assets/css/identity.css"><link rel="stylesheet" href="{e(base)}/assets/css/system.css"></head>')
    # Brand pattern: a decorative wallpaper band above the footer (never behind reading text).
    home=home.replace('<footer class="main-footer">','<div class="pattern-band" aria-hidden="true"></div><footer class="main-footer">',1)
    home=home.replace('</body>',scripts+'</body>')
    mobile_socials=''.join(f'<a class="mobile-social" href="{e(site[name])}" aria-label="Whisk on {name.title()}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">{SOCIAL_ICONS[name]}</svg></a>' for name in ('instagram','facebook') if site[name])
    if mobile_socials:
        home=home.replace('<button class="menu-toggle"','<div class="mobile-socials">'+mobile_socials+'</div><button class="menu-toggle"',1)
    home=home.replace('</div></nav></header>',f'<a class="cart-link" href="{e(base)}/cart/">Cart <span data-cart-count>0</span></a></div></nav></header>')
    if not site['demo'] and site['domain']:
        home=home.replace('<meta name="robots" content="noindex,nofollow">','')
        home=home.replace('</head>','<script type="application/ld+json">'+json.dumps({'@context':'https://schema.org','@type':'Bakery','name':site['name']}).replace('<','\\u003c')+'</script></head>')
    def page(title,body,route):
        html=re.sub(r'<main id="main">.*?</main>', '<main id="main" class="store-page">'+body+'</main>',home,flags=re.S)
        if route=='/contact/':
            html=html.replace('class="store-page"','class="store-page contact-page"')
        html=html.replace('<body>','<body class="storefront-inner">').replace('<title>Whisk — Baked by Cindy</title>',f'<title>{e(title)} | Whisk</title>')
        if site['domain']:
            html=html.replace('</head>',f'<link rel="canonical" href="{e(site["domain"].rstrip("/")+base+route)}"></head>')
        return html
    def paragraphs(text):
        bold=lambda t:re.sub(r'\*\*(.+?)\*\*',r'<strong>\1</strong>',t)
        return ''.join('<p>'+bold(e(part.strip())).replace('\n','<br>')+'</p>' for part in re.split(r'\n\s*\n',text) if part.strip())
    def photo(i):
        return render_photo(i,base)
    def card(i, collection="menu"):
        link=f'{base}/{collection}/{i["id"]}/'
        status='<span class="status-overlay" aria-hidden="true"><strong>Sold out</strong></span>' if i['soldOut'] else ''
        data_item=f' data-item="{e(i["id"])}"' if collection=='preorder' else ''
        return f'<article class="bake" data-category="{e(i["category"])}"{data_item}><a class="bake-photo" href="{e(link)}"{sq_label(i)} aria-label="{e(i["name"])}">{sq_live(i,"photo",photo(i))}{status}</a><div class="bake-copy"><h3><a href="{e(link)}">{sq_live(i,"name",e(i["name"].rstrip(".")))}</a></h3><p>{sq_live(i,"desc",e(i["description"]))}</p><span class="sample-price">{sq_live(i,"price","$"+format(i["price"],".2f"))}'+(' · Sold out' if i['soldOut'] else '')+'</span></div></article>'
    categories=sorted({i['category'] for i in data['menu'] + data.get('preorders', [])} | {'Pastries','Cookies','Cakes','Pies'})
    filters='<div class="menu-filter" hidden><label for="menu-category">Filter by</label><span class="filter-control"><select id="menu-category" aria-controls="menu-items"><option value="">All baked goods</option>'+''.join(f'<option value="{e(category)}">{e(category)}</option>' for category in categories)+'</select><span class="filter-arrow" aria-hidden="true">↓</span></span></div>'
    menu='<h1>'+e(words(site,'menuPageHeading'))+'</h1>'+filters+'<div class="bakes" id="menu-items">'+''.join(map(card,items))+'</div><p class="sr-only" id="menu-filter-status" role="status"></p>'
    if not items: menu+='<h2>A fresh menu is on its way.</h2>'
    if items and all(i['soldOut'] for i in items):menu+='<p>Everything on this menu is sold out.</p>'
    stand_note=f'<section class="store-note catalog-note"><p>These items are available at the stand. For advance orders, visit the <a href="{e(base)}/preorder/">pre-order menu →</a></p></section>'
    preorder_note=f'<section class="store-note catalog-note"><p>These items are available to pre-order. For what’s available at the stand, visit the <a href="{e(base)}/menu/">stand menu →</a></p></section>'
    menu=menu.replace('</h1>','</h1>'+stand_note,1)
    allergen_notice='<section class="menu-allergens" aria-labelledby="allergen-heading"><div class="allergen-copy"><h2 id="allergen-heading">Allergen notice</h2>'+paragraphs(site['allergens'])+'</div></section>'
    menu+=allergen_notice
    preorder_cards=''.join(card(i,'preorder') for i in preorders)
    preorder_preview=''.join(card(i,'preorder') for i in preorders[:4])+more_tile(preorders,base,'preorder')
    notice=paragraphs(site['cutoff'])  # Cindy's own "Pre-order notice" text from the editor
    preorder_intro='<p>'+e(words(site,'preorderIntro'))+'</p>'+notice
    preorder_empty='<p>Pre-orders are not open yet.</p>' if not preorders else ''
    launch_strip='<p class="launch-strip" data-launch-strip hidden></p>'
    preorder_section=f'<section class="recipe preorder-section" id="preorders" aria-labelledby="preorder-heading">{launch_strip}<div class="menu-heading-line"><h2 id="preorder-heading">{e(words(site,"preorderHeading"))}</h2><div class="menu-rule"><a class="menu-cta" href="{e(base)}/preorder/">View menu →</a></div></div>{preorder_intro}<div class="bakes homepage-menu-grid">{preorder_preview}</div>{preorder_empty}</section>'
    banner=site.get('bannerText','').strip()
    if site.get('showBanner') and banner:
        home=home.replace('<main id="main">','<main id="main"><section class="home-banner" aria-label="News from Whisk">'+paragraphs(banner)+'</section>',1)
    home=home.replace('<section class="find find-plain"',(preorder_section if site.get('showPreorderMenu',True) else '')+'<section class="find find-plain"',1)
    outputs={'preorder/index.html':page('Pre-order', launch_strip+'<h1>'+e(words(site,'preorderPageHeading'))+'</h1>'+preorder_intro+filters+'<div class="bakes" id="menu-items">'+preorder_cards+'</div>'+preorder_empty+'<p class="sr-only" id="menu-filter-status" role="status"></p>'+allergen_notice, '/preorder/'),'index.html':home,'menu/index.html':page('Menu',menu,'/menu/')}
    for route,title in [('about','About Cindy'),('find-us','Find Whisk'),('faq','Good to know'),('contact','Contact Cindy')]:
        body=re.search(r'<main[^>]*>(.*?)</main>',legacy[route+'/index.html'],re.S).group(1)
        if route=='about':
            caption=site.get('aboutCaption','').strip()
            body=f'<section class="about-layout"><figure class="about-figure"><a class="about-photo-zoom" href="{e(base+"/"+words(site,"aboutImage"))}" aria-label="Enlarge photo"><img src="{e(base+"/"+words(site,"aboutImage"))}" width="1800" height="1440" alt="{e(words(site,"aboutImageAlt"))}"></a>'+(f'<figcaption>{e(caption)}</figcaption>' if caption else '')+f'</figure><div class="story-copy"><h1>{e(site["aboutHeading"])}</h1>{paragraphs(site["aboutText"])}{paragraphs(site["aboutNote"])}<a href="{e(base)}/find-us/">Find the trailer →</a></div></section>'
            homepage_about=body.replace('<h1>','<h2 id="about-heading">',1).replace('</h1>','</h2>',1).replace('<img src=','<img loading="lazy" src=',1)
            lines=[r.strip() for r in site.get('quoteText','').strip().splitlines() if r.strip()]
            band=f'<section class="quote-band" aria-label="From Cindy"><div class="quote-band-copy"><p class="quote-lead">{e(lines[0])}</p>'+(f'<p class="quote-rest">{"<br>".join(e(r) for r in lines[1:])}</p>' if lines[1:] else '')+'</div></section>' if lines else ''
            home=home.replace('<section class="find find-plain"',f'<section id="about" class="store-page homepage-about" aria-labelledby="about-heading">{homepage_about}</section>{band}<section class="find find-plain"',1)
            outputs['index.html']=home
        if route=='find-us':
            visit=f'<aside class="paper-note"><h2>Before you stop by</h2><p><a href="{e(base)}/faq/">Frequently asked questions →</a></p><p><a href="{e(base)}/contact/">Contact Cindy →</a></p></aside>'
            stops=re.search(r'<section class="find-layout"><div>(.*?)</div><aside',body,re.S).group(1)
            stops=re.sub(r'<div class="social-links">.*?</div>','',stops,flags=re.S)
            body=re.sub(r'<aside class="paper-note">.*?</aside>','',body,flags=re.S)
            body=body.replace('<p class="small muted">Social links coming soon.</p>','')
            body=re.sub(r'<div class="social-links">.*?</div>','',body,flags=re.S)
            embeds=[]
            if site['instagram']:
                instagram=site['instagram'].rstrip('/')+'/'
                embeds.append(f'<section class="social-feed" aria-label="Instagram"><iframe src="{e(instagram+"embed/")}" title="Whisk Instagram profile and recent posts" loading="lazy" width="400" height="560" referrerpolicy="strict-origin-when-cross-origin"></iframe><a href="{e(instagram)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a></section>')
            if site['facebook']:
                facebook='https://www.facebook.com/plugins/page.php?'+urlencode({'href':site['facebook'],'tabs':'timeline','width':500,'height':560,'small_header':'true','adapt_container_width':'true','hide_cover':'false','show_facepile':'false'})
                embeds.append(f'<section class="social-feed" aria-label="Facebook"><iframe src="{e(facebook)}" title="Whisk Facebook timeline" loading="lazy" width="500" height="560" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture"></iframe><a href="{e(site["facebook"])}" target="_blank" rel="noopener noreferrer">Facebook ↗</a></section>')
            location_details=paragraphs(site['statusNote'])
            if site['hours'] and not site['hours'].startswith('Opening hours will be announced'):
                location_details+=paragraphs(site['hours'])
            address=site.get('pickupAddress','').strip()
            if address:
                maps='https://www.google.com/maps/search/?api=1&query='+quote(address)
                zone=ZoneInfo(site.get('timezone') or 'America/New_York')
                upcoming=sorted((p for p in site.get('pickupDates') or [] if p.get('pickupAt')),key=lambda p:p['pickupAt'])
                times=''.join(f'<li data-pickup-at="{e(p["pickupAt"])}"><span>{datetime.fromisoformat(p["pickupAt"].replace("Z","+00:00")).astimezone(zone).strftime("%a, %b %-d")}</span> {e(p["window"])}</li>' for p in upcoming if datetime.fromisoformat(p['pickupAt'].replace('Z','+00:00'))>datetime.now(timezone.utc))
                hours=f'<ul class="pickup-times" data-pickup-times>{times}</ul><p class="pickup-none"'+(' hidden' if times else '')+'>Pickup days and times are posted when pre-orders open.</p>'
                location_details+=f'<div class="pickup-address"><div class="pickup-where"><p class="mono">Pickup address</p><p class="address">{e(address)}</p><a href="{e(maps)}" target="_blank" rel="noopener noreferrer">Get directions ↗</a></div><div class="pickup-when"><p class="mono">Pickup hours</p>{hours}</div></div>'
            if site['serviceArea']:location_details+=paragraphs(site['serviceArea'])
            # Preserve editor-managed events, including dates, addresses and directions.
            if 'class="event"' in stops:location_details+='<div class="homepage-stops">'+stops+'</div>'
            find=f'<section id="find-whisk" class="find find-plain homepage-find" aria-labelledby="find-heading"><div class="homepage-find-copy"><p class="mono">{e(words(site,"findKicker"))}</p><h2 id="find-heading">{e(words(site,"findHeading"))}</h2>{location_details}{visit}</div><div class="homepage-feeds">'+''.join(embeds)+'</div></section>'
            home=re.sub(r'<section class="find find-plain".*?</section>',lambda match:find,home,count=1,flags=re.S)
            home=home.replace(f'href="{e(base)}/find-us/"',f'href="{e(base)}/#find-whisk"')
            outputs['index.html']=home
        if route not in ('about','find-us'):
            outputs[route+'/index.html']=page(title,body,'/'+route+'/')
    if 'class="quote-band"' in outputs['index.html']:
        outputs['index.html']=outputs['index.html'].replace('<div class="pattern-band" aria-hidden="true"></div>','',1)
    for i in items + preorders:
        is_preorder=i in preorders
        collection='preorder' if is_preorder else 'menu'
        disabled=' disabled' if i['soldOut'] else ''
        pickup_line=f'<p><strong>Pickup:</strong> {e(site.get("pickupAddress","").strip())}</p>' if site.get('pickupAddress','').strip() else ''
        controls=f'''<div class="buy-row"><label for="quantity">Quantity</label><input id="quantity" type="number" min="1" max="20" value="1" step="1" inputmode="numeric"><button type="button" data-add-item="{e(i['id'])}"{disabled}>{'Sold out' if i['soldOut'] else 'Add to cart'}</button></div><p role="status" id="cart-message"></p><a href="{e(base)}/cart/">View cart →</a>''' if is_preorder else ('<p>Sold out</p>' if i['soldOut'] else '<p>Available at the stand.</p>')
        body=f'''<a href="{e(base)}/{collection}/">← Back to the menu</a><div class="item-detail"><div class="item-photo"{' data-item="'+e(i['id'])+'"' if is_preorder else ''}>{sq_live(i,'photo-detail',render_photo(i,base,detail=True))}{'<span class="status-overlay" aria-hidden="true"><strong>Sold out</strong></span>' if i['soldOut'] else ''}</div><section><p class="mono">{e(i['category'])}</p><h1>{sq_live(i,'name',e(i['name'].rstrip('.')))}</h1><p>{sq_live(i,'desc',e(i['description']))}</p><p class="item-price">{sq_live(i,'price','$'+format(i['price'],'.2f'))}</p>{controls}<details class="ingredients"><summary>Ingredients &amp; allergens</summary><p>{e(i['allergens'] or site['allergens'])}</p></details><p>{e(i['notes'])}</p><p>{e(i['storage'])}</p></section></div>'''
        outputs[f'{collection}/{i["id"]}/index.html']=page(i['name'],body,f'/{collection}/{i["id"]}/')
    outputs['cart/index.html']=page('Your cart',f'''<p class="mono">A little something for later</p><h1>Your cart.</h1><div id="cart-items"></div><p id="cart-total"></p><p role="status" id="cart-message"></p><div class="store-note"><h2>Pickup &amp; payment</h2>{notice}<p>Payment is completed securely on Square.</p><p id="checkout-status" role="status">Checkout is not open yet.</p><form id="square-checkout" hidden><label>Pickup date<select name="pickup" required></select></label><p class="pickup-where" id="pickup-where" hidden></p><label>Your name<input name="name" autocomplete="name" maxlength="100" required></label><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Phone<input name="phone" type="tel" autocomplete="tel" required></label><label class="notes-field">Special instructions (optional)<textarea name="notes" maxlength="400" rows="3"></textarea></label><button type="submit" disabled>Checkout</button></form></div><a href="{e(base)}/preorder/">Continue browsing →</a><noscript>Enable JavaScript to use your cart.</noscript>''','/cart/')
    if site.get('privacyText','').strip():
        effective=f'<p class="mono privacy-date">Effective Date: {e(site.get("privacyDate","").strip())}</p>' if site.get('privacyDate','').strip() else ''
        outputs['privacy/index.html']=page(words(site,'privacyHeading'),'<h1>'+e(words(site,'privacyHeading'))+'</h1>'+effective+'<div class="privacy-copy">'+policy(site['privacyText'])+'</div>','/privacy/')
    outputs['order/index.html']=page('Order',f'<h1>Pre-order from Whisk.</h1>{notice}'+('' if site['orderingEnabled'] and not site['demo'] else '<p>Ordering is not open yet.</p>')+f'<a href="{e(base)}/preorder/">Browse pre-orders →</a><a href="{e(base)}/cart/">View your cart →</a>','/order/')
    # Not-found page in the current design (the server also reuses it for "unavailable" item and menu pages).
    missing=page('Page not found',f'<p class="mono">404</p><h1>Page not found.</h1><p>The page may have moved, or the link may be incorrect.</p><div class="page-actions"><a href="{e(base)}/">Back to Whisk →</a><a href="{e(base)}/menu/">See the menu →</a><a href="{e(base)}/contact/">Contact Cindy →</a></div>','/404.html')
    missing=re.sub(r'<link rel="canonical"[^>]*>','',missing).replace('<meta name="robots" content="noindex,nofollow">','')
    outputs['404.html']=missing.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>',1)
    # Disabled menus retain editor data, but never publish their selection or item details.
    for collection, flag, label in [('menu','showStandMenu','Stand menu'),('preorder','showPreorderMenu','Pre-order menu')]:
        if site.get(flag,True): continue
        unavailable=page(label+' unavailable',f'<p class="mono">Unavailable</p><h1>This menu is currently unavailable.</h1><p>Please check back later, or contact Cindy with any questions.</p><div class="page-actions"><a href="{e(base)}/contact/">Contact Cindy →</a><a href="{e(base)}/#find-whisk">Find Whisk →</a></div>',f'/{collection}/')
        for path in list(outputs):
            if path.startswith(collection+'/') or (collection=='preorder' and path in ('cart/index.html','order/index.html')):
                outputs[path]=unavailable
        for path in outputs:
            outputs[path]=re.sub(r'<a\b[^>]*href="'+re.escape(base+'/'+collection)+r'/[^"#]*"[^>]*>.*?</a>', '', outputs[path], flags=re.S)
            if collection=='preorder':
                outputs[path]=re.sub(r'<a\b[^>]*href="'+re.escape(base)+r'/cart/"[^>]*>.*?</a>', '', outputs[path], flags=re.S)
    # Consistent action treatment for text links; leave product cards and navigation alone.
    def action_link(match):
        attrs, label = match.groups()
        if not any(arrow in label for arrow in ('→', '↗', '←')):
            return match.group(0)
        back = label.startswith('←')  # "Back" links point back, not out
        label = label.replace('← ', '').replace('←', '').replace('→', '↗')
        if '↗' not in label: label += ' ↗'
        if 'class="' in attrs:
            attrs = attrs.replace('class="', 'class="action-link ', 1)
        else:
            attrs += ' class="action-link"'
        label = label.replace('↗', '').strip().lower()
        if back:
            return '<a' + attrs.replace('class="action-link', 'class="action-link action-back', 1) + '><span class="action-arrow" aria-hidden="true">' + BACK + '</span><span class="action-label">' + label + '</span></a>'
        return '<a' + attrs + '><span class="action-label">' + label + '</span><span class="action-arrow" aria-hidden="true">' + OUT + '</span></a>'
    for path in outputs:
        outputs[path] = re.sub(r'<a(\s[^>]*?)>([^<]+)</a>', action_link, outputs[path])
        for name in ('instagram','facebook'):
            outputs[path] = outputs[path].replace('<span class="action-label">'+name+'</span>', '<span class="social-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">'+SOCIAL_ICONS[name]+'</svg></span><span class="action-label">'+name+'</span>')
        outputs[path] = outputs[path].replace('Explore the menu <span>↗</span>', '<span class="action-label">explore the menu</span><span class="action-arrow" aria-hidden="true">' + OUT + '</span>')
    def tie(html):
        parts=re.split(r'(<script\b.*?</script>|<style\b.*?</style>|<textarea\b.*?</textarea>|<[^>]*>)',html,flags=re.S)
        return ''.join(part if part.startswith('<') else re.sub(r'(?<![\w’\'.&;-])([aAI]) +(?=[\w“"‘\'(])',r'\1&nbsp;',part) for part in parts)
    for path in outputs:
        outputs[path]=tie(outputs[path]).replace('</nav></footer>','</nav><p class="footer-legal">Chelmsford, MA · © 2026 Whisk Baked by Cindy. All rights reserved.</p></footer>',1)
    for snapshot in (ROOT/'snapshots').glob('*-concept.html'):
        content=snapshot.read_text()
        if base:content=content.replace('href="/','href="'+e(base)+'/').replace('src="/','src="'+e(base)+'/')
        outputs[snapshot.stem+'/index.html']=content
    outputs['concept/index.html']=outputs['index.html'].replace('</head>','<meta name="robots" content="noindex,nofollow"></head>')
    return outputs
