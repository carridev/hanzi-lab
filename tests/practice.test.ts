import { describe, expect, it } from 'vitest';
import { PEN_PRIORITY_MS, StrokeInput } from '../src/lib/pen-input';
import { frontDefs } from '../src/lib/front';
import { hanziOf, strokeNotes, totalMistakes } from '../src/lib/practice';
import { parseRoute, practiceHref, practiceListHref, drillHref, studyHref } from '../src/lib/route';

function setup() {
  const log: string[] = [];
  const input = new StrokeInput(
    {
      start: (p) => log.push(`start ${p.x}`),
      move: (p) => log.push(`move ${p.x}`),
      end: () => log.push('end'),
      discard: () => log.push('discard'),
    },
    { lastPen: -Infinity },
  );
  const at = (id: number, type: string, x: number, time = 0) => ({ id, type, x, y: 0, time });
  return { log, input, at };
}

describe('entrada de trazos', () => {
  it('lápiz y ratón dibujan desde el primer contacto', () => {
    const { log, input, at } = setup();
    input.down(at(1, 'pen', 0));
    input.move(at(1, 'pen', 2));
    input.up(1);
    expect(log).toEqual(['start 0', 'move 2', 'end']);
  });

  it('un dedo dibuja al moverse, desde donde se apoyó; un toque no cuenta', () => {
    const { log, input, at } = setup();
    input.down(at(1, 'touch', 0));
    input.move(at(1, 'touch', 3));
    input.up(1);
    expect(log).toEqual([]);
    input.down(at(2, 'touch', 5));
    input.move(at(2, 'touch', 20));
    input.up(2);
    expect(log).toEqual(['start 5', 'move 20', 'end']);
  });

  it('la palma no corta ni empieza un trazo mientras se usa el lápiz', () => {
    const { log, input, at } = setup();
    input.down(at(1, 'touch', 500)); // la palma se apoya antes
    expect(input.down(at(2, 'pen', 0))).toBe(true);
    input.move(at(1, 'touch', 600));
    expect(input.down(at(3, 'touch', 700))).toBe(false);
    input.up(1);
    input.up(3);
    input.move(at(2, 'pen', 10));
    input.up(2);
    expect(log).toEqual(['start 0', 'move 10', 'end']);
    expect(input.down(at(4, 'touch', 0, PEN_PRIORITY_MS - 1))).toBe(false);
    expect(input.down(at(5, 'touch', 0, PEN_PRIORITY_MS))).toBe(true); // y después vuelven los dedos
  });

  it('descarta la palma que ya dibujaba y lo que cancela el sistema', () => {
    const { log, input, at } = setup();
    input.down(at(1, 'touch', 0));
    input.move(at(1, 'touch', 10));
    input.down(at(2, 'pen', 50));
    input.cancel(2);
    expect(log).toEqual(['start 0', 'move 10', 'discard', 'start 50', 'discard']);
    expect(input.drawing).toBe(false);
  });
});

describe('práctica', () => {
  it('solo se practican los hanzi, también los repetidos', () => {
    expect(hanziOf('卡拉OK')).toEqual(['卡', '拉']);
    expect(hanziOf('妹妹')).toEqual(['妹', '妹']);
  });

  it('resume los trazos con fallos o pista', () => {
    const strokes = [{ mistakes: 0, hint: false }, { mistakes: 1, hint: false }, { mistakes: 3, hint: true }, { mistakes: 0, hint: true }];
    expect(totalMistakes(strokes)).toBe(4);
    expect(strokeNotes(strokes).map((n) => n.text)).toEqual(['Trazo 2: 1 fallo', 'Trazo 3: 3 fallos, con pista', 'Trazo 4: con pista']);
  });

  it('rutas', () => {
    expect(parseRoute(practiceHref('你好', 'ni3 hao3'))).toEqual({ name: 'practice', simp: '你好', pinyinNum: 'ni3 hao3' });
    expect(parseRoute(practiceHref('好'))).toEqual({ name: 'practice', simp: '好' });
    expect(parseRoute(practiceListHref('favoritos'))).toEqual({ name: 'practice-list', id: 'favoritos' });
    expect(parseRoute(studyHref('todo'))).toEqual({ name: 'study', deck: 'todo' });
    expect(parseRoute(drillHref('hsk:1:verbo', 'pinyin'))).toEqual({ name: 'drill', id: 'hsk:1:verbo', type: 'pinyin' });
    expect(parseRoute('#/estudiar')).toEqual({ name: 'study' });
    expect(parseRoute('#/practicar')).toEqual({ name: 'search' });
  });

  it('la pregunta no contiene la respuesta', () => {
    const word = { simp: '马', trad: '馬' };
    expect(frontDefs(['horse', 'abbr. for 马来西亚'], word)).toEqual(['horse']);
    expect(frontDefs(['variant of 馬'], word)).toEqual(['variant of ～']);
  });
});
