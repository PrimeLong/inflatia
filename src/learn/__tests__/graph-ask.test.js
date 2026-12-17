import { expect, it } from 'vitest';
import { stageScene, graphForAsk } from '../../graph-stage.jsx';
import { GRAPHS } from '../graphs.js';
import { DRAW_BY_ID, DRAWS, drawTour } from '../draws.js';

it('на четвёртом шаге Курно помощник видит прежнюю точку N до решения, новую после', () => {
  const tour = drawTour(DRAW_BY_ID['draw-cournot']);
  const before = graphForAsk(stageScene(tour, 3));
  expect(before).toContain('q₁');
  expect(before).toContain('реакция 1');
  expect(before).toContain('N (30; 30)');
  expect(before).not.toContain('40; 25');
  expect(graphForAsk(stageScene(tour, 4))).toContain('N (40; 25)');
});

it('описания шагов всех рисунков не содержат скрытых расчётов', () => {
  for (const tour of [...GRAPHS, ...DRAWS.map(drawTour)]) {
    tour.steps.forEach((_, k) => {
      expect(graphForAsk(stageScene(tour, k)), tour.id).not.toMatch(/undefined|NaN|readout/);
    });
  }
});
