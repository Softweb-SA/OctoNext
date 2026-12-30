import { GcodeModel, STRIDE, parseGcode } from './gcode-model';

const parse = async (...lines: string[]) => (await parseGcode(lines.join('\n'))) as GcodeModel;
const segment = (m: GcodeModel, i: number) => [...m.segments.slice(i * STRIDE, i * STRIDE + 5)].map((v) => Math.round(v * 100) / 100);

describe('parseGcode', () => {
  it('keeps layers of a Cura file and leaves out priming, skirt, travel and retraction', async () => {
    const m = await parse(
      'M82', 'G92 E0', 'G1 X0 Y200 Z0.3 E15', ';LAYER:0', ';TYPE:SKIRT', 'G0 X0 Y0 Z0.2', 'G1 X50 Y0 E16', ';TYPE:WALL-OUTER',
      'G0 X10 Y10', 'G1 X20 Y10 E17', 'G1 X20 Y20 E18', 'G1 E16', 'G0 X0 Y0', 'G1 E18', ';LAYER:1', 'G0 X10 Y10 Z0.6', 'G0 Z0.4', 'G1 X20 Y10 E19',
    );
    expect(m.count).toBe(3);
    expect(m.layerEnds).toEqual([2, 3]);
    expect(segment(m, 0)).toEqual([10, 10, 20, 10, 0.2]);
    expect(segment(m, 2)).toEqual([10, 10, 20, 10, 0.4]);
    expect([m.size.x, m.size.y]).toEqual([10, 10]);
    expect(m.center).toEqual({ x: 15, y: 15 });
  });

  it('finds layers by height when nothing marks them', async () => {
    const m = await parse('M83', 'G1 Z0.2', 'G1 X10 E1', 'G1 X10 Y10 E1', 'G1 Z0.4', 'G1 X0 Y10 E1');
    expect(m.layerEnds).toEqual([2, 3]);
  });

  it('works out the line width from the plastic', async () => {
    // 10 mm long, 0.2 high, 0.4 wide = 0.8 mm3 of 1.75 mm filament
    const m = await parse('M83', 'G1 Z0.2', `G1 X10 E${0.8 / (Math.PI * 0.875 ** 2)}`);
    expect(m.segments[5]).toBeCloseTo(0.4, 2);
  });

  it('joins moves that continue in a line but not corners', async () => {
    const m = await parse('M83', 'G1 Z0.2', 'G1 X1 E0.05', 'G1 X2 E0.05', 'G1 X3 E0.05', 'G1 Y1 E0.05');
    expect(m.count).toBe(2);
    expect(segment(m, 0)).toEqual([0, 0, 3, 0, 0.2]);
    expect(m.offsets[0]).toBe('M83\nG1 Z0.2\nG1 X1 E0.05\nG1 X2 E0.05\nG1 X3 E0.05'.length);
  });

  it('draws arcs and understands relative moves', async () => {
    const half = await parse('M83', 'G1 X10 Z0.2', 'G3 X-10 Y0 I-10 J0 E2');
    expect(half.size.x).toBeCloseTo(20, 1);
    expect(half.size.y).toBeCloseTo(10, 1);
    expect(segment(await parse('G91', 'G1 X5 Z0.2', 'G1 X5 E1'), 0)).toEqual([5, 0, 10, 0, 0.2]);
  });

  it('copes with empty files, broken lines and cancelling', async () => {
    expect((await parse('')).count).toBe(0);
    expect((await parse('hello', 'G1 X Y- E', '; only text', 'G1')).count).toBe(0);
  });

  it('notices files damaged by a failing card', async () => {
    const m = await parse('M83', 'G1 Z0.2', 'G1 X10 E1', "G3 X11.)46 Y145.2'8 E3302.2", 'G1 X27 Y159.58\ufffd E3205', 'G1 X10 Y10 E1');
    expect([m.damagedLines, m.count]).toEqual([2, 2]);
    expect((await parse('M117 100% \u00e9 ok', 'M104 S200 ; \u00b0C', 'g1 x10 e1', 'N5 G1 X20 E1*33')).damagedLines).toBe(0);
  });

  it('does not draw a tiny move wider than its neighbours', async () => {
    const m = (await parseGcode(';LAYER:0\nM83\nG1 X0 Y0 Z0.2\nG1 X10 Y0 E0.333\nG1 X10 Y0.013 E0.013\n'))!;
    expect(m.count).toBe(2);
    expect(m.segments[STRIDE + 5]).toBeCloseTo(m.segments[5], 5);
  });
});
