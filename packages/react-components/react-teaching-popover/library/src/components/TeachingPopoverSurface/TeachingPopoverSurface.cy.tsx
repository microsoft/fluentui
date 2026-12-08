import * as React from 'react';
import { makeStyles } from '@griffel/react';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';
import type { JSXElement } from '@fluentui/react-utilities';

import {
  TeachingPopover,
  TeachingPopoverBody,
  TeachingPopoverSurface,
  TeachingPopoverTitle,
  TeachingPopoverTrigger,
} from '@fluentui/react-teaching-popover';
import type { TeachingPopoverProps } from '@fluentui/react-teaching-popover';

const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

// eslint-disable-next-line @griffel/styles-file
const useStyles = makeStyles({
  wideSurface: { width: '400px' },
});

const surfaceSelector = '.fui-TeachingPopoverSurface';

const shortText = 'A short text';
const longText =
  'This text is longer than one line of the surface. It wraps inside the surface, and the surface keeps its ' +
  'width, however long the text is.';

const Example = ({
  children,
  className,
  positioning,
}: {
  children: React.ReactNode;
  className?: string;
  positioning?: TeachingPopoverProps['positioning'];
}): JSXElement => (
  <TeachingPopover open positioning={positioning}>
    <TeachingPopoverTrigger disableButtonEnhancement>
      <button>Trigger</button>
    </TeachingPopoverTrigger>
    <TeachingPopoverSurface className={className}>
      <TeachingPopoverBody>
        <TeachingPopoverTitle>Title</TeachingPopoverTitle>
        {children}
      </TeachingPopoverBody>
    </TeachingPopoverSurface>
  </TeachingPopover>
);

const ExampleWithWideSurface = (): JSXElement => {
  const styles = useStyles();
  return <Example className={styles.wideSurface}>{longText}</Example>;
};

// Layout cannot be measured in jsdom, so the width of the surface is tested here.
describe('TeachingPopoverSurface', () => {
  describe('width', () => {
    beforeEach(() => {
      cy.viewport(1280, 720);
    });

    it('is 320px wide with a short text', () => {
      mount(<Example>{shortText}</Example>);

      cy.get(surfaceSelector).should($surface => {
        expect($surface[0].getBoundingClientRect().width).to.be.closeTo(320, 0.5);
      });
    });

    it('stays 320px wide when the text is longer than one line', () => {
      mount(<Example>{longText}</Example>);

      cy.get(surfaceSelector).should($surface => {
        expect($surface[0].getBoundingClientRect().width).to.be.closeTo(320, 0.5);
        // The text wraps inside the surface instead of overflowing it
        expect($surface[0].scrollWidth).to.be.at.most($surface[0].clientWidth);
      });
    });

    it('fits a window narrower than 320px when positioning sets autoSize', () => {
      cy.viewport(300, 600);
      mount(<Example positioning={{ autoSize: true }}>{longText}</Example>);

      cy.get(surfaceSelector).should($surface => {
        const { left, right, width } = $surface[0].getBoundingClientRect();
        const windowWidth = $surface[0].ownerDocument.documentElement.clientWidth;
        expect(width).to.be.greaterThan(200);
        expect(left).to.be.at.least(0);
        expect(right).to.be.at.most(windowWidth);
      });
    });

    it('gets wider for content that cannot get narrower than 320px', () => {
      mount(
        <Example>
          <div data-testid="wide-content" style={{ width: '400px' }}>
            Content 400px wide
          </div>
        </Example>,
      );

      cy.get(surfaceSelector).should($surface => {
        const surface = $surface[0];
        const content = $surface.find('[data-testid="wide-content"]')[0].getBoundingClientRect();
        const { borderRightWidth, paddingRight } = getComputedStyle(surface);
        const contentBoxRight =
          surface.getBoundingClientRect().right - parseFloat(borderRightWidth) - parseFloat(paddingRight);

        expect(content.width).to.be.closeTo(400, 0.5);
        // The content fits inside the padding of the surface
        expect(content.right).to.be.at.most(contentBoxRight + 0.5);
      });
    });

    it('takes the width set in a class', () => {
      mount(<ExampleWithWideSurface />);

      cy.get(surfaceSelector).should($surface => {
        expect($surface[0].getBoundingClientRect().width).to.be.closeTo(400, 0.5);
      });
    });
  });
});
