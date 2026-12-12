import * as React from 'react';
import { render } from '@testing-library/react';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { IconGrid } from './IconGrid';
import type { V0IconComponent } from './types';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <FluentProvider theme={webLightTheme}>{children}</FluentProvider>
);

const createIcon = (displayName: string): V0IconComponent => {
  const Icon: V0IconComponent = () => <svg />;
  Icon.displayName = displayName;
  return Icon;
};

describe('IconGrid', () => {
  it.each([0, 1, 3, 4])('renders all %i icons, including an incomplete final row', count => {
    const entries = Array.from({ length: count }, (_, index) => ({ V0Icon: createIcon(`Icon ${index}`) }));
    const { queryAllByRole, getByText } = render(<IconGrid entries={entries} />, { wrapper });

    expect(queryAllByRole('listitem')).toHaveLength(count);
    for (let index = 0; index < count; index++) {
      expect(getByText(`Icon ${index}`)).toBeInTheDocument();
    }
  });
});
