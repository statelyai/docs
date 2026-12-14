import defaultMdxComponents from 'fumadocs-ui/mdx';
import * as TabsComponents from 'fumadocs-ui/components/tabs';
import { StatechartExample } from './content/components/StatechartExample';
import { StatechartActions } from './content/components/StatechartActions';
import { Embed } from './content/components/Embed';
import { YouTube } from './content/components/YouTube';
import { Tweet } from './content/components/Tweet';
import { CheckExamples } from './content/components/check/Checker';
import { SpotExamples } from './content/components/spot/Spot';
import * as Twoslash from 'fumadocs-twoslash/ui';
import { SplitItem, SplitItems } from './components/split-items';

import type { MDXComponents } from 'mdx/types';

// use this function to get MDX components, you will need it for rendering MDX
export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    ...TabsComponents,
    ...components,
    Embed,
    MachinePreview: ({ source, title }: { source: string; title: string }) => (
      <Embed
        title={title}
        machine={{ format: 'xstate', definition: source }}
        mode="simulate"
      />
    ),
    StatechartExample,
    StatechartActions,
    YouTube,
    Tweet,
    SplitItem,
    SplitItems,
    CheckExamples,
    SpotExamples,
    ...Twoslash,
  };
}
