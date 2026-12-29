import * as React from 'react';
import { render } from '@testing-library/react';
import { Body1 } from './Body1';
import { Body1Strong } from './Body1Strong';
import { Body1Stronger } from './Body1Stronger';
import { Body2 } from './Body2';
import { Caption1 } from './Caption1';
import { Caption1Strong } from './Caption1Strong';
import { Caption1Stronger } from './Caption1Stronger';
import { Caption2 } from './Caption2';
import { Caption2Strong } from './Caption2Strong';
import { Display } from './Display';
import { LargeTitle } from './LargeTitle';
import { Subtitle1 } from './Subtitle1';
import { Subtitle2 } from './Subtitle2';
import { Subtitle2Stronger } from './Subtitle2Stronger';
import { Title1 } from './Title1';
import { Title2 } from './Title2';
import { Title3 } from './Title3';

const presets = {
  Body1,
  Body1Strong,
  Body1Stronger,
  Body2,
  Caption1,
  Caption1Strong,
  Caption1Stronger,
  Caption2,
  Caption2Strong,
  Display,
  LargeTitle,
  Subtitle1,
  Subtitle2,
  Subtitle2Stronger,
  Title1,
  Title2,
  Title3,
};

describe('Text presets', () => {
  it.each(Object.entries(presets))('%s accepts a ref and forwards it to its root element', (name, Preset) => {
    const ref = React.createRef<HTMLSpanElement>();
    const { container } = render(<Preset ref={ref}>{name}</Preset>);

    expect(ref.current).not.toBeNull();
    expect(ref.current).toBe(container.firstElementChild);
  });
});
