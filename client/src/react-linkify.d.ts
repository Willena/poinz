/**
 * "react-linkify" (1.0.0-alpha) does not ship any types, and there is no @types package.
 * Only the parts that Poinz uses are declared.
 */
declare module 'react-linkify' {
  import type {Component, ReactNode} from 'react';

  export interface LinkifyProps {
    /**
     * Renders one link. Receives the (decorated) href, the (decorated) text and the index of the match.
     */
    componentDecorator?: (decoratedHref: string, decoratedText: string, key: number) => ReactNode;
    hrefDecorator?: (href: string) => string;
    textDecorator?: (text: string) => string;
    children?: ReactNode;
  }

  export default class Linkify extends Component<LinkifyProps> {}
}
