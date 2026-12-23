import { motionTokens, type AtomMotion } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../atoms/fade-atom';
import { scaleIn, scaleOut } from '../atoms/scale-atom';
import { slideIn, slideOut } from '../atoms/slide-atom';
import { cloneMotionToTargets, hold, layer, resolveChoreography, sequence, stagger } from './choreography';

function createListDom(count: number, attr?: string): { root: HTMLDivElement; items: HTMLDivElement[] } {
  const root = document.createElement('div');
  const items: HTMLDivElement[] = [];

  for (let i = 0; i < count; i += 1) {
    const item = document.createElement('div');
    if (attr) {
      item.setAttribute(attr, `item-${i}`);
    }
    root.appendChild(item);
    items.push(item);
  }

  return { root, items };
}

describe('choreography POJO builders and lowering', () => {
  const entrance = fadeIn({ duration: 200, easing: motionTokens.curveLinear });
  const exit = fadeOut({ duration: 200, easing: motionTokens.curveLinear });
  const translation = slideIn({ from: { x: '24px' }, duration: 400, easing: motionTokens.curveLinear });
  const translationOut = slideOut({ to: { x: '24px' }, duration: 400, easing: motionTokens.curveLinear });
  const scaling = scaleIn({ from: 0.5, duration: 100, easing: motionTokens.curveLinear });
  const scalingOut = scaleOut({ to: 0.5, duration: 100, easing: motionTokens.curveLinear });

  describe('layer, cloneMotionToTargets, stagger, hold, and sequence POJOs', () => {
    it('returns plain canonical stagger data that survives JSON round-tripping', () => {
      const layers = cloneMotionToTargets(['[data-part="header"]', '[data-part="body"]'], entrance);
      const authored = stagger(layers, { startInterval: 60 });

      expect(authored).toEqual({
        kind: 'stagger',
        startInterval: 60,
        members: [
          { kind: 'layer', target: '[data-part="header"]', motion: entrance },
          { kind: 'layer', target: '[data-part="body"]', motion: entrance },
        ],
      });
      expect(JSON.parse(JSON.stringify(authored))).toEqual(authored);
      expect(Object.keys(authored)).toEqual(['kind', 'startInterval', 'members']);
    });

    it('returns plain canonical sequence and hold data that survives JSON round-tripping', () => {
      const authored = sequence([[entrance, translation], hold(1200), [exit, translationOut]], { gap: -50 });

      expect(authored).toEqual({
        kind: 'sequence',
        gap: -50,
        children: [[entrance, translation], { kind: 'hold', duration: 1200 }, [exit, translationOut]],
      });
      expect(JSON.parse(JSON.stringify(authored))).toEqual(authored);
    });

    it('deep-clones inline atoms and nested sequences without sharing mutable references', () => {
      const motif = sequence([entrance, hold(500), exit]);
      const layers = cloneMotionToTargets(['a', 'b'], motif, { delay: 15 });

      expect(layers).toHaveLength(2);
      expect(layers[0].delay).toBe(15);
      expect(layers[1].delay).toBe(15);
      expect(layers[0].motion).not.toBe(motif);
      expect(layers[0].motion).not.toBe(layers[1].motion);
    });

    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects invalid startInterval %s',
      startInterval => {
        expect(() => stagger([layer(':scope > *', entrance)], { startInterval })).toThrow(RangeError);
      },
    );

    it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects invalid hold duration %s',
      duration => {
        expect(() => hold(duration)).toThrow(RangeError);
      },
    );

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects non-finite sequence gap %s',
      gap => {
        expect(() => sequence([entrance], { gap })).toThrow(RangeError);
      },
    );

    it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
      'rejects non-finite layer delay %s',
      delay => {
        expect(() => layer(':scope > *', entrance, { delay })).toThrow(RangeError);
      },
    );

    it('allows negative layer delays for phase-shifted loops', () => {
      const delayed = layer(':scope > *', entrance, { delay: -100 });
      expect(delayed.delay).toBe(-100);
    });
  });

  describe('resolveChoreography — stagger and layers', () => {
    it('adds layer delay, internal atom delay, and stagger offset exactly once without mutating inputs', () => {
      const { items } = createListDom(3);
      const delayedEntrance: AtomMotion = { ...entrance, delay: 7 };
      const members = [
        layer(items[0], entrance, { delay: 10 }),
        layer(items[1], [translation, delayedEntrance]),
        layer(items[2], scaling, { delay: 5 }),
      ];
      const wave = stagger(members, { startInterval: 60 });
      const snapshot = members.map(member => ({
        ...member,
        motion: Array.isArray(member.motion) ? member.motion.map(a => ({ ...a })) : { ...member.motion },
      }));

      const first = resolveChoreography(wave);
      const second = resolveChoreography(wave);

      expect(first).toEqual(second);
      expect(first.map(atom => [atom.target, atom.delay])).toEqual([
        [items[0], 10],
        [items[1], 60],
        [items[1], 67],
        [items[2], 125],
      ]);
      expect(members).toEqual(snapshot);
    });

    it('expands multi-match CSS selectors into consecutive stagger steps and respects reverse order', () => {
      const { root, items } = createListDom(4, 'data-part');

      const forward = resolveChoreography(stagger([layer(':scope > *', translation)], { startInterval: 50 }), root);
      expect(forward.map(atom => [atom.target, atom.delay])).toEqual([
        [items[0], 0],
        [items[1], 50],
        [items[2], 100],
        [items[3], 150],
      ]);

      const reversed = resolveChoreography(
        stagger([layer(':scope > *', translation)], { startInterval: 50, order: 'reverse' }),
        root,
      );
      expect(reversed.map(atom => [atom.target, atom.delay])).toEqual([
        [items[3], 0],
        [items[2], 50],
        [items[1], 100],
        [items[0], 150],
      ]);
    });

    it('handles zero startInterval, empty members, and zero selector matches gracefully', () => {
      const { root, items } = createListDom(2);

      expect(resolveChoreography(stagger([], { startInterval: 60 }), root)).toEqual([]);
      expect(resolveChoreography(stagger([layer('[data-missing]', entrance)], { startInterval: 60 }), root)).toEqual(
        [],
      );

      const zeroInterval = resolveChoreography(
        stagger(cloneMotionToTargets(items, entrance), { startInterval: 0 }),
        root,
      );
      expect(zeroInterval.map(atom => atom.delay)).toEqual([0, 0]);
    });

    it('supports custom resolveTarget binders for logical target IDs', () => {
      const header = document.createElement('header');
      const footer = document.createElement('footer');
      const targets: Record<string, Element> = {
        'dialog.header': header,
        'dialog.footer': footer,
      };

      const wave = stagger([layer('dialog.header', entrance), layer('dialog.footer', translation, { delay: 15 })], {
        startInterval: 80,
      });

      const atoms = resolveChoreography(wave, {
        resolveTarget: id => targets[id],
      });

      expect(atoms.map(atom => [atom.target, atom.delay])).toEqual([
        [header, 0],
        [footer, 95],
      ]);
    });

    it('throws when resolving a string target without a rootElement or resolveTarget', () => {
      const wave = stagger([layer(':scope > *', entrance)], { startInterval: 60 });
      expect(() => resolveChoreography(wave)).toThrow(/rootElement|resolveTarget/);
    });

    it('defaults fill to "both" on staggered atoms while preserving explicit fill', () => {
      const { items } = createListDom(2);
      const explicitFill: AtomMotion = { ...translation, fill: 'none' };

      const atoms = resolveChoreography(
        stagger([layer(items[0], translation), layer(items[1], explicitFill)], { startInterval: 50 }),
      );

      expect(atoms[0].fill).toBe('both');
      expect(atoms[1].fill).toBe('none');
    });

    it('zeros stagger delays under reducedMotion while preserving explicit reducedMotion overrides', () => {
      const { items } = createListDom(3);
      const withCustomDuration: AtomMotion = { ...translation, reducedMotion: { duration: 120 } };
      const withExplicitDelay: AtomMotion = { ...translation, reducedMotion: { duration: 120, delay: 40 } };

      const atoms = resolveChoreography(
        stagger(
          [layer(items[0], translation), layer(items[1], withCustomDuration), layer(items[2], withExplicitDelay)],
          { startInterval: 100 },
        ),
      );

      expect(atoms[0].reducedMotion).toEqual({ duration: 1, delay: 0 });
      expect(atoms[1].reducedMotion).toEqual({ duration: 120, delay: 0 });
      expect(atoms[2].reducedMotion).toEqual({ duration: 120, delay: 40 });
    });
  });

  describe('resolveChoreography — sequence, hold, and fill normalization', () => {
    it('sequences enter -> hold -> exit on one target and strips backwards fill on repeated properties', () => {
      const seq = sequence([[entrance, translation], hold(1200), [exit, translationOut]]);
      const atoms = resolveChoreography(seq);

      // Parallel step 0 has max duration 400ms (200ms fade, 400ms slide); hold adds 1200ms -> step 2 starts at 1600ms.
      expect(atoms.map(a => [a.delay, a.duration, a.fill])).toEqual([
        [0, 200, 'both'],
        [0, 400, 'both'],
        [1600, 200, 'forwards'],
        [1600, 400, 'forwards'],
      ]);
      // Reduced motion collapses choreography delays to 0
      expect(atoms.map(a => a.reducedMotion)).toEqual([
        { duration: 1, delay: 0 },
        { duration: 1, delay: 0 },
        { duration: 1, delay: 0 },
        { duration: 1, delay: 0 },
      ]);
    });

    it('keeps fill: "both" on later sequence steps when they animate disjoint properties', () => {
      // Step 0 animates opacity only; step 1 animates translate only -> step 1 should still hold its start translate during step 0.
      const atoms = resolveChoreography(sequence([entrance, translation]));

      expect(atoms.map(a => [a.delay, a.fill])).toEqual([
        [0, 'both'],
        [200, 'both'],
      ]);
    });

    it('preserves explicit fill: "none" on subsequent same-property steps', () => {
      const explicitNone: AtomMotion = { ...exit, fill: 'none' };
      const atoms = resolveChoreography(sequence([entrance, explicitNone]));

      expect(atoms[0].fill).toBe('both');
      expect(atoms[1].fill).toBe('none');
    });

    it('supports positive and negative sequence gaps and rejects gaps that push start time below 0', () => {
      const withPositiveGap = resolveChoreography(sequence([entrance, scaling], { gap: 100 }));
      expect(withPositiveGap.map(a => a.delay)).toEqual([0, 300]);

      const withOverlap = resolveChoreography(sequence([translation, entrance], { gap: -150 }));
      expect(withOverlap.map(a => a.delay)).toEqual([0, 250]);

      expect(() => resolveChoreography(sequence([scaling, entrance], { gap: -150 }))).toThrow(RangeError);
    });

    it('emits a zero-property timing spacer only when a trailing hold extends past the last animation end', () => {
      // Interior hold: no spacer emitted
      const interior = resolveChoreography(sequence([entrance, hold(500), exit]));
      expect(interior).toHaveLength(2);

      // Trailing hold: emits spacer from 200ms to 700ms
      const trailing = resolveChoreography(sequence([entrance, hold(500)]));
      expect(trailing).toHaveLength(2);
      expect(trailing[1]).toEqual({
        keyframes: [],
        duration: 500,
        delay: 200,
        reducedMotion: { duration: 1, delay: 0 },
      });

      // Zero hold: emits nothing
      expect(resolveChoreography(hold(0))).toEqual([]);
    });

    it('rejects sequencing additional steps after an infinite-duration motion while keeping empty subtrees transparent', () => {
      const { root } = createListDom(1, 'data-part');
      const infiniteLoop: AtomMotion = { ...entrance, iterations: Infinity };

      expect(() => resolveChoreography(sequence([infiniteLoop, exit]))).toThrow(RangeError);
      expect(() =>
        resolveChoreography(sequence([infiniteLoop, [], layer('[data-part="item-0"]', exit)]), root),
      ).toThrow(RangeError);

      // An infinite motion as the final step is valid
      expect(resolveChoreography(sequence([scaling, infiniteLoop])).map(a => a.delay)).toEqual([0, 100]);

      // Empty trailing subtrees after an infinite motion are transparent
      expect(resolveChoreography(sequence([infiniteLoop, []])).map(a => a.delay)).toEqual([0]);
      expect(
        resolveChoreography(sequence([infiniteLoop, layer('[data-missing]', exit)]), root).map(a => a.delay),
      ).toEqual([0]);
      expect(
        resolveChoreography(
          sequence([infiniteLoop, stagger([layer('[data-missing]', exit)], { startInterval: 50 })]),
          root,
        ).map(a => a.delay),
      ).toEqual([0]);
      expect(
        resolveChoreography(sequence([infiniteLoop, sequence([[], layer('[data-missing]', exit)])]), root).map(
          a => a.delay,
        ),
      ).toEqual([0]);

      // Empty subtrees under a negative gap that would push a real next step before origin remain transparent
      expect(resolveChoreography(sequence([hold(1), []], { gap: -2 }))).toEqual(
        resolveChoreography(sequence([hold(1)], { gap: -2 })),
      );
      expect(resolveChoreography(sequence([hold(1), layer('[data-missing]', exit)], { gap: -2 }), root)).toEqual(
        resolveChoreography(sequence([hold(1)], { gap: -2 }), root),
      );
      expect(() => resolveChoreography(sequence([hold(1), [], hold(5)], { gap: -2 }))).toThrow(RangeError);
    });

    it('composes sequence, stagger, layer, and hold recursively', () => {
      const { root, items } = createListDom(3, 'data-part');

      // 1. Stagger over sequenced items (each photo enters -> holds -> exits)
      const staggeredPhotos = stagger([layer(':scope > *', sequence([scaling, hold(1000), scalingOut]))], {
        startInterval: 100,
      });
      // Photo 0: [0..100, 1100..1200], Photo 1: [100..200, 1200..1300], Photo 2: [200..300, 1300..1400]
      // Total stagger extent = 1400ms; container exit follows automatically at 1400ms!
      const containerExit: AtomMotion = { keyframes: [{ maxHeight: '300px' }, { maxHeight: '0px' }], duration: 250 };

      const atoms = resolveChoreography(sequence([staggeredPhotos, containerExit]), root);

      expect(atoms.map(a => [a.target, a.delay, a.duration, a.fill])).toEqual([
        [items[0], 0, 100, 'both'],
        [items[1], 100, 100, 'both'],
        [items[2], 200, 100, 'both'],
        [items[0], 1100, 100, 'forwards'],
        [items[1], 1200, 100, 'forwards'],
        [items[2], 1300, 100, 'forwards'],
        [undefined, 1400, 250, 'both'],
      ]);
    });
  });

  describe('resolveChoreography — timing, scoping, and fill normalization edge cases', () => {
    it('accounts for atom endDelay in sequence cursor and validates non-finite endDelay', () => {
      const withEndDelay: AtomMotion = { ...entrance, duration: 200, endDelay: 150 };
      const atoms = resolveChoreography(sequence([withEndDelay, scaling]));
      expect(atoms.map(a => a.delay)).toEqual([0, 350]);

      const withNegativeEndDelay: AtomMotion = { ...entrance, duration: 200, endDelay: -50 };
      const trimmed = resolveChoreography(sequence([withNegativeEndDelay, scaling]));
      expect(trimmed.map(a => a.delay)).toEqual([0, 150]);

      expect(() => resolveChoreography({ ...entrance, endDelay: Number.POSITIVE_INFINITY })).toThrow(TypeError);
    });

    it('treats empty subtrees as transparent in sequences and layers without emitting phantom spacers', () => {
      const { root } = createListDom(2);

      const seq = resolveChoreography(
        sequence(
          [
            entrance,
            [],
            layer('[data-missing]', scaling, { delay: 500 }),
            sequence([]),
            stagger([], { startInterval: 50 }),
            exit,
          ],
          {
            gap: 100,
          },
        ),
        root,
      );
      // Only entrance (0..200) and exit (300..500) exist; empty steps do not add extra gaps.
      expect(seq.map(a => [a.delay, a.duration])).toEqual([
        [0, 200],
        [300, 200],
      ]);

      // A delayed layer containing an empty array emits nothing and no spacer.
      expect(resolveChoreography(layer(root, [], { delay: 250 }), root)).toEqual([]);
    });

    it('preserves signed timing without premature clamping and retains total extent under negative gaps', () => {
      const { root, items } = createListDom(2);
      const longStep: AtomMotion = { ...entrance, duration: 1000 };
      const shortStep: AtomMotion = { ...scaling, duration: 100 };

      // Overlap puts shortStep at 500..600, while total sequence extent remains 1000 from longStep.
      const inner = sequence([longStep, shortStep], { gap: -500 });
      const outer = resolveChoreography(sequence([inner, translation]));
      expect(outer.map(a => a.delay)).toEqual([0, 500, 1000]);

      // Negative atom delay inside a layer does not clamp mid-tree when shifted by an outer sequence origin.
      const negativeInner: AtomMotion = { ...scaling, duration: 100, delay: -80 };
      const shifted = resolveChoreography(sequence([entrance, layer(items[0], negativeInner), exit]), root);
      // entrance: 0..200 -> layer origin 200 -> atom start 120, end 220 -> exit starts at 220.
      expect(shifted.map(a => a.delay)).toEqual([0, 120, 220]);

      // Negative gap pushing below a nested sequence's own origin throws RangeError.
      const nestedInvalid = sequence([entrance, sequence([scaling, exit], { gap: -150 })]);
      expect(() => resolveChoreography(nestedInvalid)).toThrow(RangeError);
    });

    it('scopes nested layer selectors to the matched outer layer element', () => {
      const root = document.createElement('div');
      const card1 = document.createElement('div');
      card1.className = 'card';
      const badge1 = document.createElement('span');
      badge1.className = 'badge';
      card1.appendChild(badge1);

      const card2 = document.createElement('div');
      card2.className = 'card';
      const badge2 = document.createElement('span');
      badge2.className = 'badge';
      card2.appendChild(badge2);

      root.append(card1, card2);

      const atoms = resolveChoreography(
        stagger([layer('.card', layer('.badge', entrance))], { startInterval: 100 }),
        root,
      );

      expect(atoms.map(a => [a.target, a.delay])).toEqual([
        [badge1, 0],
        [badge2, 100],
      ]);
    });

    it('handles zero-duration infinite iterations, clamps reducedMotion iterations for infinite loops, and rejects timing overflow', () => {
      const zeroInfinite: AtomMotion = { ...entrance, duration: 0, iterations: Infinity };
      const afterZeroInf = resolveChoreography(sequence([zeroInfinite, scaling]));
      expect(afterZeroInf.map(a => a.delay)).toEqual([0, 0]);

      const infiniteLoop: AtomMotion = { ...entrance, duration: 500, iterations: Infinity };
      const defaulted = resolveChoreography(infiniteLoop);
      expect(defaulted[0].reducedMotion?.iterations).toBe(1);

      const explicitOptIn: AtomMotion = {
        ...entrance,
        duration: 500,
        iterations: Infinity,
        reducedMotion: { duration: 500, iterations: Infinity },
      };
      expect(resolveChoreography(explicitOptIn)[0].reducedMotion?.iterations).toBe(Infinity);

      expect(() => resolveChoreography({ ...entrance, duration: Number.MAX_VALUE, iterations: 2 })).toThrow(RangeError);
      expect(() =>
        resolveChoreography(
          sequence([{ ...entrance, duration: Number.MAX_VALUE }, scaling], { gap: Number.MAX_VALUE }),
        ),
      ).toThrow(RangeError);
    });

    it('emits out-of-order parallel atoms chronologically and preserves equal/zero-start and fill: "auto"', () => {
      const later: AtomMotion = { ...exit, delay: 300 };
      const earlier: AtomMotion = { ...entrance, delay: 0 };
      const ordered = resolveChoreography([later, earlier]);
      expect(ordered.map(a => [a.delay, a.fill])).toEqual([
        [0, 'both'],
        [300, 'forwards'],
      ]);

      // Explicit fill: 'auto' is preserved verbatim rather than coerced to 'forwards'.
      const explicitAuto: AtomMotion = { ...exit, fill: 'auto' };
      const autoAtoms = resolveChoreography(sequence([entrance, explicitAuto]));
      expect(autoAtoms[1].fill).toBe('auto');

      // Equal-start atoms (t=0 or t=100) do not strip each other's backwards fill.
      const parallelAtZero = resolveChoreography([
        { ...entrance, delay: 0, fill: 'both' },
        { ...exit, delay: 0, fill: 'both' },
      ]);
      expect(parallelAtZero.map(a => a.fill)).toEqual(['both', 'both']);

      const parallelAtPositive = resolveChoreography([
        { ...entrance, delay: 100, fill: 'both' },
        { ...exit, delay: 100, fill: 'both' },
      ]);
      expect(parallelAtPositive.map(a => a.fill)).toEqual(['both', 'both']);
    });

    it('unifies implicit root target with explicit rootElement layer and isolates pseudo-elements', () => {
      const root = document.createElement('div');
      const sameRoot = resolveChoreography(sequence([entrance, layer(root, exit)]), root);
      expect(sameRoot.map(a => [a.delay, a.fill])).toEqual([
        [0, 'both'],
        [200, 'forwards'],
      ]);

      const beforeAtom: AtomMotion = { ...entrance, pseudoElement: '::before' };
      const afterAtom: AtomMotion = { ...exit, pseudoElement: '::after' };
      const pseudoAtoms = resolveChoreography(sequence([beforeAtom, afterAtom]), root);
      expect(pseudoAtoms.map(a => [a.pseudoElement, a.fill])).toEqual([
        ['::before', 'both'],
        ['::after', 'both'],
      ]);
    });

    it('splits mixed repeated/fresh-property atoms while preserving WAAPI offsets and avoiding duplicate reducedMotion keyframes', () => {
      const mixed: AtomMotion = {
        keyframes: [
          { opacity: 1, transform: 'translateY(0px)' },
          { transform: 'translateY(12px)' },
          { opacity: 0, transform: 'translateY(24px)' },
        ],
        duration: 300,
        reducedMotion: {
          keyframes: [{ opacity: 1 }, { opacity: 0 }],
          duration: 1,
          delay: 0,
        },
      };

      const atoms = resolveChoreography(sequence([entrance, mixed]));
      expect(atoms).toHaveLength(3);
      // Step 0: entrance opacity
      expect(atoms[0].fill).toBe('both');
      // Step 1 split: repeated opacity stripped to forwards with exact WAAPI offsets (0 and 1, since frame 1 dropped)
      expect(atoms[1].fill).toBe('forwards');
      expect(atoms[1].keyframes).toEqual([
        { offset: 0, opacity: 1 },
        { offset: 1, opacity: 0 },
      ]);
      expect(atoms[1].reducedMotion?.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
      // Step 1 split: fresh transform keeps fill 'both' and avoids replaying explicit reducedMotion.keyframes
      expect(atoms[2].fill).toBe('both');
      expect(atoms[2].keyframes).toEqual([
        { transform: 'translateY(0px)' },
        { transform: 'translateY(12px)' },
        { transform: 'translateY(24px)' },
      ]);
      expect(atoms[2].reducedMotion?.keyframes).toEqual([]);
    });

    it('normalizes reducedMotion fills independently for fresh, repeated, and mixed reduced keyframes', () => {
      // 1. Normal mode strips opacity on step 2, but reducedMotion animates fresh transform at delay 50 -> keep fill: 'both' in reducedMotion.
      const freshInReduced: AtomMotion = {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
        duration: 200,
        reducedMotion: {
          keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(0.95)' }],
          duration: 100,
          delay: 50,
        },
      };
      const atoms1 = resolveChoreography(sequence([entrance, freshInReduced]));
      expect(atoms1[1].fill).toBe('forwards');
      expect(atoms1[1].reducedMotion?.fill).toBe('both');

      // 2. Reduced mode repeats opacity at positive reduced delay -> strip reducedMotion.fill to 'forwards'.
      const repeatedInReduced: AtomMotion = {
        keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }],
        duration: 200,
        reducedMotion: {
          keyframes: [{ opacity: 1 }, { opacity: 0 }],
          duration: 100,
          delay: 50,
        },
      };
      const atoms2 = resolveChoreography(sequence([entrance, repeatedInReduced]));
      expect(atoms2[1].fill).toBe('both');
      expect(atoms2[1].reducedMotion?.fill).toBe('forwards');

      // 3. Reduced mode mixes repeated opacity and fresh transform at positive reduced delay -> split reduced companion.
      const mixedInReduced: AtomMotion = {
        keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }],
        duration: 200,
        reducedMotion: {
          keyframes: [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.9)' },
          ],
          duration: 100,
          delay: 50,
        },
      };
      const atoms3 = resolveChoreography(sequence([entrance, mixedInReduced]));
      expect(atoms3).toHaveLength(3);
      expect(atoms3[1].reducedMotion?.fill).toBe('forwards');
      expect(atoms3[1].reducedMotion?.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
      // Companion atom is a no-op in normal mode and runs the fresh reduced property with fill: 'both'.
      expect(atoms3[2].keyframes).toEqual([]);
      expect(atoms3[2].duration).toBe(0);
      expect(atoms3[2].reducedMotion?.fill).toBe('both');
      expect(atoms3[2].reducedMotion?.delay).toBe(50);
      expect(atoms3[2].reducedMotion?.keyframes).toEqual([{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }]);
    });

    it('materializes computed WAAPI offsets when splitting mixed keyframes with explicit offset: null', () => {
      const mixedNullOffset: AtomMotion = {
        keyframes: [
          { opacity: 1, offset: null },
          { transform: 'translateY(12px)', offset: null },
          { opacity: 0, transform: 'translateY(24px)', offset: null },
        ],
        duration: 300,
      };
      const atoms = resolveChoreography(sequence([entrance, mixedNullOffset]));
      // Step 2 splits into repeated `opacity` (drops middle frame -> must materialize offset 0, 1)
      // and fresh `transform` (drops first frame -> must materialize offset 0.5, 1).
      expect(atoms).toHaveLength(3);
      expect(atoms[1].keyframes).toEqual([
        { opacity: 1, offset: 0 },
        { opacity: 0, offset: 1 },
      ]);
      expect(atoms[2].keyframes).toEqual([
        { transform: 'translateY(12px)', offset: 0.5 },
        { transform: 'translateY(24px)', offset: 1 },
      ]);
    });

    it('preserves chronological WAAPI composite order when reducedMotion delays invert normal step order', () => {
      const stepA: AtomMotion = {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        duration: 100,
        endDelay: 25,
        reducedMotion: {
          keyframes: [{ opacity: 0.2 }, { opacity: 0.9 }],
          duration: 10,
          delay: 50,
        },
      };
      const stepB: AtomMotion = {
        keyframes: [{ opacity: 1 }, { opacity: 0.3 }],
        duration: 100,
        reducedMotion: {
          keyframes: [{ opacity: 1 }, { opacity: 0.4 }],
          duration: 10,
          delay: 10,
        },
      };

      const atoms = resolveChoreography(sequence([stepA, stepB]));
      // Normal playback stays in normal order (stepA at 0ms -> stepB at 125ms) with no-op reducedMotion.
      expect(atoms).toHaveLength(4);
      expect(atoms[0].delay).toBe(0);
      expect(atoms[0].keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
      expect(atoms[0].reducedMotion).toEqual({
        keyframes: [],
        duration: 0,
        delay: 0,
        endDelay: 0,
        iterations: 1,
        fill: 'none',
      });
      expect(atoms[1].delay).toBe(125);
      expect(atoms[1].keyframes).toEqual([{ opacity: 1 }, { opacity: 0.3 }]);
      expect(atoms[1].reducedMotion).toEqual({
        keyframes: [],
        duration: 0,
        delay: 0,
        iterations: 1,
        fill: 'none',
      });

      // Reduced-only companions are emitted in chronological reducedStartTime order (stepB@10ms before stepA@50ms)
      // so stepB retains fill: 'both' for [0, 10) and stepA (the later reduced-motion step) drops backwards fill
      // and wins final WAAPI composite priority.
      expect(atoms[2].keyframes).toEqual([]);
      expect(atoms[2].duration).toBe(0);
      expect(atoms[2].fill).toBe('none');
      expect(atoms[2].reducedMotion?.delay).toBe(10);
      expect(atoms[2].reducedMotion?.fill).toBe('both');
      expect(atoms[2].reducedMotion?.keyframes).toEqual([{ opacity: 1 }, { opacity: 0.4 }]);

      expect(atoms[3].keyframes).toEqual([]);
      expect(atoms[3].duration).toBe(0);
      expect(atoms[3].fill).toBe('none');
      expect(atoms[3].reducedMotion?.delay).toBe(50);
      expect(atoms[3].reducedMotion?.fill).toBe('forwards');
      expect(atoms[3].reducedMotion?.keyframes).toEqual([{ opacity: 0.2 }, { opacity: 0.9 }]);
    });

    it('keeps multi-property atoms and default forwards fill intact when reducedMotion delays invert', () => {
      // 1. Mixed-property inversion: A (opacity + transform @ 50ms), B (opacity @ 10ms), C (transform @ 90ms).
      // All three reduced companions must emit in chronological order B@10 -> A@50 -> C@90 so C still wins transform.
      const stepA: AtomMotion = {
        keyframes: [
          { opacity: 0, transform: 'translateY(0px)' },
          { opacity: 1, transform: 'translateY(10px)' },
        ],
        duration: 100,
        reducedMotion: {
          keyframes: [
            { opacity: 0.1, transform: 'translateY(0px)' },
            { opacity: 0.9, transform: 'translateY(10px)' },
          ],
          duration: 10,
          delay: 50,
        },
      };
      const stepB: AtomMotion = {
        keyframes: [{ opacity: 1 }, { opacity: 0.3 }],
        duration: 100,
        reducedMotion: {
          keyframes: [{ opacity: 1 }, { opacity: 0.4 }],
          duration: 10,
          delay: 10,
        },
      };
      const stepC: AtomMotion = {
        keyframes: [{ transform: 'translateY(10px)' }, { transform: 'translateY(24px)' }],
        duration: 100,
        reducedMotion: {
          keyframes: [{ transform: 'translateY(10px)' }, { transform: 'translateY(24px)' }],
          duration: 10,
          delay: 90,
        },
      };

      const mixedAtoms = resolveChoreography(sequence([stepA, stepB, stepC]));
      // Normal order: [A, B, C] (each with no-op reducedMotion); reduced companions in reducedStartTime order:
      // B@10, A@50 (split: opacity repeated -> forwards, transform fresh -> both), C@90 (transform repeated -> forwards).
      const reducedCompanions = mixedAtoms.slice(3);
      expect(reducedCompanions.map(a => a.reducedMotion?.delay)).toEqual([10, 50, 50, 90]);
      // Final transform companion is C@90 (translateY(24px)), NOT A@50 (translateY(10px)).
      const transformCompanions = reducedCompanions.filter(a =>
        a.reducedMotion?.keyframes?.some(frame => frame.transform !== undefined),
      );
      expect(transformCompanions.map(a => a.reducedMotion?.delay)).toEqual([50, 90]);
      expect(transformCompanions[transformCompanions.length - 1].reducedMotion?.keyframes).toEqual([
        { transform: 'translateY(10px)' },
        { transform: 'translateY(24px)' },
      ]);

      // 2. Parallel atoms without explicit fill whose reduced delays invert must preserve React Motion's
      // default fill: 'forwards' on reduced-only companions (not inherit companion's outer fill: 'none').
      const parallelFirst: AtomMotion = {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        duration: 100,
        delay: 0,
        reducedMotion: { duration: 10, delay: 50 },
      };
      const parallelSecond: AtomMotion = {
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
        duration: 100,
        delay: 100,
        reducedMotion: { duration: 10, delay: 10 },
      };
      const parallelAtoms = resolveChoreography([parallelFirst, parallelSecond]);
      expect(parallelAtoms).toHaveLength(4);
      // Reduced companions emit parallelSecond@10 then parallelFirst@50; parallelFirst@50 has no explicit fill,
      // so reducedMotion.fill must materialize 'forwards' rather than inheriting outer fill: 'none'.
      expect(parallelAtoms[2].reducedMotion?.delay).toBe(10);
      expect(parallelAtoms[3].reducedMotion?.delay).toBe(50);
      expect(parallelAtoms[3].reducedMotion?.fill).toBe('forwards');
    });

    it('canonicalizes CSS shorthands to longhands for normal and reduced-motion fill normalization', () => {
      // Shorthand -> longhand: margin at t=0 followed by marginLeft at t=100 strips backwards fill on marginLeft.
      const shorthandToLonghand = resolveChoreography(
        sequence([
          { keyframes: [{ margin: '0px' }, { margin: '20px' }], duration: 100 },
          { keyframes: [{ marginLeft: '20px' }, { marginLeft: '0px' }], duration: 100 },
        ]),
      );
      expect(shorthandToLonghand).toHaveLength(2);
      expect(shorthandToLonghand[0].fill).toBe('both');
      expect(shorthandToLonghand[1].fill).toBe('forwards');

      // Grid shorthand -> longhand: gridTemplate / grid cover gridTemplateColumns and gridTemplateRows.
      const gridChain = resolveChoreography(
        sequence([
          {
            keyframes: [{ gridTemplate: '1fr / 1fr 1fr' }, { gridTemplate: '1fr / 2fr 1fr' }],
            duration: 100,
          },
          {
            keyframes: [{ gridTemplateColumns: '2fr 1fr' }, { gridTemplateColumns: '1fr 2fr' }],
            duration: 100,
          },
        ]),
      );
      expect(gridChain.map(a => a.fill)).toEqual(['both', 'forwards']);

      // Grid shorthand in reducedMotion normalization is also recognized.
      const gridReduced = resolveChoreography(
        sequence([
          {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            reducedMotion: {
              keyframes: [{ grid: '1fr / 1fr 1fr' }, { grid: '1fr / 2fr 1fr' }],
              duration: 10,
              delay: 0,
              fill: 'both',
            },
          },
          {
            keyframes: [{ transform: 'translateY(8px)' }, { transform: 'translateY(0px)' }],
            duration: 100,
            reducedMotion: {
              keyframes: [{ gridTemplateColumns: '2fr 1fr' }, { gridTemplateColumns: '1fr 2fr' }],
              duration: 10,
              delay: 50,
              fill: 'both',
            },
          },
        ]),
      );
      expect(gridReduced[1].fill).toBe('both');
      expect(gridReduced[1].reducedMotion?.fill).toBe('forwards');

      // Compound shorthand -> nested shorthand and leaf longhand: border covers borderLeft and borderLeftColor.
      const borderChain = resolveChoreography(
        sequence([
          { keyframes: [{ border: '1px solid red' }, { border: '2px solid blue' }], duration: 100 },
          { keyframes: [{ borderLeftColor: 'blue' }, { borderLeftColor: 'green' }], duration: 100 },
          { keyframes: [{ borderLeft: '2px solid green' }, { borderLeft: '4px solid black' }], duration: 100 },
        ]),
      );
      expect(borderChain.map(a => a.fill)).toEqual(['both', 'forwards', 'forwards']);

      // Shorthand followed by mixed repeated longhand + fresh property splits cleanly.
      const mixedAfterShorthand = resolveChoreography(
        sequence([
          { keyframes: [{ margin: '0px' }, { margin: '20px' }], duration: 100 },
          {
            keyframes: [
              { marginLeft: '20px', opacity: 0 },
              { marginLeft: '0px', opacity: 1 },
            ],
            duration: 100,
          },
        ]),
      );
      expect(mixedAfterShorthand).toHaveLength(3);
      expect(mixedAfterShorthand[1].fill).toBe('forwards');
      expect(mixedAfterShorthand[1].keyframes).toEqual([{ marginLeft: '20px' }, { marginLeft: '0px' }]);
      expect(mixedAfterShorthand[2].fill).toBe('both');
      expect(mixedAfterShorthand[2].keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);

      // All four explicit longhands followed by shorthand -> all longhands repeated -> strips backwards fill.
      const allLonghandsToShorthand = resolveChoreography(
        sequence([
          {
            keyframes: [
              { marginTop: '0px', marginRight: '0px', marginBottom: '0px', marginLeft: '0px' },
              { marginTop: '10px', marginRight: '10px', marginBottom: '10px', marginLeft: '10px' },
            ],
            duration: 100,
          },
          { keyframes: [{ margin: '10px' }, { margin: '20px' }], duration: 100 },
        ]),
      );
      expect(allLonghandsToShorthand.map(a => a.fill)).toEqual(['both', 'forwards']);

      // Logical shorthand -> matching logical longhand strips backwards fill.
      const logicalShorthand = resolveChoreography(
        sequence([
          { keyframes: [{ marginInline: '0px' }, { marginInline: '16px' }], duration: 100 },
          { keyframes: [{ marginInlineStart: '16px' }, { marginInlineStart: '4px' }], duration: 100 },
        ]),
      );
      expect(logicalShorthand.map(a => a.fill)).toEqual(['both', 'forwards']);

      // Same-start shorthand + longhand in the same atom stays untouched.
      const sameStep = resolveChoreography(
        sequence([
          {
            keyframes: [
              { margin: '0px', marginLeft: '4px' },
              { margin: '20px', marginLeft: '12px' },
            ],
            duration: 100,
          },
        ]),
      );
      expect(sameStep).toHaveLength(1);
      expect(sameStep[0].fill).toBe('both');

      // Independent targets and pseudo-elements remain isolated for shorthands.
      const root = document.createElement('div');
      const a = document.createElement('div');
      a.className = 'a';
      const b = document.createElement('div');
      b.className = 'b';
      root.append(a, b);
      const isolated = resolveChoreography(
        sequence([
          layer('.a', { keyframes: [{ margin: '0px' }, { margin: '20px' }], duration: 100 }),
          layer('.b', { keyframes: [{ marginLeft: '20px' }, { marginLeft: '0px' }], duration: 100 }),
          layer('.a', {
            keyframes: [{ marginLeft: '20px' }, { marginLeft: '0px' }],
            duration: 100,
            pseudoElement: '::before',
          }),
        ]),
        { rootElement: root },
      );
      expect(isolated.map(atom => atom.fill)).toEqual(['both', 'both', 'both']);

      // Independent reducedMotion keyframes normalize shorthands separately from normal keyframes.
      const independentReduced = resolveChoreography(
        sequence([
          {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            reducedMotion: {
              keyframes: [{ padding: '0px' }, { padding: '12px' }],
              duration: 10,
              delay: 0,
              fill: 'both',
            },
          },
          {
            keyframes: [{ transform: 'translateY(8px)' }, { transform: 'translateY(0px)' }],
            duration: 100,
            reducedMotion: {
              keyframes: [{ paddingTop: '12px' }, { paddingTop: '0px' }],
              duration: 10,
              delay: 50,
              fill: 'both',
            },
          },
        ]),
      );
      expect(independentReduced[1].fill).toBe('both');
      expect(independentReduced[1].reducedMotion?.fill).toBe('forwards');
    });

    it('detects reduced-motion order inversion across shorthand and longhand properties', () => {
      const inverted = resolveChoreography(
        sequence([
          {
            keyframes: [{ margin: '0px' }, { margin: '20px' }],
            duration: 100,
            reducedMotion: { duration: 10, delay: 100, fill: 'forwards' },
          },
          {
            keyframes: [{ marginLeft: '20px' }, { marginLeft: '0px' }],
            duration: 100,
            reducedMotion: { duration: 10, delay: 0, fill: 'both' },
          },
        ]),
      );
      // Normal order: [margin@0, marginLeft@100] (each with no-op reducedMotion).
      // Reduced companions emit chronologically: marginLeft@0 before margin@100.
      expect(inverted).toHaveLength(4);
      expect(inverted[0].reducedMotion?.keyframes).toEqual([]);
      expect(inverted[1].reducedMotion?.keyframes).toEqual([]);
      expect(inverted[2].reducedMotion?.delay).toBe(0);
      expect(inverted[2].reducedMotion?.keyframes).toEqual([{ marginLeft: '20px' }, { marginLeft: '0px' }]);
      expect(inverted[3].reducedMotion?.delay).toBe(100);
      expect(inverted[3].reducedMotion?.keyframes).toEqual([{ margin: '0px' }, { margin: '20px' }]);
    });

    it('rejects partial shorthand backwards-fill overlap, mixed physical/logical families, and the all shorthand', () => {
      // Partial overlap: marginLeft at t=0 followed by margin at t=100 with backwards fill cannot preserve
      // backwards fill on the 3 fresh sides while stripping marginLeft.
      expect(() =>
        resolveChoreography(
          sequence([
            { keyframes: [{ marginLeft: '0px' }, { marginLeft: '20px' }], duration: 100 },
            { keyframes: [{ margin: '30px' }, { margin: '40px' }], duration: 100 },
          ]),
        ),
      ).toThrow(/cannot split backwards fill for shorthand "margin"/);

      // Explicit non-backwards fill on the later shorthand is allowed because no backwards-fill split is needed.
      const explicitForwards = resolveChoreography(
        sequence([
          { keyframes: [{ marginLeft: '0px' }, { marginLeft: '20px' }], duration: 100 },
          { keyframes: [{ margin: '30px' }, { margin: '40px' }], duration: 100, fill: 'forwards' },
          { keyframes: [{ marginTop: '40px' }, { marginTop: '0px' }], duration: 100 },
        ]),
      );
      expect(explicitForwards.map(a => a.fill)).toEqual(['both', 'forwards', 'forwards']);

      // Partial overlap in reduced-motion pass is also rejected when backwards fill is active.
      expect(() =>
        resolveChoreography(
          sequence([
            {
              keyframes: [{ marginLeft: '0px' }, { marginLeft: '20px' }],
              duration: 100,
              fill: 'forwards',
              reducedMotion: { duration: 10, delay: 0, fill: 'both' },
            },
            {
              keyframes: [{ margin: '30px' }, { margin: '40px' }],
              duration: 100,
              fill: 'forwards',
              reducedMotion: { duration: 10, delay: 50, fill: 'both' },
            },
          ]),
        ),
      ).toThrow(/cannot split backwards fill for shorthand "margin"/);

      // Mixed logical and physical properties in the same box family with backwards fill are rejected.
      expect(() =>
        resolveChoreography(
          sequence([
            { keyframes: [{ marginInline: '0px' }, { marginInline: '20px' }], duration: 100 },
            { keyframes: [{ marginLeft: '20px' }, { marginLeft: '0px' }], duration: 100 },
          ]),
        ),
      ).toThrow(/opposite physical\/logical property in the "margin" family/);

      // The "all" shorthand is explicitly rejected.
      expect(() =>
        resolveChoreography(sequence([{ keyframes: [{ all: 'initial' }, { all: 'unset' }], duration: 100 }])),
      ).toThrow(/does not support the "all" shorthand/);
    });

    it('treats explicit reducedMotion.pseudoElement: null as targeting the element itself', () => {
      // Step 1 animates the element directly; Step 2 animates ::before normally,
      // but explicitly overrides reducedMotion.pseudoElement to null (targeting the element itself).
      // Under reduced motion, both steps target the element's opacity, so step 2 must strip backwards fill.
      const resolved = resolveChoreography(
        sequence([
          {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            reducedMotion: { duration: 10, delay: 0, fill: 'both' },
          },
          {
            keyframes: [{ opacity: 1 }, { opacity: 0.4 }],
            duration: 100,
            pseudoElement: '::before',
            reducedMotion: { duration: 10, delay: 50, pseudoElement: null, fill: 'both' },
          },
        ]),
      );
      expect(resolved).toHaveLength(2);
      // Normal mode: element vs ::before are distinct targets -> both keep 'both'.
      expect(resolved[0].fill).toBe('both');
      expect(resolved[1].fill).toBe('both');
      // Reduced motion: explicit pseudoElement: null targets the element -> repeated opacity strips backwards fill.
      expect(resolved[1].reducedMotion?.pseudoElement).toBeNull();
      expect(resolved[1].reducedMotion?.fill).toBe('forwards');

      // Explicit reducedMotion.pseudoElement: null also participates in reduced-motion order inversion detection
      // against normal element animations.
      const inverted = resolveChoreography(
        sequence([
          {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            reducedMotion: { duration: 10, delay: 100, fill: 'both' },
          },
          {
            keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
            duration: 100,
            pseudoElement: '::before',
            reducedMotion: { duration: 10, delay: 0, pseudoElement: null, fill: 'both' },
          },
        ]),
      );
      expect(inverted).toHaveLength(4);
      // Reduced companions emit step 2 (delay 0, pseudoElement: null) before step 1 (delay 100).
      expect(inverted[2].reducedMotion?.delay).toBe(0);
      expect(inverted[2].reducedMotion?.pseudoElement).toBeNull();
      expect(inverted[3].reducedMotion?.delay).toBe(100);
      expect(inverted[3].reducedMotion?.fill).toBe('forwards');

      // Explicit own `pseudoElement: undefined` on reducedMotion also clears normal `pseudoElement` under spread.
      const clearedByUndefined = resolveChoreography(
        sequence([
          {
            keyframes: [{ opacity: 0 }, { opacity: 1 }],
            duration: 100,
            reducedMotion: { duration: 10, delay: 0, fill: 'both' },
          },
          {
            keyframes: [{ opacity: 1 }, { opacity: 0.5 }],
            duration: 100,
            pseudoElement: '::before',
            reducedMotion: { duration: 10, delay: 50, pseudoElement: undefined, fill: 'both' },
          },
        ]),
      );
      expect(clearedByUndefined[1].reducedMotion?.fill).toBe('forwards');
    });

    it('normalizes own reducedMotion.delay: undefined to 0 and preserves fallback keyframes on inverted companions', () => {
      // Parallel atoms with normal delays [0, 100] and reduced overrides [50, undefined]:
      // own `delay: undefined` resets playback delay to 0, inverting reduced-motion order (step 2 at 0ms before step 1 at 50ms).
      // Own `keyframes: undefined` must fall back to the atom's normal keyframes on the emitted reduced-only companion.
      const resolved = resolveChoreography([
        {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          duration: 100,
          delay: 0,
          fill: 'both',
          reducedMotion: { duration: 10, delay: 50, fill: 'both', keyframes: undefined },
        },
        {
          keyframes: [{ opacity: 1 }, { opacity: 0.25 }],
          duration: 100,
          delay: 100,
          fill: 'both',
          reducedMotion: { duration: 10, delay: undefined, fill: 'both', keyframes: undefined },
        },
      ]);

      expect(resolved).toHaveLength(4);
      // Normal entries keep normal order with no-op reducedMotion.
      expect(resolved[0].delay).toBe(0);
      expect(resolved[0].reducedMotion?.keyframes).toEqual([]);
      expect(resolved[1].delay).toBe(100);
      expect(resolved[1].reducedMotion?.keyframes).toEqual([]);

      // Reduced-only companions emit step 2 (delay normalized to 0) before step 1 (delay 50, backwards fill stripped),
      // with both materializing their fallback normal keyframes instead of `undefined`.
      expect(resolved[2].keyframes).toEqual([]);
      expect(resolved[2].reducedMotion?.delay).toBeUndefined();
      expect(resolved[2].reducedMotion?.fill).toBe('both');
      expect(resolved[2].reducedMotion?.keyframes).toEqual([{ opacity: 1 }, { opacity: 0.25 }]);

      expect(resolved[3].keyframes).toEqual([]);
      expect(resolved[3].reducedMotion?.delay).toBe(50);
      expect(resolved[3].reducedMotion?.fill).toBe('forwards');
      expect(resolved[3].reducedMotion?.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    });
  });
});
