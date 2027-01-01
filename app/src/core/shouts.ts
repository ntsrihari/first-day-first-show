import type { Film } from '../types';

type Subject = Partial<Film> & { t: string };
/** People first: a hit on an Ajith film answers in Ajith fan language. */
const FAN: [(f: Subject) => boolean | undefined, string[]][] = [[f=>f.m?.some(x=>/^Anirudh/.test(x)),['Anirudh the GOAT','Aniiii!','GOAT mode']],[f=>f.m?.some(x=>/Abhyankkar/.test(x)),['iSai Abhyankkar!','Sai speed!']],[f=>f.s?.some(x=>/^Ajith/.test(x)),['Inna thala?','Amukku dumukku amal dumal!','Thala padam naale Rohini dhaan!','Thala da!']],
 [f=>f.s?.includes('Rajinikanth'),['Thalaivaaa!','Style da!']],[f=>f.s?.includes('Vijay'),['Thalapathyyy!','Kacheri started!']],[f=>f.s?.some(x=>/^Kamal/.test(x)),['Aandavarey!','Ulaganayagan!']],[f=>f.s?.includes('Suriya'),['Suriya comeback!','Anbaana fans!']],[f=>f.s?.includes('Vijay Sethupathi'),['Makkal Selvan!']],[f=>f.s?.includes('Dhanush'),['D da!']],[f=>f.m?.some(x=>/^Yuvan/.test(x)),['U1 da!','Little Maestro!']],[f=>f.m?.some(x=>/Rahman/.test(x)),['Isai Puyal!','ARR forever!']],[f=>f.m?.some(x=>/^Ilai/.test(x)),['Raja raja dhaan!','Isaignani!']],[f=>/Mamitha/.test(f.t),['Matha Pitha Mamitha!']],[f=>/Vicky/.test(f.t),['Vangal Pulla Vicky!']],[f=>/Sai/.test(f.t),['iSai Abhyankkar!']],[f=>/Anirudh/.test(f.t),['Anirudh the GOAT']],[f=>/thala/i.test(f.t),['Inna thala?']]];
export const SAY = {hit:['Semma!','Vera level!','Kola mass!','Gethu!','Sirappu!','Tharamana sambavam!','Pakka!','Marana mass!','Therikka vidalama?'],flop:['Vada poche!','Why blood? Same blood','Ennama ippadi panreenga?','Aaniye pudunga venaam','Varum… aana varaadhu','Sodhappal!'],late:['Tea innum varala','Thoongiteengala?','Bulb!'],win:['Sirappana tharamana sambavam.','Blockbuster da. Theatre full-a whistle.','Kacheri aarambam.'],lose:['Vada poche.','Second half konjam lag.','Padam pochu, aana adutha show irukku.','Screenplay weak. Try again.']};

export const say = (a: string[]) => a[Math.floor(Math.random() * a.length)];
export function cheer(f: Subject) {
  const m = FAN.filter(([test]) => test(f));
  return m.length && Math.random() < 0.75 ? say(say2(m)) : say(SAY.hit);
}
const say2 = (m: typeof FAN) => m[Math.floor(Math.random() * m.length)][1];
