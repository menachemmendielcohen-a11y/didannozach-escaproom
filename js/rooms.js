// חוקי החדרים: מה קורה בכל אינטראקציה, ושלבי ההתקדמות. הדגמים נמצאים ב-world/rooms.
// g הוא ממשק המנוע: f, set, has, give, take, say, doc, puzzle, sfx, enter

const CARDS = [1, 2, 3, 4, 5, 6];
const cardHots = Object.fromEntries(CARDS.map(i => ['card' + i, g => {
  g.set('card' + i); g.give('cards', true); g.sfx('paper');
  const k = CARDS.filter(j => g.f('card' + j)).length;
  g.say(k < 6 ? `כרטיס קטלוג! נאספו ${k} מתוך 6.` : 'כל ששת הכרטיסים בידך. הגיע הזמן לשולחן המיון.');
}]));

const doorTo = (flag, n, letter, locked) => g => {
  if (!g.f(flag)) return g.say(locked), g.sfx('bad');
  g.enter(n);
};
const openDoor = (g, flag, letter, n) => {
  g.set(flag); g.give(letter); g.unlock(n); g.sfx('door');
  g.say('הדלת נפתחת! על הידית תלויה אות זהב. לחץ על הדלת כדי לעבור הלאה.');
};
const clip = i => g => {
  g.set('clip' + i); g.give('clips', true); g.sfx('paper');
  const k = [1, 2, 3].filter(j => g.f('clip' + j)).length;
  g.say(k < 3 ? `קטע עיתון קרוע. נאספו ${k} מתוך 3.` : 'כל הקטעים בידך! אפשר להרכיב אותם על שולחן העריכה.');
};
const takeLetter = id => g => { g.set(id); g.give(id); g.say('אות זהב! מקומה בשער הספרייה.'); };

/** אובייקטים שהם דפים: סימן זהב מרחף מעליהם עד שקוראים אותם. */
export const PAGES = { aguchDoc: 'aguchHistory', merkosDoc: 'merkosHistory', diary: 'librarianDiary', log: 'securityLog', suitcase: 'suitcaseNote', inventory: 'inventory', gematria: 'gematria', instructions: 'instructions', chanukahNote: 'chanukahNote', radio: 'lastSichos', courtLog: 'courtLog', parties: 'parties', testimonyDoc: 'testimonyDoc', stander: 'victoryLog' };

export const ROOMS = {
  1: {
    door: 'door1',
    steps: [['cards', g => CARDS.every(i => g.f('card' + i))], ['sort', g => g.f('sort')], ['cabinet', g => g.f('cabinet')], ['timeline', g => g.f('timeline')], ['crate', g => g.f('crate')], ['door1', g => g.f('door1')]],
    hots: {
      ...cardHots,
      lens: g => { g.set('lens'); g.give('lens'); g.say('זכוכית מגדלת. היא תועיל לכתב דהוי.'); },
      aguchDoc: g => g.doc('aguchHistory'),
      merkosDoc: g => g.doc('merkosHistory'),
      clock: g => g.say('השעון מתקתק בשקט. זמן רב חלף מאז נדדו הספרים ממקום למקום.'),
      ladder: g => g.say('סולם עץ ישן. אפשר להגיע ממנו למדפים הגבוהים.'),
      diary: g => g.doc('librarianDiary'),
      secretCase: g => g.say(g.f('timeline') ? 'הארון הוסט הצידה. מאחוריו התגלתה גומחה.' : 'הארון הזה כבד מן הרגיל. על הרצפה לידו יש סימני גרירה…'),
      desk: g => {
        if (g.f('sort')) return g.say('המגירה פתוחה, והמגשים מסודרים.');
        const k = CARDS.filter(i => g.f('card' + i)).length;
        if (k < 6) return g.say(`שני מגשים ריקים מחכים לכרטיסי קטלוג. נאספו ${k} מתוך 6.`);
        g.puzzle('sortLibraries', () => { g.set('sort'); g.take('cards'); g.give('brassKey'); g.sfx('drawer'); g.say('במגירה היה מפתח פליז, ועליו ציור של ארון זכוכית.'); }, ['aguchHistory', 'merkosHistory']);
      },
      cabinet: (g, item) => {
        if (g.f('timeline')) return g.doc('journeyNotes');
        if (g.f('cabinet')) return g.puzzle('timelineLibrary', () => { g.set('timeline'); g.sfx('slide'); g.say('ארון הספרים השמאלי זז! נחשפת גומחה, ובתוכה ארגז.'); }, 'journeyNotes');
        if (item === 'brassKey') { g.set('cabinet'); g.take('brassKey'); g.sfx('unlock'); g.say('הארון נפתח. בפנים רשימות מסע ושישה כרכים. לחץ שוב כדי לבחון אותם.'); return g.doc('journeyNotes'); }
        g.sfx('bad'); g.say('ארון זכוכית נעול. בפנים נראים כרכים עם תוויות מחוקות.');
      },
      crate: (g, item) => {
        if (g.f('crate')) return g.doc('embassyReceipt');
        if (item === 'lens') { g.set('label'); return g.doc('crateLabel'); }
        g.puzzle('crateLock', () => { g.set('crate'); g.give('doorKey'); g.sfx('drawer'); g.say('בארגז: מפתח ברזל גדול ותיאור של הפקדה בשגרירות.'); g.doc('embassyReceipt'); }, g.f('label') ? 'crateLabel' : null, g.f('label') ? '' : 'התווית דהויה. אולי זכוכית מגדלת תעזור.');
      },
      door: (g, item) => {
        if (!g.f('door1') && item === 'doorKey') { g.take('doorKey'); g.take('lens'); return openDoor(g, 'door1', 'L1', 2); }
        doorTo('door1', 2, 'L1', 'דלת עץ כבדה עם חיזוקי ברזל. היא נעולה.')(g);
      }
    }
  },
  2: {
    door: 'door2',
    steps: [['torch', g => g.f('fuseFound') || g.has('torch')], ['fuse', g => g.f('power')], ['diff', g => g.f('diff')], ['locker', g => g.f('locker')], ['tapes', g => g.f('tapes')], ['code2', g => g.f('door2')]],
    hots: {
      torchItem: g => { g.set('torchTaken'); g.give('torchEmpty'); g.say('פנס. הוא לא נדלק: אין בו סוללה.'); },
      toolbox: g => { if (g.f('battery')) return g.say('נשארו כאן רק ברגים חלודים.'); g.set('battery'); g.give('battery'); g.sfx('drawer'); g.say('בין הכלים מונחת סוללה. אפשר לשלב חפצים במלאי: לחץ על אחד ואז על השני.'); },
      under: (g, item) => {
        if (g.f('fuseFound')) return g.say('רק אבק נשאר כאן.');
        if (item === 'torch') { g.set('fuseFound'); g.give('fuse'); return g.say('אלומת האור תופסת משהו נוצץ: נתיך זכוכית!'); }
        g.say('חשוך מדי. משהו מבריק שם למטה, אבל צריך אור חזק.');
      },
      fusebox: (g, item) => {
        if (g.f('power')) return g.say('החשמל פועל.');
        if (item === 'fuse') { g.set('power'); g.take('fuse'); g.take('torch'); g.sfx('power'); return g.say('זמזום… והאור חוזר למרתף!'); }
        g.sfx('bad'); g.say('הנתיך האמצעי חסר. בלעדיו אין חשמל.');
      },
      shelfA: g => g.say('בין הספרים נפערו רווחים. אבק מסמן היכן עמדו כרכים עד לא מזמן.'),
      log: g => g.doc('securityLog'),
      suitcase: g => g.doc('suitcaseNote'),
      inventory: g => g.doc('inventory'),
      gematria: g => g.doc('gematria'),
      camera: g => g.say('מצלמת וידאו. נורית אדומה זעירה מהבהבת בה.'),
      board: g => {
        if (!g.f('power')) return g.say('חשוך מכדי להשוות בין התצלומים. צריך להחזיר את החשמל.');
        if (g.f('diff')) return g.say('חמישה עיגולים אדומים מסמנים את הספרים שנעלמו.');
        g.puzzle('missingBooks', () => { g.set('diff'); g.give('lockerKey'); g.say('מפתח קטן ועליו המספר 5.'); });
      },
      locker: (g, item) => {
        if (g.f('locker')) return g.say('הארונית ריקה.');
        if (item === 'lockerKey') { g.set('locker'); g.take('lockerKey'); g.give('tape'); g.sfx('unlock'); return g.say('בארונית: קלטת וידאו מן המצלמה הנסתרת.'); }
        g.sfx('bad'); g.say('ארונית מתכת מספר 5. נעולה.');
      },
      monitor: (g, item) => {
        if (!g.f('power')) return g.say('המסך כבוי. אין חשמל.');
        if (g.f('tapes')) return g.say('התמונה קפואה על מוצאי חג השבועות.');
        if (item === 'tape') { g.set('tapeIn'); g.take('tape'); g.sfx('drawer'); }
        if (!g.f('tapeIn')) return g.say('על המסך כתוב ׳אין קלטת׳.');
        g.puzzle('tapes', () => { g.set('tapes'); g.sfx('drawer'); g.say('מתחת למסך נפתחה מגירת הראיות.'); }, 'securityLog');
      },
      drawer: g => { if (g.f('tapes')) return g.doc('haggadahCard'); g.sfx('bad'); g.say('המגירה נעולה באופן חשמלי. היא קשורה לעמדת הצפייה.'); },
      keypad: g => {
        if (g.f('door2')) return g.say('נורית ירוקה. הדלת פתוחה.');
        if (!g.f('power')) return g.say('לוח המקשים מת. אין חשמל.');
        g.puzzle('vaultCode', () => openDoor(g, 'door2', 'L2', 3), g.f('tapes') ? ['haggadahCard', 'gematria'] : 'gematria');
      },
      door: doorTo('door2', 3, 'L2', 'דלת פלדה. לידה לוח מקשים.')
    }
  },
  3: {
    door: 'door3',
    steps: [['clips', g => [1, 2, 3].every(i => g.f('clip' + i))], ['news', g => g.f('news')], ['calendar', g => g.f('niche')], ['ink', g => g.f('cipher')], ['menorah', g => g.f('menorah')], ['word', g => g.f('door3')]],
    hots: {
      clip1: clip(1), clip2: clip(2), clip3: clip(3),
      basket: g => g.f('clip1') ? g.say('רק טיוטות מקומטות.') : clip(1)(g),
      press: g => g.f('clip2') ? g.say('מכונת דפוס ישנה. ריח הדיו עוד טרי.') : clip(2)(g),
      instructions: g => g.doc('instructions'),
      chanukahNote: g => g.doc('chanukahNote'),
      map: g => g.say('נעצים אדומים מסמנים מקומות ברחבי העולם. התשובה לטענות: להוסיף עוד פעילות, בכל מקום.'),
      radio: g => g.doc('lastSichos'),
      table: g => {
        if (g.f('news')) return g.doc('newspaperDoc');
        if (![1, 2, 3].every(i => g.f('clip' + i))) return g.say('שולחן עריכה. חסרים קטעים של עמוד העיתון.');
        g.puzzle('newspaper', () => { g.set('news'); g.take('clips'); g.doc('newspaperDoc'); });
      },
      calendar: g => {
        if (g.f('niche')) return g.say('הגומחה ריקה.');
        if (g.f('calendar')) { g.set('niche'); g.give('matches'); g.give('blankLetter'); return g.say('בגומחה היו קופסת גפרורים ומכתב ריק.'); }
        g.puzzle('calendar', () => { g.set('calendar'); g.sfx('drawer'); g.say('לוח השנה הוא דלת! בגומחה שמאחוריו יש חפצים.'); }, g.f('news') ? 'newspaperDoc' : null);
      },
      lamp: (g, item) => {
        if (item === 'blankLetter') { g.set('cipher'); g.take('blankLetter'); g.sfx('fire'); g.say('החום מגלה את הדיו הנסתר!'); return g.doc('cipher'); }
        g.say(g.f('cipher') ? 'המנורה עדיין חמה.' : 'הנורה לוהטת. אפשר לחמם מעליה נייר.');
      },
      menorah: (g, item) => {
        if (g.f('menorah')) return g.doc('atbash');
        if (item !== 'matches') return g.say('חנוכייה יפה, ללא נרות דולקים. צריך אש.');
        g.puzzle('menorah', () => { g.set('menorah'); g.take('matches'); g.say('במגירה שבבסיס החנוכייה מסתתר גלגל צופן.'); g.doc('atbash'); }, 'chanukahNote');
      },
      door: g => g.f('door3') ? g.enter(4) : g.puzzle('wordLock', () => openDoor(g, 'door3', 'L3', 4), [g.f('cipher') && 'cipher', g.f('menorah') && 'atbash'])
    }
  },
  4: {
    door: 'gavel',
    steps: [['files', g => g.f('files')], ['letter', g => g.f('marx')], ['people', g => g.f('people')], ['witness', g => g.f('witness')], ['scales', g => g.f('s1') && g.f('s2') && g.f('s3')], ['gavel', g => g.f('gavel')]],
    hots: {
      courtLog: g => g.doc('courtLog'),
      parties: g => g.doc('parties'),
      testimonyDoc: g => g.doc('testimonyDoc'),
      evidence: g => g.f('files') ? g.say('התיקים מסודרים לפי התאריכים.') : g.puzzle('caseTimeline', () => { g.set('files'); g.give('fileKey'); g.sfx('drawer'); g.say('מתחת לתיקים: מפתח עם תווית ׳תכתובת׳.'); }, 'courtLog'),
      cabinet: (g, item) => {
        if (!g.f('fileOpen')) {
          if (item !== 'fileKey') { g.sfx('bad'); return g.say('ארון התיקים נעול. כאן שמורה התכתובת.'); }
          g.set('fileOpen'); g.take('fileKey'); g.sfx('unlock'); g.say('המגירה נפתחת. לחץ שוב כדי לנתח את המכתב.'); return g.doc('marxLetter');
        }
        if (g.f('marx')) return g.doc('marxLetter');
        g.puzzle('keyDocument', () => { g.set('marx'); g.give('seal1'); }, 'marxLetter');
      },
      people: g => g.f('people') ? g.say('כל שם עומד ליד תפקידו.') : g.puzzle('people', () => { g.set('people'); g.give('seal2'); }, 'parties'),
      witness: g => g.f('witness') ? g.doc('testimonyDoc') : g.puzzle('testimony', () => { g.set('witness'); g.give('seal3'); }, 'testimonyDoc'),
      scales: (g, item) => {
        const m = /^seal([123])$/.exec(item || '');
        if (m) { g.set('s' + m[1]); g.take(item); g.sfx('unlock'); const k = [1, 2, 3].filter(i => g.f('s' + i)).length; return g.say(k < 3 ? `הכף יורדת מעט. ${k} מתוך 3 ראיות.` : 'המאזניים הוכרעו! לידם מונח פטיש השופט.'); }
        g.say('כף אחת ריקה, וכף אחת מחכה לראיות: מסמך, עדים ועדות.');
      },
      gavelItem: g => { g.set('gavelTaken'); g.give('gavel'); g.say('פטיש עץ כבד. מקומו על כס השופט.'); },
      bench: (g, item) => {
        if (g.f('gavel')) return g.say('פסק הדין: הספרייה היא רכושה של אגודת חסידי חב״ד.');
        if (item === 'gavel') { g.take('gavel'); openDoor(g, 'gavel', 'L4', 5); g.sfx('gavel'); return g.say('שלוש נקישות מהדהדות: הספרייה שייכת לאגודת חסידי חב״ד! דלתות האולם נפתחות.'); }
        g.say('כס השופט ריק. ההכרעה תינתן רק כשהראיות יונחו במאזניים.');
      },
      door: doorTo('gavel', 5, 'L4', 'הדלתות סגורות עד למתן פסק הדין.')
    }
  },
  5: {
    door: 'gate',
    steps: [['lamps', g => g.f('L5')], ['shelf', g => g.f('L6')], ['chest', g => g.f('L7')], ['gate', g => g.f('gate')]],
    hots: {
      stander: g => { g.doc('victoryLog'); },
      chandelier: g => g.f('lamps') ? g.say('שבע מנורות, כנגד שבעה ימי שמחה.') : g.puzzle('sevenLamps', () => { g.set('lamps'); g.say('האור מתפשט, ואות זהב יורדת מן הנברשת.'); }),
      L5: takeLetter('L5'), L6: takeLetter('L6'), L7: takeLetter('L7'),
      crates: g => { if (g.f('booksTaken')) return g.say('הארגזים ריקים. הספרים בבית.'); g.set('booksTaken'); g.give('books'); g.say('ב׳ כסלו תשמ״ח: הספרים חזרו. מקומם בארון הריק.'); },
      shelf: (g, item) => {
        if (g.f('shelf')) return g.doc('meaning');
        if (item === 'books') { g.take('books'); g.set('booksPlaced'); }
        if (!g.f('booksPlaced')) return g.say('ארון ריק שמחכה לספריו.');
        g.puzzle('shelfLogic', () => { g.set('shelf'); g.say('הספרים במקומם. משהו נוצץ ביניהם!'); });
      },
      chest: g => g.f('chest') ? g.say('אחד־עשר הספרים שהיו על שולחנו של הרבי הריי״צ.') : g.puzzle('lastBooks', () => { g.set('chest'); g.sfx('drawer'); g.say('התיבה נפתחת, ובתוכה אות זהב.'); }, 'victoryLog'),
      gate: g => {
        if (g.f('gate')) return g.win();
        const k = [1, 2, 3, 4, 5, 6, 7].filter(i => g.has('L' + i)).length;
        if (k < 7) return g.say(`בשער שבע משבצות ריקות. בידך ${k} אותיות זהב מתוך 7.`);
        g.puzzle('finalGate', () => { g.set('gate'); for (let i = 1; i <= 7; i++) g.take('L' + i); g.win(); });
      }
    }
  }
};
