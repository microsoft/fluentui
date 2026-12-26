import * as React from 'react';
import type { Meta } from '@storybook/react-webpack5';
import { Steps } from 'storywright';
import type { StoryParameters } from 'storywright';
import type { Table } from '@fluentui/react-table';
import { getStoryVariant, RTL } from '../../utilities';
import { ResizableColumns } from './utils';

export default {
  title: 'Table layout table - resizable columns',
} satisfies Meta<typeof Table>;

export const Default = () => <ResizableColumns noNativeElements={false} />;
Default.storyName = 'default';

export const End = () => <ResizableColumns noNativeElements={false} scrollToEnd />;
End.storyName = 'end';

export const LastHandle = () => <ResizableColumns noNativeElements={false} scrollToEnd autoFitColumns={false} />;
LastHandle.storyName = 'handle of the last column';
LastHandle.parameters = {
  storyWright: {
    steps: new Steps()
      .hover('th:last-of-type .fui-TableResizeHandle')
      .wait(250) // let the handle fade in
      .snapshot('hover')
      .end(),
  },
} satisfies StoryParameters;

export const LastHandleRTL = getStoryVariant(LastHandle, RTL);
