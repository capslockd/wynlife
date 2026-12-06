/* newsletter-templates.js — WynLife Church Management App
   ---------------------------------------------------------------------------
   Turns one "content" object into ready-to-send email HTML, in five designs:

     classic    light page, navy masthead, full-bleed image cards
     dark       navy page, big display headings, quiet rules
     editorial  warm paper stock, ruled sections
     christmas  evergreen, cranberry and gold on cream, star dividers
     easter     dawn colours over warm white, cross dividers

   The browser renders the email (here) and hands the finished HTML to the
   Apps Script backend, which posts it to Brevo. That keeps one copy of each
   design instead of one in JavaScript and another in Apps Script.

   Everything is table-based, inline-styled and Outlook-safe: 600px wide on
   a desktop, the full width of the screen on a phone. All five keep to one
   set of type rules, set out under "Type" below.
   --------------------------------------------------------------------------- */

window.WynNewsletter = (function () {

  /* Replaced per recipient by the backend just before sending. */
  var UNSUB = '{{UNSUB_URL}}';

  var SITE = 'https://www.wynlife.com.au';

  /* `column` is how wide the design draws its pictures, in px: uploads are
     sized against it. The inset designs leave a margin either side.
     `greeting` marks a seasonal design: it shows a greeting under the
     masthead, and these are the words it starts with. */
  var DESIGNS = [
    { id: 'classic',   label: 'Classic',   column: 600,
      note: 'Light page, navy masthead, full-bleed image cards.' },
    { id: 'dark',      label: 'Dark',      column: 600,
      note: 'Navy page, large display headings, quiet rules.' },
    { id: 'editorial', label: 'Editorial', column: 532,
      note: 'Warm paper stock, ruled sections.' },
    { id: 'christmas', label: 'Christmas', column: 532,
      note: 'Evergreen and cranberry on cream, a greeting and star dividers.',
      greeting: { greeting: 'Merry Christmas',
                  greetingVerse: 'For unto us a child is born, unto us a son is given.',
                  greetingRef: 'Isaiah 9:6' } },
    { id: 'easter',    label: 'Easter',    column: 600,
      note: 'Dawn colours over warm white, a greeting and cross dividers.',
      greeting: { greeting: 'He is risen!',
                  greetingVerse: 'I am the resurrection and the life.',
                  greetingRef: 'John 11:25' } }
  ];

  var GREETING_KEYS = ['greeting', 'greetingVerse', 'greetingRef'];

  function designById(id) {
    return DESIGNS.filter(function (d) { return d.id === id; })[0] || null;
  }

  /* ── Small helpers ───────────────────────────────────────────────────── */

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Escapes text but keeps the line breaks the writer typed. */
  function escBr(value) {
    return esc(value).replace(/\r?\n/g, '<br>');
  }

  function has(value) {
    return !!(value && String(value).trim());
  }

  /** Splits a textarea into paragraphs on blank lines. */
  function paragraphs(text) {
    return String(text || '').split(/\r?\n\s*\r?\n/)
      .map(function (part) { return part.trim(); })
      .filter(function (part) { return part.length > 0; });
  }

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];

  /** The issue date as people say it — "7 December 2026" — or '' if unset. */
  function longDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    var month = m && MONTHS[Number(m[2]) - 1];
    return month ? Number(m[3]) + ' ' + month + ' ' + m[1] : '';
  }

  /* ── Type ────────────────────────────────────────────────────────────── */

  /*
   * The rules every design keeps to. They are what keep a newsletter easy to
   * read rather than busy, so a new design should keep to them too:
   *
   *  - Running text is 16px, and the sermon 18px in serif. Only the small
   *    print goes below 14px, and nothing below 12px.
   *  - Capitals are for one thing, a section's label. References, links,
   *    table headings, buttons and footer links are set as they are typed:
   *    a page of tiny spaced-out capitals is what made it look cluttered.
   *  - Four text colours a design: ink, headings, one accent for labels and
   *    links, and a muted tone for references and small print.
   *  - An announcement keeps its words together, always in the same order:
   *    label, title, picture, then text, details, quotation and link.
   *  - Space between blocks comes from gap(), a line of exact height, which
   *    Outlook on Windows keeps; padding on a <div> it does not reliably.
   */

  var SANS = 'font-family:Arial,Helvetica,sans-serif;';
  var SERIF = 'font-family:Georgia,\'Times New Roman\',serif;';

  /** One inline text style. */
  function css(font, size, lineHeight, color, more) {
    return font + ' font-size:' + size + 'px; line-height:' + lineHeight + 'px; ' +
      'mso-line-height-rule:exactly; color:' + color + ';' + (more ? ' ' + more : '');
  }

  /** The label: the only text in capitals. */
  function labelCss(color) {
    return css(SANS, 12, 16, color, 'font-weight:bold; letter-spacing:1.5px; text-transform:uppercase;');
  }

  function bodyCss(color) {
    return css(SANS, 16, 26, color);
  }

  /** The sermon summary: larger, and in serif, because it is read through. */
  function leadCss(color) {
    return css(SERIF, 18, 30, color);
  }

  function smallCss(color) {
    return css(SANS, 13, 20, color);
  }

  /** Vertical space: a line of exactly `px`. */
  function gap(px) {
    return '<div style="height:' + px + 'px; line-height:' + px + 'px; font-size:1px; ' +
      'mso-line-height-rule:exactly;">&nbsp;</div>';
  }

  /** The blocks that have something in them, `space` px apart. */
  function stack(blocks, space) {
    return blocks.filter(Boolean).join(gap(space));
  }

  /** Prose as one <div> per paragraph, `space` px apart. */
  function prose(text, style, space) {
    return paragraphs(text).map(function (para) {
      return '<div style="' + style + '">' + escBr(para) + '</div>';
    }).join(gap(space || 14));
  }

  /** Some text in a style, or nothing if there is no text. */
  function line(text, style, cls) {
    if (!has(text)) return '';
    return '<div' + (cls ? ' class="' + cls + '"' : '') + ' style="' + style + '">' +
      escBr(text) + '</div>';
  }

  function label(text, color) {
    return line(text, labelCss(color));
  }

  /** A reference or date line: muted, and never in capitals. */
  function meta(text, color) {
    return line(text, css(SANS, 14, 20, color));
  }

  /** The sermon's passage, under its title: the one reference given weight. */
  function passage(text, color) {
    return line(text, css(SANS, 15, 22, color, 'font-weight:bold;'));
  }

  /** A label, a title and a line under it, kept close together. */
  function headGroup(top, title, under) {
    var out = top || '';
    if (title) out += (out ? gap(10) : '') + title;
    if (under) out += (out ? gap(8) : '') + under;
    return out;
  }

  /* ── Building blocks ─────────────────────────────────────────────────── */

  /**
   * A full-width image. The height is deliberately left to the client: the
   * pictures are uploaded week by week and their proportions vary, so a
   * fixed height would squash them. On a phone it fills its cell, unless
   * `fixed` — a small logo beside text. That one keeps its size: a picture
   * allowed to shrink to its cell gives the cell no width of its own, and
   * the text beside it squeezes it to nothing.
   */
  function image(url, alt, width, fixed) {
    if (!has(url)) return '';
    var w = width || 600;
    return '<img' + (fixed ? '' : ' class="fluid"') + ' src="' + esc(url) + '" width="' + w +
      '" alt="' + esc(alt || '') + '" style="display:block; width:' + w + 'px;' +
      (fixed ? '' : ' max-width:100%;') + ' height:auto; border:0; outline:none;">';
  }

  /**
   * The opening tag of a nested, full-width layout table. The width goes in
   * the inline style as well as the attribute: some mobile clients (Gmail on
   * iOS among them) drop the attribute, and the table then shrinks to fit its
   * contents — which is what left the rules and the times block half-width.
   */
  function tbl(style, attrs) {
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"' +
      (attrs ? ' ' + attrs : '') + ' style="width:100%;' + (style ? ' ' + style : '') + '">';
  }

  /** A one-pixel rule the width of its cell. */
  function hairline(color) {
    return tbl() +
      '<tr><td height="1" bgcolor="' + color + '" style="height:1px; line-height:1px; font-size:0; ' +
      'mso-line-height-rule:exactly; background-color:' + color + ';">&nbsp;</td></tr></table>';
  }

  /** A full-width row of solid colour, edge to edge of the card. */
  function band(color, height) {
    return '  <tr>\n    <td height="' + height + '" bgcolor="' + color + '" style="height:' + height +
      'px; line-height:' + height + 'px; font-size:0; mso-line-height-rule:exactly; ' +
      'background-color:' + color + ';">&nbsp;</td>\n  </tr>';
  }

  /** A row of the card with side margins `pad`; nothing if it would be empty. */
  function row(pad, top, inner, bottom) {
    if (!inner) return '';
    return '  <tr>\n    <td class="pad" style="padding:' + top + ' ' + pad + ' ' + (bottom || '0') + ' ' +
      pad + ';">' + inner + '</td>\n  </tr>';
  }

  /** A row of solid colour holding content: a masthead, a card, a footer. */
  function panel(bg, padding, inner) {
    return '  <tr>\n    <td bgcolor="' + bg + '" class="pad" style="background-color:' + bg +
      '; padding:' + padding + ';">' + inner + '</td>\n  </tr>';
  }

  /** A picture the full width of the card. */
  function bleed(top, url, alt) {
    if (!has(url)) return '';
    return '  <tr>\n    <td style="padding:' + top + ' 0 0 0; line-height:0;">' + image(url, alt) +
      '</td>\n  </tr>';
  }

  /** A section's pictures that are actually there. */
  function pictures(list) {
    return (list || []).filter(function (img) { return img && has(img.url); });
  }

  /**
   * "Label / value" rows — Food Bank dates, giving accounts. Ruled between
   * rows, or `bare` when they sit in a tinted panel of their own.
   */
  function detailTable(items, t, bare) {
    var list = (items || []).filter(function (item) {
      return item && (has(item.k) || has(item.v));
    });
    if (!list.length) return '';
    var pad = bare ? '6px' : '11px';
    var rows = list.map(function (item, i) {
      var edge = bare ? '' : 'border-top:1px solid ' + t.rule + ';' +
        (i === list.length - 1 ? ' border-bottom:1px solid ' + t.rule + ';' : '');
      return '<tr>' +
        '<td width="34%" valign="top" style="width:34%; padding:' + pad + ' 16px ' + pad + ' 0; ' +
          edge + ' ' + css(SANS, 13, 21, t.muted, 'font-weight:bold;') + '">' + escBr(item.k) + '</td>' +
        '<td width="66%" valign="top" style="width:66%; padding:' + pad + ' 0; ' +
          edge + ' ' + css(SANS, 15, 21, t.ink) + '">' + escBr(item.v) + '</td>' +
      '</tr>';
    }).join('');
    return tbl() + rows + '</table>';
  }

  /** The details in a tinted panel, with a coloured edge along the top. */
  function tintedDetails(items, t, tint, edge) {
    var rows = detailTable(items, t, true);
    if (!rows) return '';
    return tbl('background-color:' + tint + ';' + (edge ? ' border-top:3px solid ' + edge + ';' : ''),
               'bgcolor="' + tint + '"') +
      '<tr><td style="padding:14px 20px;">' + rows + '</td></tr></table>';
  }

  /** A verse or quotation, set off by a rule down its left side. */
  function pullQuote(quote, ref, t) {
    if (!has(quote)) return '';
    return tbl() + '<tr><td style="border-left:3px solid ' + t.quoteRule + '; padding:2px 0 2px 18px;">' +
      '<div style="' + css(SERIF, 17, 27, t.quote || t.heading, 'font-style:italic;') + '">&ldquo;' +
      escBr(quote) + '&rdquo;</div>' +
      (has(ref) ? gap(6) + meta(ref, t.muted) : '') +
      '</td></tr></table>';
  }

  /** "Learn more →": a plain link at reading size, easy to tap. */
  function moreLink(url, text, color) {
    if (!has(url)) return '';
    return '<div style="' + css(SANS, 15, 22, color, 'font-weight:bold;') + '">' +
      '<a href="' + esc(url) + '" style="color:' + color + '; text-decoration:underline;">' +
      esc(has(text) ? text : 'Learn more') + '</a>&nbsp;&rarr;</div>';
  }

  /** An announcement's words, in order: text, details, quotation, link. */
  function itemText(item, t) {
    return stack([
      prose(item.body, bodyCss(t.ink), 14),
      detailTable(item.details, t),
      pullQuote(item.quote, item.quoteRef, t),
      moreLink(item.linkUrl, item.linkLabel, t.link)
    ], 22);
  }

  function button(url, text, bg, color) {
    if (!has(url) || !has(text)) return '';
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0">' +
      '<tr><td bgcolor="' + bg + '" style="background-color:' + bg + '; padding:14px 26px;">' +
      '<a href="' + esc(url) + '" style="display:block; ' +
      css(SANS, 15, 20, color, 'font-weight:bold; text-decoration:none;') + '">' + esc(text) + '</a>' +
      '</td></tr></table>';
  }

  /** The closing call to action: a heading, a line, and a button. */
  function closing(c, titleStyle, textColor, buttonBg, buttonColor) {
    return stack([
      headGroup(line(c.footer.closingTitle, titleStyle, 'poster'),
                line(c.footer.closingText, css(SANS, 16, 24, textColor))),
      button(c.footer.ctaUrl, c.footer.ctaLabel, buttonBg, buttonColor)
    ], 22);
  }

  /** The announcement slots that are switched on and actually have content. */
  function liveSections(content) {
    return (content.announcements || []).filter(function (item) {
      return item && item.enabled !== false &&
        (has(item.title) || has(item.body) || has(item.imageUrl));
    });
  }

  function footerLinks(content, color) {
    return (content.footer.links || []).filter(function (l) {
      return l && has(l.url) && has(l.label);
    }).map(function (l, i) {
      /* The plain space after the dot lets a narrow screen wrap the list. */
      return (i ? '&nbsp;&nbsp;&middot;&nbsp; ' : '') +
        '<a href="' + esc(l.url) + '" style="color:' + color + '; text-decoration:none;">' +
        esc(l.label) + '</a>';
    }).join('');
  }

  /**
   * The sign-off: logo, name, address and links, then the small print.
   * `f` holds the colours, and the logo's width (0 for none). On a phone
   * the logo stacks above the words, which then have the full width.
   */
  function footerBlock(c, f) {
    var links = footerLinks(c, f.links);
    var logo = f.logo && has(c.footer.logoUrl);
    var name = line(c.footer.orgName, css(SANS, 15, 22, f.name, 'font-weight:bold;'));
    var address = line(c.footer.address, css(SANS, 14, 22, f.text));
    return tbl() + '<tr>' +
      (logo
        ? '<td class="stack footlogo" width="' + (f.logo + 24) + '" valign="top" style="width:' +
          (f.logo + 24) + 'px; padding-right:24px;">' +
          image(c.footer.logoUrl, 'WynLife Church', f.logo, true) + '</td>'
        : '') +
      '<td class="stack" valign="top">' +
      stack([
        name + (name && address ? gap(4) : '') + address,
        links ? '<div style="' + css(SANS, 14, 22, f.links, 'font-weight:bold;') + '">' + links + '</div>' : ''
      ], 14) +
      '</td></tr></table>' + gap(24) +
      '<div style="' + css(SANS, 12, 18, f.legal) + '">' + escBr(c.footer.legal) +
      ' &nbsp;<a href="' + UNSUB + '" style="color:' + f.legal + '; text-decoration:underline;">' +
      'Unsubscribe</a></div>';
  }

  /** The masthead's contents: the logo, and the corner text over the date. */
  function brandRow(c, logoUrl, kickerColor, dateColor) {
    var date = longDate(c.issueDate);
    return tbl() + '<tr>' +
      '<td class="logo" align="left" valign="middle" width="230" style="width:230px;">' +
      '<a href="' + esc(SITE) + '/" style="text-decoration:none;">' +
      image(logoUrl, 'WynLife Church', 210) + '</a></td>' +
      '<td align="right" valign="middle" style="padding-left:16px; text-align:right;">' +
      stack([label(c.header.kicker, kickerColor),
             date ? '<div style="' + css(SANS, 13, 18, dateColor) + '">' + esc(date) + '</div>' : ''], 4) +
      '</td></tr></table>';
  }

  /** The service times, one cell each, side by side (stacked on a phone). */
  function timesCells(content, opts) {
    var times = (content.header.times || []).filter(function (t) {
      return has(t.label) || has(t.value);
    });
    if (!times.length) return '';
    var width = Math.floor(100 / times.length);
    var last = times.length - 1;
    return times.map(function (t, i) {
      /* Outer edges sit flush; the gutter goes between the columns. */
      var pad = opts.padY + ' ' + (i === last ? opts.edge : opts.gap) +
                ' ' + opts.padY + ' ' + (i === 0 ? opts.edge : opts.gap);
      var cell = line(t.label, opts.labelStyle);
      if (has(t.value)) cell += (cell ? gap(6) : '') + line(t.value, opts.valueStyle);
      if (has(t.detail)) cell += (cell ? gap(2) : '') + line(t.detail, opts.detailStyle);
      return '<td class="stack' + (opts.cellClass ? ' ' + opts.cellClass : '') + '" ' +
        'width="' + width + '%" valign="top" ' +
        'style="width:' + width + '%; padding:' + pad + ';">' + cell + '</td>';
    }).join('');
  }

  /** The seasonal designs' greeting: an emblem, the words, and a verse. */
  function greetingBlock(c, emblem, greetColor, verseColor, refColor) {
    var h = c.header;
    if (!has(h.greeting) && !has(h.greetingVerse)) return '';
    return emblem + gap(14) + stack([
      line(h.greeting, css(SERIF, 46, 52, greetColor, 'font-style:italic;'), 'greet'),
      has(h.greetingVerse)
        ? '<div style="' + css(SERIF, 18, 28, verseColor, 'font-style:italic;') + '">&ldquo;' +
          escBr(h.greetingVerse) + '&rdquo;</div>' +
          (has(h.greetingRef) ? gap(6) + meta(h.greetingRef, refColor) : '')
        : ''
    ], 12);
  }

  function shell(content, bodyBg, cardBg, inner) {
    return '<!DOCTYPE html>\n' +
      '<html lang="en-AU">\n<head>\n' +
      '<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<meta name="color-scheme" content="light dark">\n' +
      '<meta name="supported-color-schemes" content="light dark">\n' +
      '<title>' + esc(content.subject || 'WynLife Church') + '</title>\n' +
      '<!--[if mso]>\n<xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch>' +
      '</o:OfficeDocumentSettings></xml>\n<![endif]-->\n' +
      '<style>\n' +
      '  @media only screen and (max-width: 620px) {\n' +
      /* On a phone the card fills the screen, instead of a 600px page being
         shrunk to fit it and every word with it. */
      '    .wrap { width: 100% !important; max-width: 100% !important; }\n' +
      '    .outer { padding: 0 !important; }\n' +
      '    .pad { padding-left: 20px !important; padding-right: 20px !important; }\n' +
      '    td.logo { width: 150px !important; }\n' +
      '    .stack { display: block !important; width: 100% !important; padding-right: 0 !important; padding-left: 0 !important; }\n' +
      /* td.<class> outranks .stack, so a tinted times panel keeps its inset;
         border-box keeps that inset inside the cell's 100% width. */
      '    td.glance { padding-left: 20px !important; padding-right: 20px !important; ' +
      'box-sizing: border-box !important; }\n' +
      '    .footlogo { padding-bottom: 20px !important; }\n' +
      '    .fluid { width: 100% !important; height: auto !important; }\n' +
      '    .h1 { font-size: 28px !important; line-height: 34px !important; }\n' +
      '    .h2 { font-size: 22px !important; line-height: 28px !important; }\n' +
      '    .poster { font-size: 24px !important; line-height: 30px !important; }\n' +
      '    .greet { font-size: 36px !important; line-height: 42px !important; }\n' +
      '  }\n' +
      '</style>\n</head>\n' +
      '<body style="margin:0; padding:0; background-color:' + bodyBg + '; ' +
      '-webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">\n' +
      '<span style="display:none; font-size:1px; color:' + bodyBg + '; line-height:1px; max-height:0; ' +
      'max-width:0; opacity:0; overflow:hidden;">' + esc(content.preheader || '') + '</span>\n\n' +
      tbl('background-color:' + bodyBg + ';') +
      '\n<tr>\n<td class="outer" align="center" style="padding:24px 12px;">\n\n' +
      '<table class="wrap" role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" ' +
      'style="width:600px; max-width:600px; background-color:' + cardBg + ';">\n' +
      inner +
      '\n</table>\n\n</td>\n</tr>\n</table>\n</body>\n</html>\n';
  }

  /* ── Design 1: Classic ───────────────────────────────────────────────── */

  /* White page, navy masthead; each announcement a full-width picture over
     a navy card. */
  function renderClassic(c) {
    var NAVY = '#1a2744';
    var CARD = '#ffffff';
    var PAD = '32px';
    var t = { ink: '#2b3242', heading: NAVY, accent: '#34508a', link: '#34508a',
              muted: '#5d6577', rule: '#d5d9e2', quoteRule: '#34508a' };
    /* The announcement cards are navy, so their words are reversed out. */
    var onNavy = { ink: '#e3e7f0', heading: '#ffffff', accent: '#aebbd8', link: '#ffffff',
                   muted: '#b9c3d9', rule: '#3a4766', quoteRule: '#6f84b8', quote: '#ffffff' };
    var out = [];

    /* Masthead */
    out.push(panel(NAVY, '24px ' + PAD + ' 22px ' + PAD,
      brandRow(c, c.header.bannerUrl, '#f4f5f8', '#aab3c5')));
    out.push(band('#5c6f9e', 3));

    /* Section 1 — sermon: the picture, then the headline and summary */
    out.push(bleed('0', c.sermon.imageUrl, c.sermon.imageAlt || c.sermon.title));
    out.push(row(PAD, '32px', headGroup(
      label(c.sermon.kicker, t.accent),
      line(c.sermon.title, css(SANS, 30, 36, NAVY, 'font-weight:bold; letter-spacing:-0.5px;'), 'h1'),
      passage(c.sermon.reference, t.accent))));
    out.push(row(PAD, '20px', prose(c.sermon.body, leadCss(t.ink), 16)));

    /* At a glance */
    var glance = timesCells(c, {
      padY: '16px', gap: '16px', edge: '0',
      labelStyle: labelCss(t.muted),
      valueStyle: css(SANS, 22, 28, NAVY, 'font-weight:bold;'),
      detailStyle: css(SANS, 14, 20, t.muted)
    });
    if (glance) {
      out.push(row(PAD, '32px', tbl('border-top:1px solid ' + t.rule + '; border-bottom:1px solid ' +
        t.rule + ';') + '<tr>' + glance + '</tr></table>'));
    }

    /* Sections 2–6 — a picture over a navy card, with white between cards */
    var live = liveSections(c);
    if (live.length) out.push(row(PAD, '40px', label(c.announcementsLabel, t.accent), '16px'));
    live.forEach(function (item, i) {
      if (i) out.push(band(CARD, 20));
      out.push(bleed('0', item.imageUrl, item.imageAlt || item.title));
      var words = stack([
        headGroup(label(item.label, onNavy.accent),
                  line(item.title, css(SANS, 22, 28, '#ffffff', 'font-weight:bold;'), 'h2')),
        itemText(item, onNavy)
      ], 14);
      if (words) out.push(panel(NAVY, '26px ' + PAD + ' 30px ' + PAD, words));
    });

    /* Section 7 — giving */
    if (c.giving.enabled !== false) {
      out.push(bleed('40px', c.giving.imageUrl, c.giving.imageAlt || 'Giving'));
      out.push(row(PAD, '28px', stack([
        headGroup(label(c.giving.label, t.accent), prose(c.giving.intro, bodyCss(t.ink), 14)),
        detailTable(c.giving.rows, t),
        prose(c.giving.note, smallCss(t.muted), 8)
      ], 18)));
    }

    /* Section 8 — child safety */
    if (c.childSafe.enabled !== false) {
      out.push(row(PAD, '40px', headGroup(label(c.childSafe.label, t.accent),
        prose(c.childSafe.body, bodyCss(t.ink), 14))));
      pictures(c.childSafe.images).forEach(function (img, i) {
        out.push(bleed(i ? '0' : '24px', img.url, img.alt));
      });
    }

    /* Closing and footer */
    out.push(band(CARD, 40));
    out.push(bleed('0', c.footer.closingImageUrl, c.footer.closingImageAlt));
    if (has(c.footer.closingTitle) || has(c.footer.ctaUrl)) {
      out.push(panel(NAVY, '32px ' + PAD, closing(c,
        css(SANS, 28, 34, '#ffffff', 'font-weight:bold; letter-spacing:-0.4px;'),
        '#dfe3ec', '#ffffff', NAVY)));
      out.push(band('#2c3a5c', 1));
    }
    out.push(panel(NAVY, '30px ' + PAD + ' 28px ' + PAD, footerBlock(c, {
      logo: 80, name: '#ffffff', text: '#c3cce0', links: '#ffffff', legal: '#aab3c5'
    })));

    return shell(c, '#e4e7ee', CARD, out.filter(Boolean).join('\n'));
  }

  /* ── Design 2: Dark ──────────────────────────────────────────────────── */

  /* Navy throughout, large display headings, sections divided by quiet
     rules; the closing card flips to white. */
  function renderDark(c) {
    var NAVY = '#1a2744';
    var PAD = '32px';
    var t = { ink: '#dde3f0', heading: '#ffffff', accent: '#a9b9de', link: '#ffffff',
              muted: '#aab5cc', rule: '#33426a', quoteRule: '#6f84b8', quote: '#ffffff' };
    var H2 = css(SANS, 26, 32, '#ffffff', 'font-weight:bold; letter-spacing:-0.5px;');
    var out = [];

    function section(top, head) {
      return row(PAD, top, hairline(t.rule) + gap(32) + head);
    }

    /* Masthead */
    out.push(row(PAD, '26px', brandRow(c, c.header.bannerUrl, t.accent, t.muted), '22px'));

    /* Section 1 — sermon: the picture, then a large display headline */
    out.push(bleed('0', c.sermon.imageUrl, c.sermon.imageAlt || c.sermon.title));
    out.push(row(PAD, '32px', headGroup(
      label(c.sermon.kicker, t.accent),
      line(c.sermon.title, css(SANS, 40, 44, '#ffffff', 'font-weight:bold; letter-spacing:-1.2px;'), 'h1'),
      passage(c.sermon.reference, t.accent))));
    out.push(row(PAD, '22px', prose(c.sermon.body, leadCss(t.ink), 16)));

    /* Times */
    var glance = timesCells(c, {
      padY: '18px', gap: '14px', edge: '0',
      labelStyle: labelCss(t.accent),
      valueStyle: css(SANS, 24, 30, '#ffffff', 'font-weight:bold;'),
      detailStyle: css(SANS, 14, 20, t.muted)
    });
    if (glance) {
      out.push(row(PAD, '32px', tbl('border-top:1px solid ' + t.rule + '; border-bottom:1px solid ' +
        t.rule + ';') + '<tr>' + glance + '</tr></table>'));
    }

    /* Sections 2–6 — the heading, the picture, then the words */
    liveSections(c).forEach(function (item) {
      out.push(section('40px', headGroup(label(item.label, t.accent), line(item.title, H2, 'h2'))));
      out.push(bleed('20px', item.imageUrl, item.imageAlt || item.title));
      out.push(row(PAD, '20px', itemText(item, t)));
    });

    /* Section 7 — giving */
    if (c.giving.enabled !== false) {
      out.push(section('40px', label(c.giving.label, t.accent)));
      out.push(bleed('20px', c.giving.imageUrl, c.giving.imageAlt || 'Giving'));
      out.push(row(PAD, '20px', stack([
        prose(c.giving.intro, bodyCss(t.ink), 14),
        detailTable(c.giving.rows, t),
        prose(c.giving.note, smallCss(t.muted), 8)
      ], 18)));
    }

    /* Section 8 — child safety */
    if (c.childSafe.enabled !== false) {
      out.push(section('40px', headGroup(label(c.childSafe.label, t.accent),
        prose(c.childSafe.body, bodyCss(t.ink), 14))));
      pictures(c.childSafe.images).forEach(function (img, i) {
        out.push(bleed(i ? '0' : '24px', img.url, img.alt));
      });
    }

    /* Closing — the card flips to white for contrast — and footer */
    out.push(band(NAVY, 40));
    out.push(bleed('0', c.footer.closingImageUrl, c.footer.closingImageAlt));
    if (has(c.footer.closingTitle) || has(c.footer.ctaUrl)) {
      out.push(panel('#ffffff', '34px ' + PAD, closing(c,
        css(SANS, 30, 36, NAVY, 'font-weight:bold; letter-spacing:-0.6px;'),
        '#4d5567', NAVY, '#ffffff')));
    }
    out.push(row(PAD, '32px', footerBlock(c, {
      logo: 80, name: '#ffffff', text: '#c3cce0', links: '#ffffff', legal: '#9aa8c8'
    }), '32px'));

    return shell(c, '#0e1526', NAVY, out.filter(Boolean).join('\n'));
  }

  /* ── Design 3: Editorial ─────────────────────────────────────────────── */

  /* Warm paper, serif headings, pictures inset, sections ruled off. */
  function renderEditorial(c) {
    var PAD = '34px';
    var IMG_W = 532;
    var NAVY = '#1a2744';
    var TINT = '#eeebe4';
    var t = { ink: '#333a4a', heading: NAVY, accent: '#2c3d63', link: '#2c3d63',
              muted: '#5f6779', rule: '#c9ccd4', quoteRule: '#2c3d63' };
    var H2 = css(SERIF, 26, 32, NAVY, 'font-weight:bold;');
    var out = [];

    function inset(top, url, alt) {
      return has(url) ? row(PAD, top, image(url, alt, IMG_W)) : '';
    }
    function section(top, head) {
      return row(PAD, top, hairline(t.rule) + gap(28) + head);
    }

    /* Masthead, ruled off */
    out.push(row(PAD, '30px',
      brandRow(c, c.header.logoDarkUrl || c.header.bannerUrl, t.muted, t.muted) +
      gap(22) + hairline(NAVY)));

    /* Section 1 — sermon: headline, picture, then serif copy */
    out.push(row(PAD, '32px', headGroup(
      label(c.sermon.kicker, t.accent),
      line(c.sermon.title, css(SERIF, 36, 42, NAVY, 'font-weight:bold;'), 'h1'),
      passage(c.sermon.reference, t.accent))));
    out.push(inset('24px', c.sermon.imageUrl, c.sermon.imageAlt || c.sermon.title));
    out.push(row(PAD, '24px', prose(c.sermon.body, leadCss(t.ink), 16)));

    /* Times — a tinted panel */
    var glance = timesCells(c, {
      padY: '18px', gap: '14px', edge: '20px', cellClass: 'glance',
      labelStyle: labelCss(t.muted),
      valueStyle: css(SERIF, 22, 28, NAVY, 'font-weight:bold;'),
      detailStyle: css(SANS, 14, 20, t.muted)
    });
    if (glance) {
      out.push(row(PAD, '32px', tbl('background-color:' + TINT + ';', 'bgcolor="' + TINT + '"') +
        '<tr>' + glance + '</tr></table>'));
    }

    /* Sections 2–6 */
    liveSections(c).forEach(function (item) {
      out.push(section('40px', headGroup(label(item.label, t.accent), line(item.title, H2, 'h2'))));
      out.push(inset('20px', item.imageUrl, item.imageAlt || item.title));
      out.push(row(PAD, '20px', itemText(item, t)));
    });

    /* Section 7 — giving */
    if (c.giving.enabled !== false) {
      out.push(section('40px', stack([
        headGroup(label(c.giving.label, t.accent), line(c.giving.title, H2, 'h2')),
        prose(c.giving.intro, bodyCss(t.ink), 14)
      ], 14)));
      out.push(row(PAD, '20px', stack([
        tintedDetails(c.giving.rows, t, TINT, ''),
        prose(c.giving.note, smallCss(t.muted), 8)
      ], 14)));
      out.push(inset('24px', c.giving.imageUrl, c.giving.imageAlt || 'Giving'));
    }

    /* Section 8 — child safety */
    if (c.childSafe.enabled !== false) {
      out.push(section('40px', headGroup(label(c.childSafe.label, t.accent),
        prose(c.childSafe.body, bodyCss(t.ink), 14))));
      pictures(c.childSafe.images).forEach(function (img, i) {
        out.push(inset(i ? '12px' : '20px', img.url, img.alt));
      });
    }

    /* Closing and footer */
    out.push(inset('40px', c.footer.closingImageUrl, c.footer.closingImageAlt));
    if (has(c.footer.closingTitle) || has(c.footer.ctaUrl)) {
      out.push(row(PAD, '28px', closing(c, css(SERIF, 28, 34, NAVY, 'font-weight:bold;'),
        t.muted, NAVY, '#f7f5f0')));
    }
    /* The paper footer has no logo: the only one there is is white. */
    out.push(row(PAD, '40px', hairline(NAVY) + gap(22) + footerBlock(c, {
      logo: 0, name: NAVY, text: t.muted, links: t.accent, legal: t.muted
    }), '32px'));

    return shell(c, '#e8e4dc', '#f7f5f0', out.filter(Boolean).join('\n'));
  }

  /* ── Design 4: Christmas ─────────────────────────────────────────────── */

  /*
   * Evergreen, cranberry and gold on cream, like a Christmas card. A
   * Melbourne Christmas is a summer one, so the motif is the star rather
   * than snow. Every ornament is a coloured cell or a text glyph — ✦ and ★,
   * neither of which iOS turns into an emoji — so the decoration survives
   * an inbox that blocks pictures. The star divider marks the two big breaks
   * only — after the greeting, and before the standing sections — so it
   * stays a flourish rather than a pattern.
   */
  function renderChristmas(c) {
    var PAD = '34px';
    var IMG_W = 532;
    var GREEN = '#123e2c';
    var BERRY = '#9e1b32';
    var GOLD = '#c39a45';            /* rules and ornaments only: too light for text */
    var GOLD_ON_GREEN = '#e2c47a';
    var CREAM = '#fbf6ec';
    var TINT = '#f3e9d2';
    var t = { ink: '#33403a', heading: GREEN, accent: BERRY, link: BERRY,
              muted: '#56635b', rule: '#dccb9f', quoteRule: BERRY, quote: GREEN };
    var H2 = css(SERIF, 26, 32, GREEN, 'font-weight:bold;');
    var out = [];

    /** A gold rule broken by a star. */
    function ornament() {
      return tbl() + '<tr>' +
        '<td width="50%" valign="middle" style="width:50%;">' + hairline(GOLD) + '</td>' +
        '<td align="center" valign="middle" style="padding:0 12px; white-space:nowrap; ' +
        css(SERIF, 14, 14, GOLD) + '">&#10022;</td>' +
        '<td width="50%" valign="middle" style="width:50%;">' + hairline(GOLD) + '</td>' +
        '</tr></table>';
    }
    function inset(top, url, alt) {
      return has(url) ? row(PAD, top, image(url, alt, IMG_W)) : '';
    }
    function section(top, head, divider) {
      return row(PAD, top, (divider || hairline(t.rule)) + gap(divider ? 32 : 28) + head);
    }

    /* Masthead — a cranberry ribbon over an evergreen band */
    out.push(band(BERRY, 6));
    out.push(panel(GREEN, '24px ' + PAD + ' 22px ' + PAD,
      brandRow(c, c.header.bannerUrl, GOLD_ON_GREEN, '#cddbd2')));
    out.push(band(GOLD, 2));

    /* The greeting — a star, the words, and a verse, centred like a card */
    var greeting = greetingBlock(c, '<div style="' + css(SERIF, 26, 26, GOLD) + '">&#9733;</div>',
                                 BERRY, GREEN, t.muted);
    if (greeting) {
      out.push('  <tr>\n    <td class="pad" align="center" style="padding:36px ' + PAD + ' 0 ' + PAD +
        '; text-align:center;">' + greeting + '</td>\n  </tr>');
    }

    /* Section 1 — sermon */
    out.push(row(PAD, greeting ? '32px' : '34px',
      (greeting ? ornament() + gap(32) : '') + headGroup(
        label(c.sermon.kicker, t.accent),
        line(c.sermon.title, css(SERIF, 34, 40, GREEN, 'font-weight:bold;'), 'h1'),
        passage(c.sermon.reference, t.accent))));
    out.push(inset('24px', c.sermon.imageUrl, c.sermon.imageAlt || c.sermon.title));
    out.push(row(PAD, '24px', prose(c.sermon.body, leadCss(t.ink), 16)));

    /* Times — an evergreen tag with a cranberry edge */
    var glance = timesCells(c, {
      padY: '18px', gap: '14px', edge: '20px', cellClass: 'glance',
      labelStyle: labelCss(GOLD_ON_GREEN),
      valueStyle: css(SERIF, 22, 28, CREAM, 'font-weight:bold;'),
      detailStyle: css(SANS, 14, 20, '#cddbd2')
    });
    if (glance) {
      out.push(row(PAD, '32px', tbl('background-color:' + GREEN + '; border-top:4px solid ' + BERRY + ';',
        'bgcolor="' + GREEN + '"') + '<tr>' + glance + '</tr></table>'));
    }

    /* Sections 2–6 */
    liveSections(c).forEach(function (item) {
      out.push(section('40px', headGroup(label(item.label, t.accent), line(item.title, H2, 'h2'))));
      out.push(inset('20px', item.imageUrl, item.imageAlt || item.title));
      out.push(row(PAD, '20px', itemText(item, t)));
    });

    /* Section 7 — giving, after the star: from here on it is the same each week */
    if (c.giving.enabled !== false) {
      out.push(section('44px', stack([
        headGroup(label(c.giving.label, t.accent), line(c.giving.title, H2, 'h2')),
        prose(c.giving.intro, bodyCss(t.ink), 14)
      ], 14), ornament()));
      out.push(row(PAD, '20px', stack([
        tintedDetails(c.giving.rows, t, TINT, GOLD),
        prose(c.giving.note, smallCss(t.muted), 8)
      ], 14)));
      out.push(inset('24px', c.giving.imageUrl, c.giving.imageAlt || 'Giving'));
    }

    /* Section 8 — child safety */
    if (c.childSafe.enabled !== false) {
      out.push(section('40px', headGroup(label(c.childSafe.label, t.accent),
        prose(c.childSafe.body, bodyCss(t.ink), 14))));
      pictures(c.childSafe.images).forEach(function (img, i) {
        out.push(inset(i ? '12px' : '20px', img.url, img.alt));
      });
    }

    /* Closing */
    out.push(inset('40px', c.footer.closingImageUrl, c.footer.closingImageAlt));
    if (has(c.footer.closingTitle) || has(c.footer.ctaUrl)) {
      out.push(row(PAD, '28px', closing(c, css(SERIF, 30, 36, GREEN, 'font-weight:bold;'),
        t.muted, BERRY, '#ffffff')));
    }

    /* Footer — back into the evergreen, tied off with the ribbon again */
    out.push(band(CREAM, 40));
    out.push(band(GOLD, 2));
    out.push(panel(GREEN, '30px ' + PAD + ' 28px ' + PAD, footerBlock(c, {
      logo: 80, name: CREAM, text: '#cddbd2', links: GOLD_ON_GREEN, legal: '#9fb6a8'
    })));
    out.push(band(BERRY, 6));

    return shell(c, '#0b2a1f', CREAM, out.filter(Boolean).join('\n'));
  }

  /* ── Design 5: Easter ────────────────────────────────────────────────── */

  /*
   * Dawn on the first day of the week: a plum sky over bands of rose,
   * apricot and gold, then the page in morning light. A Melbourne Easter is
   * an autumn one, so there are no spring flowers; the motif is the cross.
   * It is drawn from table cells rather than typed — the cross character is
   * one iOS shows as an emoji — so it is the same everywhere, Outlook
   * included, and still there when pictures are blocked. Pictures run full
   * bleed. As at Christmas, the cross divider marks only the two big breaks.
   */
  function renderEaster(c) {
    var PAD = '32px';
    var PLUM = '#3d2352';
    var ROSE = '#a3375a';
    var GOLD_ON_PLUM = '#f0cf7a';
    var CROSS = '#d9a838';           /* ornaments only: too light for text */
    var LILAC = '#f2eaf4';
    var APRICOT_TINT = '#fcefe3';
    var CARD = '#fffcf8';
    /* The sky at first light, from the top down: rose, apricot, gold. */
    var DAWN = [['#c76b86', 6], ['#eda166', 4], ['#e8c25e', 2]];
    var t = { ink: '#3b3442', heading: PLUM, accent: ROSE, link: ROSE,
              muted: '#5e5666', rule: '#d6c4dd', quoteRule: ROSE, quote: PLUM };
    var H2 = css(SERIF, 26, 32, PLUM, 'font-weight:bold;');
    var out = [];

    /**
     * A cross in solid cells: three columns (side, upright, side) by three
     * rows (head, crossbar, foot). `arm` is the thickness of both bars. The
     * table is given its width outright, or a narrow cell squeezes it; the
     * 1px type keeps the &nbsp; in each cell from widening the upright.
     */
    function cross(arm, side, head, foot) {
      var width = side * 2 + arm;
      function cell(w, h, on) {
        return '<td width="' + w + '" height="' + h + '"' + (on ? ' bgcolor="' + CROSS + '"' : '') +
          ' style="width:' + w + 'px; height:' + h + 'px; font-size:1px; line-height:1px; ' +
          'mso-line-height-rule:exactly;' + (on ? ' background-color:' + CROSS + ';' : '') +
          '">&nbsp;</td>';
      }
      return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" ' +
        'width="' + width + '" style="width:' + width + 'px; margin:0 auto;">' +
        '<tr>' + cell(side, head, false) + cell(arm, head, true) + cell(side, head, false) + '</tr>' +
        '<tr>' + cell(side, arm, true) + cell(arm, arm, true) + cell(side, arm, true) + '</tr>' +
        '<tr>' + cell(side, foot, false) + cell(arm, foot, true) + cell(side, foot, false) + '</tr>' +
        '</table>';
    }

    /** A rule broken by a small cross. */
    function divider() {
      return tbl() + '<tr>' +
        '<td width="50%" valign="middle" style="width:50%;">' + hairline(t.rule) + '</td>' +
        '<td valign="middle" style="padding:0 12px;">' + cross(3, 6, 5, 12) + '</td>' +
        '<td width="50%" valign="middle" style="width:50%;">' + hairline(t.rule) + '</td>' +
        '</tr></table>';
    }
    function section(top, head, mark) {
      return row(PAD, top, (mark || hairline(t.rule)) + gap(mark ? 32 : 28) + head);
    }

    /* Masthead — the plum sky, then the dawn coming up under it */
    out.push(panel(PLUM, '26px ' + PAD + ' 24px ' + PAD,
      brandRow(c, c.header.bannerUrl, GOLD_ON_PLUM, '#d9cce1')));
    DAWN.forEach(function (stripe) { out.push(band(stripe[0], stripe[1])); });

    /* The greeting — a cross, the words, and a verse, centred */
    var greeting = greetingBlock(c, cross(5, 11, 10, 28), PLUM, ROSE, t.muted);
    if (greeting) {
      out.push('  <tr>\n    <td class="pad" align="center" style="padding:36px ' + PAD + ' 0 ' + PAD +
        '; text-align:center;">' + greeting + '</td>\n  </tr>');
    }

    /* Section 1 — sermon */
    out.push(row(PAD, greeting ? '32px' : '34px',
      (greeting ? divider() + gap(32) : '') + headGroup(
        label(c.sermon.kicker, t.accent),
        line(c.sermon.title, css(SERIF, 34, 40, PLUM, 'font-weight:bold;'), 'h1'),
        passage(c.sermon.reference, t.accent))));
    out.push(bleed('24px', c.sermon.imageUrl, c.sermon.imageAlt || c.sermon.title));
    out.push(row(PAD, '24px', prose(c.sermon.body, leadCss(t.ink), 16)));

    /* Times — a lilac panel with an apricot edge */
    var glance = timesCells(c, {
      padY: '18px', gap: '14px', edge: '20px', cellClass: 'glance',
      labelStyle: labelCss(ROSE),
      valueStyle: css(SERIF, 22, 28, PLUM, 'font-weight:bold;'),
      detailStyle: css(SANS, 14, 20, t.muted)
    });
    if (glance) {
      out.push(row(PAD, '32px', tbl('background-color:' + LILAC + '; border-top:3px solid ' + DAWN[1][0] + ';',
        'bgcolor="' + LILAC + '"') + '<tr>' + glance + '</tr></table>'));
    }

    /* Sections 2–6 */
    liveSections(c).forEach(function (item) {
      out.push(section('40px', headGroup(label(item.label, t.accent), line(item.title, H2, 'h2'))));
      out.push(bleed('20px', item.imageUrl, item.imageAlt || item.title));
      out.push(row(PAD, '20px', itemText(item, t)));
    });

    /* Section 7 — giving, after the cross: from here on it is the same each week */
    if (c.giving.enabled !== false) {
      out.push(section('44px', stack([
        headGroup(label(c.giving.label, t.accent), line(c.giving.title, H2, 'h2')),
        prose(c.giving.intro, bodyCss(t.ink), 14)
      ], 14), divider()));
      out.push(row(PAD, '20px', stack([
        tintedDetails(c.giving.rows, t, APRICOT_TINT, DAWN[2][0]),
        prose(c.giving.note, smallCss(t.muted), 8)
      ], 14)));
      out.push(bleed('24px', c.giving.imageUrl, c.giving.imageAlt || 'Giving'));
    }

    /* Section 8 — child safety */
    if (c.childSafe.enabled !== false) {
      out.push(section('40px', headGroup(label(c.childSafe.label, t.accent),
        prose(c.childSafe.body, bodyCss(t.ink), 14))));
      pictures(c.childSafe.images).forEach(function (img, i) {
        out.push(bleed(i ? '12px' : '24px', img.url, img.alt));
      });
    }

    /* Closing */
    out.push(bleed('40px', c.footer.closingImageUrl, c.footer.closingImageAlt));
    if (has(c.footer.closingTitle) || has(c.footer.ctaUrl)) {
      out.push(row(PAD, '28px', closing(c, css(SERIF, 30, 36, PLUM, 'font-weight:bold;'),
        t.muted, PLUM, '#ffffff')));
    }

    /* Footer — the dawn again, in reverse, down into the plum */
    out.push(band(CARD, 40));
    DAWN.slice().reverse().forEach(function (stripe) { out.push(band(stripe[0], stripe[1])); });
    out.push(panel(PLUM, '30px ' + PAD, footerBlock(c, {
      logo: 80, name: '#f3ecf6', text: '#d9cce1', links: GOLD_ON_PLUM, legal: '#b9a8c4'
    })));

    return shell(c, '#ece5ee', CARD, out.filter(Boolean).join('\n'));
  }

  /* ── Public API ──────────────────────────────────────────────────────── */

  var RENDERERS = {
    classic:   renderClassic,
    dark:      renderDark,
    editorial: renderEditorial,
    christmas: renderChristmas,
    easter:    renderEaster
  };

  /**
   * A blank issue, with the standing sections (header, giving, child safety
   * and footer) already filled in — those say the same thing every week.
   */
  function blank() {
    return {
      design: 'classic',
      subject: '',
      preheader: '',
      issueDate: '',
      announcementsLabel: 'What’s On',
      header: {
        bannerUrl: SITE + '/assets/newsletter/wynlife-banner.png',
        logoDarkUrl: SITE + '/assets/newsletter/wynlife-logo-navy.png',
        kicker: 'Weekly\nNewsletter',
        /* Only the seasonal designs show the greeting. Choosing one fills
           in its words — see seasonalGreeting(). */
        greeting: '',
        greetingVerse: '',
        greetingRef: '',
        times: [
          { label: 'Sunday Service',   value: '10:00 AM', detail: '208 Ballan Rd, Wyndham Vale' },
          { label: 'Wednesday Prayer', value: '7:00 PM',  detail: 'WynLife Centre' }
        ]
      },
      sermon: {
        kicker: 'This Sunday · 10:00 AM',
        title: '',
        reference: '',
        imageUrl: '',
        imageAlt: '',
        body: ''
      },
      announcements: [1, 2, 3, 4, 5].map(function (i) {
        return {
          enabled: i <= 3,
          label: '',
          title: '',
          body: '',
          imageUrl: '',
          imageAlt: '',
          details: [],
          quote: '',
          quoteRef: '',
          linkLabel: '',
          linkUrl: ''
        };
      }),
      giving: {
        enabled: true,
        label: 'Giving',
        title: 'Generous Hearts',
        intro: 'We thank you for your kingdom partnership! Please note, we have a white box near ' +
               'the worship hall door. Our account details for electronic giving:',
        imageUrl: SITE + '/assets/newsletter/generous-hearts.jpg',
        imageAlt: 'Generous Hearts — 2 Corinthians 9:7',
        rows: [
          { k: 'Account name', v: 'Wyn Life Church' },
          { k: 'BSB',          v: '013 328' },
          { k: 'Account',      v: '4346 1594 2' },
          { k: 'Description',  v: 'Offerings - Tithes, Missions, Foodbank, etc.' }
        ],
        note: 'RJC Ministry Centre Inc | BSB: 062339 | A#10696497 is for Foodbank donations for tax. ' +
              'Please contact Pynqi for more details.'
      },
      childSafe: {
        enabled: true,
        label: 'Child Safety',
        body: 'WynLife Church values the safety of our children. Our staff and volunteers are checked ' +
              'and screened, and our policies and code of conduct are kept up to date and continuously ' +
              'reviewed. For more information, see ccyp.vic.gov.au.',
        images: [
          { url: SITE + '/assets/newsletter/childsafe-banner.jpg',
            alt: 'We take the safety of children seriously — childsafe.org.au' },
          { url: SITE + '/assets/newsletter/child-safe-standards.jpg',
            alt: 'Victoria’s Child Safe Standards — plain language summary' }
        ]
      },
      footer: {
        closingImageUrl: SITE + '/assets/newsletter/church-family.jpg',
        closingImageAlt: 'The WynLife Church family',
        closingTitle: 'New here?\nStart with a Sunday.',
        closingText: '10:00 AM · 208 Ballan Rd (next to KFC), Wyndham Vale VIC 3024',
        ctaLabel: 'I’m New Here',
        ctaUrl: SITE + '/next-steps/',
        logoUrl: SITE + '/assets/newsletter/wynlife-logo.png',
        orgName: 'WynLife Church',
        address: '208 Ballan Rd (next to KFC)\nWyndham Vale VIC 3024\n+61 457 697 354 · connect@wynlife.com.au',
        links: [
          { label: 'Website',   url: SITE + '/' },
          { label: 'Facebook',  url: 'https://www.facebook.com/wynlifechurch.au' },
          { label: 'Instagram', url: 'http://instagram.com/wynlifechurch' },
          { label: 'YouTube',   url: 'https://www.youtube.com/@wynlifechurch' }
        ],
        legal: 'You’re receiving this because you’re part of the WynLife family.'
      }
    };
  }

  /**
   * A worked example, built from the design mockup: a real sermon and the
   * four announcements that run most weeks, with their pictures already on
   * the church website. Opening it from the history gives a new issue to
   * edit down rather than a blank page to fill.
   */
  function sample() {
    var c = blank();
    var img = SITE + '/assets/newsletter/';

    c.subject = 'Be Strong and Courageous — this Sunday at WynLife';
    c.preheader = 'Joshua 1:1-9 this Sunday, plus Wednesday prayer, Life Groups, ' +
                  'Fellowship Lunch and Food Bank Term 4 dates.';

    c.sermon.kicker = 'This Sunday · 10:00 AM';
    c.sermon.title = 'BE STRONG AND COURAGEOUS';
    c.sermon.reference = 'Joshua 1:1-9';
    c.sermon.imageUrl = img + 'hero-be-strong.jpg';
    c.sermon.imageAlt = 'Be Strong and Courageous — Joshua 1:1-9';
    c.sermon.body =
      'In Joshua 1, God commanded Joshua to “be strong and courageous” as he ' +
      'prepared to lead Israel. His strength was not simply in Himself but in his ' +
      'faith, obedience, and dependence on God.\n\n' +
      'As fathers, we are also called to lead our families with strength and ' +
      'courage—not relying on our own abilities, but being strong in the Lord and ' +
      'in His Word. Let’s learn from Joshua what it means to father with God’s ' +
      'strength, courage, and faith.';

    c.announcements[0] = merge(c.announcements[0], {
      enabled: true,
      label: 'Gatherings',
      title: 'Wednesday Night Prayer',
      body: 'Corporate prayer and worship every Wednesday evening as a church family, ' +
            '7:00 PM at the WynLife Centre. For prayer requests, please reach out to ' +
            'Ps. Jimm or Andrew Jelbart.',
      imageUrl: img + 'prayer-wednesdays.jpg',
      imageAlt: 'Prayer — 7PM Wednesdays',
      quote: 'Rejoice always, pray without ceasing, in everything give thanks; for ' +
             'this is the will of God in Christ Jesus for you.',
      quoteRef: '1 Thess. 5:16',
      linkLabel: 'Let us pray for you',
      linkUrl: SITE + '/pray/'
    });

    c.announcements[1] = merge(c.announcements[1], {
      enabled: true,
      label: 'Life Groups',
      title: 'Wyndham Vale, Werribee, Tarneit & Hoppers Crossing',
      body: 'Groups meet through the week across Wyndham Vale, Werribee, Tarneit ' +
            '& Hoppers Crossing. To find out more about our life groups, please ' +
            'connect to Val and/or Ephraim.',
      imageUrl: img + 'life-groups.jpg',
      imageAlt: 'WynLife Life Groups',
      linkLabel: 'Find a group',
      linkUrl: SITE + '/gatherings/#life-groups'
    });

    c.announcements[2] = merge(c.announcements[2], {
      enabled: true,
      label: 'Fellowship Lunch',
      title: 'First Sunday of the month',
      body: 'First Sunday of the month, after the service. Invite a friend and bring ' +
            'a plate to share.',
      imageUrl: img + 'fellowship-lunch.jpg',
      imageAlt: 'Fellowship Lunch — invite a friend, bring a plate to share',
      linkLabel: 'Learn more',
      linkUrl: SITE + '/whats-on/#fellowship-lunch'
    });

    c.announcements[3] = merge(c.announcements[3], {
      enabled: true,
      label: 'Food Bank Manor Lakes',
      title: 'Expressing God’s grace and love, one life at a time – through ' +
             'long life groceries.',
      body: 'If you are able to give toiletries and financial support to cover the ' +
            'operational costs—truck rental, petrol, and food—it will be ' +
            'greatly appreciated!\n\n' +
            'Donations of $2+ are now tax deductible. Please contact PYNQI for your ' +
            'invoice. RJC Ministry Centre Inc | BSB: 062339 | A#10696497',
      imageUrl: img + 'food-bank.jpg',
      imageAlt: 'Food Bank Manor Lakes — 2nd and 4th Wednesdays, 12PM–1:15PM, ' +
                '86 Manor Lakes Blvd, Manor Lakes VIC 3024',
      details: [
        { k: 'Term 3 dates', v: 'July 22 · Aug 12, 26 · Sept 9' },
        { k: 'Term 4 dates', v: 'Oct 14, 28 · Nov 11, 25 · Dec 9' },
        { k: 'When', v: '2nd & 4th Wednesdays of the month except school holidays ' +
                        '· 12PM–1:15PM' },
        { k: 'Where', v: '86 Manor Lakes Blvd, Manor Lakes VIC 3024' },
        { k: 'Registration', v: 'Required from 10AM at the reception. Priority for ' +
                                'those with a concession card. First come, first ' +
                                'served. Bring own shopping bag.' }
      ],
      quote: 'A generous soul will prosper, and he who refreshes others will himself ' +
             'be refreshed.',
      quoteRef: 'Prov. 11:25 BSB'
    });

    /* The fifth slot is left free for whatever is on that week — an
       anniversary, a working bee, a guest speaker. */
    c.announcements[4] = merge(c.announcements[4], { enabled: false });

    return c;
  }

  /** Fills in anything a stored issue is missing, so old issues still render. */
  function normalise(content) {
    var base = blank();
    var c = content || {};
    var out = {
      design: RENDERERS[c.design] ? c.design : 'classic',
      subject: c.subject || '',
      preheader: c.preheader || '',
      issueDate: c.issueDate || '',
      announcementsLabel: c.announcementsLabel || base.announcementsLabel,
      header:    merge(base.header,    c.header),
      sermon:    merge(base.sermon,    c.sermon),
      giving:    merge(base.giving,    c.giving),
      childSafe: merge(base.childSafe, c.childSafe),
      footer:    merge(base.footer,    c.footer)
    };
    out.announcements = base.announcements.map(function (slot, i) {
      return merge(slot, (c.announcements || [])[i]);
    });
    return out;
  }

  function merge(base, patch) {
    var out = {};
    Object.keys(base).forEach(function (key) { out[key] = base[key]; });
    Object.keys(patch || {}).forEach(function (key) {
      if (patch[key] !== undefined) out[key] = patch[key];
    });
    return out;
  }

  function render(content) {
    var c = normalise(content);
    return RENDERERS[c.design](c);
  }

  /**
   * For when the design changes: if the new design is a seasonal one, puts
   * its greeting into `content`, unless the writer has written their own.
   * A greeting that is empty, or still word for word some seasonal design's
   * own, counts as theirs to replace — so last Christmas's issue reopened
   * as Easter says "He is risen!", not "Merry Christmas". Returns true if
   * anything changed.
   */
  function seasonalGreeting(content, designId) {
    var next = (designById(designId) || {}).greeting;
    var h = content && content.header;
    if (!next || !h) return false;
    function matches(words) {
      return GREETING_KEYS.every(function (k) { return String(h[k] || '') === words[k]; });
    }
    var replaceable = GREETING_KEYS.every(function (k) { return !has(h[k]); }) ||
      DESIGNS.some(function (d) { return d.greeting && matches(d.greeting); });
    if (!replaceable || matches(next)) return false;
    GREETING_KEYS.forEach(function (k) { h[k] = next[k]; });
    return true;
  }

  /** The same HTML, but safe to drop into a preview iframe. */
  function preview(content) {
    return render(content)
      .split(UNSUB).join(SITE + '/')
      .replace(/\{\{FIRST_NAME\}\}/g, 'Friend')
      .replace(/\{\{EMAIL\}\}/g, 'you@example.com');
  }

  /** A plain-text fallback, for clients that refuse HTML. */
  function plainText(content) {
    var c = normalise(content);
    var lines = [];
    function push(label, text) {
      if (!has(text)) return;
      if (label) lines.push(label.toUpperCase());
      lines.push(String(text).replace(/\s*\n\s*/g, '\n'));
      lines.push('');
    }
    push('', c.header.kicker.replace(/\n/g, ' '));
    if ((designById(c.design) || {}).greeting) {
      push('', [c.header.greeting,
        has(c.header.greetingVerse)
          ? '"' + c.header.greetingVerse + '" ' + (c.header.greetingRef || '') : ''
      ].filter(has).join('\n'));
    }
    push(c.sermon.kicker, [c.sermon.title, c.sermon.reference, c.sermon.body]
      .filter(has).join('\n'));
    liveSections(c).forEach(function (item) {
      push(item.label || item.title, [item.title, item.body,
        (item.details || []).map(function (d) { return d.k + ': ' + d.v; }).join('\n'),
        item.quote ? '"' + item.quote + '" ' + (item.quoteRef || '') : '',
        item.linkUrl ? (item.linkLabel || 'More') + ': ' + item.linkUrl : ''
      ].filter(has).join('\n'));
    });
    if (c.giving.enabled !== false) {
      push(c.giving.label, [c.giving.intro,
        (c.giving.rows || []).map(function (d) { return d.k + ': ' + d.v; }).join('\n'),
        c.giving.note].filter(has).join('\n'));
    }
    if (c.childSafe.enabled !== false) push(c.childSafe.label, c.childSafe.body);
    push('', c.footer.orgName + '\n' + c.footer.address);
    push('', c.footer.legal + '\nUnsubscribe: ' + UNSUB);
    return lines.join('\n');
  }

  return {
    DESIGNS: DESIGNS,
    SITE: SITE,
    UNSUB_PLACEHOLDER: UNSUB,
    blank: blank,
    sample: sample,
    normalise: normalise,
    render: render,
    seasonalGreeting: seasonalGreeting,
    preview: preview,
    plainText: plainText
  };

}());
