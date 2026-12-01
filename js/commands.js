import { SYMBOLS } from './symbols.js';

export const COMMANDS = [
  { name: 'hilfe', aliases: ['?', 'help'], desc: 'Diese Befehlsliste' },
  { name: 'neu', desc: 'Neue Konstruktion erstellen' },
  { name: 'beispiel', args: '[dreier|achterdom|jurtendom|jurtentrapez|kapelle|kohtenturm|gigaset|gigaset-tuermchen]', desc: 'Beispiel-Konstruktion laden (Jurtenburg, Dreier-Jurte, Achterdom, Jurtendom, Jurtentrapez, Kapelle, Kohtenturm, Gigaset …)' },
  { name: 'speichern', aliases: ['save'], desc: 'Als JSON speichern (Strg+S)' },
  { name: 'oeffnen', aliases: ['open', 'laden'], desc: 'JSON-Datei öffnen' },
  { name: 'pdf', desc: 'Druckfertige PDF nach DIN exportieren (A4, Blattrahmen + Titelblock)' },
  { name: 'drucken', desc: 'Drucken (Browser-PDF)' },
  { name: 'zoom', args: '<%>|anpassen', desc: 'Zoom setzen oder anpassen' },
  { name: 'ansicht', args: 'grundriss|seite|explosion', desc: 'Ansicht wechseln' },
  { name: 'ebene', args: '<planen|verbindungen|dim|labels> an|aus', desc: 'Ebene schalten' },
  { name: 'messen', desc: 'Messmodus: zwei Punkte klicken' },
  { name: 'info', desc: 'Infos zum ausgewählten Element' },
  { name: 'stangenliste', args: '[kopieren]', desc: 'Stückliste anzeigen oder in Zwischenablage kopieren' },
  { name: 'loeschen', aliases: ['delete', 'del'], desc: 'Ausgewähltes löschen (Entf)' },
  { name: 'duplizieren', aliases: ['dup'], desc: 'Ausgewähltes duplizieren (Strg+D)' },
  { name: 'kopieren', aliases: ['copy'], desc: 'Auswahl in die Zwischenablage kopieren (Strg+C)' },
  { name: 'einfuegen', aliases: ['paste'], desc: 'Aus Zwischenablage einfügen (Strg+V)' },
  { name: 'alle', aliases: ['auswaehlen', 'select'], desc: 'Alle Elemente auswählen (Strg+A)' },
  { name: 'undo', aliases: ['zurueck'], desc: 'Rückgängig (Strg+Z)' },
  { name: 'redo', aliases: ['wiederholen'], desc: 'Wiederholen (Strg+Y)' },
  { name: 'version', aliases: ['ueber', 'about'], desc: 'Programmversion anzeigen' },
  { name: 'wiki', desc: 'Jurtenland-Wiki im Browser öffnen' },
  { name: 'cad', desc: 'Wiki-Seite „CAD“ (SketchUp-Modelle, Planen-Maße) öffnen' },
];

const EBENEN = { planen: 'planes', verbindungen: 'connections', dim: 'dims', bemaßung: 'dims', labels: 'labels', beschriftungen: 'labels' };
const ANSICHTEN = { grundriss: 'plan', plan: 'plan', seite: 'side', seitenansicht: 'side', explosion: 'exploded', explosionszeichnung: 'exploded' };

export function execCommand(line, actions) {
  const parts = String(line || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  const cmd = parts[0];
  const arg = parts[1];
  const say = (ok, message) => ({ ok, message });

  if (['?', 'help', 'hilfe'].includes(cmd)) {
    return say(true, 'Befehle: ' + COMMANDS.map((c) => c.name + (c.args ? ` ${c.args}` : '')).join(' · ') + ' – sowie alle Symbolnamen (kohte, jurte, superjurte, gigajurte, seitenplane, doppelplane, abdeckplane, text, pfeil, feld, dreieck) zum Platzieren');
  }
  if (SYMBOLS[cmd]) return actions.place(cmd);
  switch (cmd) {
    case 'neu': return actions.neu();
    case 'beispiel': return actions.beispiel(arg);
    case 'speichern': case 'save': return actions.speichern();
    case 'oeffnen': case 'open': case 'laden': return actions.oeffnen();
    case 'pdf': return actions.pdf();
    case 'drucken': return actions.drucken();
    case 'zoom': {
      if (arg === 'anpassen' || arg === 'fit') return actions.zoomFit();
      const pct = parseFloat(String(arg).replace('%', ''));
      if (Number.isFinite(pct)) return actions.zoomPct(pct);
      return say(false, 'zoom <prozent>|anpassen');
    }
    case 'ansicht': {
      const v = ANSICHTEN[arg];
      if (!v) return say(false, 'ansicht grundriss|seite|explosion');
      return actions.ansicht(v);
    }
    case 'ebene': {
      const key = EBENEN[arg];
      const on = parts[2];
      if (!key || !['an', 'on', 'aus', 'off'].includes(on)) return say(false, 'ebene <planen|verbindungen|dim|labels> an|aus');
      return actions.ebene(key, on === 'an' || on === 'on');
    }
    case 'messen': return actions.messen();
    case 'info': return actions.info();
    case 'stangenliste': return arg === 'kopieren' ? actions.stangenlisteCopy() : actions.stangenliste();
    case 'loeschen': case 'delete': case 'del': return actions.loeschen();
    case 'duplizieren': case 'dup': return actions.duplizieren();
    case 'kopieren': case 'copy': return actions.kopieren();
    case 'einfuegen': case 'paste': return actions.einfuegen();
    case 'alle': case 'auswaehlen': case 'select': return actions.alle();
    case 'undo': case 'zurueck': return actions.undo();
    case 'redo': case 'wiederholen': return actions.redo();
    case 'version': case 'ueber': case 'about': return actions.version();
    case 'wiki': return actions.wiki();
    case 'cad': return actions.cad();
    default:
      return say(false, `Unbekannter Befehl „${cmd}“ – „hilfe“ zeigt alle Befehle`);
  }
}
