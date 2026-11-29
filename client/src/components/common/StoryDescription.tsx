import React, {useEffect, useState} from 'react';
import Linkify from 'react-linkify';
import ReactMarkdown from 'react-markdown';
import {visit} from 'unist-util-visit';
import remarkGfm from 'remark-gfm';
import type {Root} from 'hast';
import type {MouseEvent} from 'react';

import {openSidePanel, toggleMarkdownEnabled} from '../../state/actions/uiStateActions';
import {getSidePanelLinkPatterns} from '../../state/ui/uiSelectors';
import {matchesSidePanelPattern} from '../../services/sidePanelLinks';
import {useAppDispatch, useAppSelector} from '../../state/hooks';
import {StyledStoryText, StyledStoryTextExpandButton, StyledToggleIcon} from './_styled';

interface StoryDescriptionProps {
  storyId?: string;
  text?: string;
  showMarkdownToggle?: boolean;
  scroll?: boolean;
  textExpandThreshold?: number;
}

const StoryDescription = ({
  text = '',
  storyId,
  textExpandThreshold = 200,
  showMarkdownToggle = true,
  scroll = true
}: StoryDescriptionProps) => {
  const dispatch = useAppDispatch();
  const markdownEnabled = useAppSelector((state) => state.ui.markdownEnabled);
  const handleToggleMarkdownEnabled = () => dispatch(toggleMarkdownEnabled());

  const sidePanelLinkPatterns = useAppSelector(getSidePanelLinkPatterns);

  /**
   * Links that match one of the configured patterns are opened in the side panel, all others behave like regular links.
   * (Handled here for both rendering modes, markdown and plain text.) Clicks with modifier keys are left to the browser.
   */
  const handleTextClick = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor = (event.target as HTMLElement).closest('a');
    if (anchor && matchesSidePanelPattern(anchor.href, sidePanelLinkPatterns)) {
      event.preventDefault();
      dispatch(openSidePanel(anchor.href));
    }
  };

  const [textExpanded, setTextExpanded] = useState(false);
  useEffect(() => setTextExpanded(false), [storyId]); // reset expanded state to false if story id changes.

  const originalDescriptionLength = text.length;
  const descriptionString =
    originalDescriptionLength <= textExpandThreshold || textExpanded
      ? text
      : text.substring(0, textExpandThreshold) + '...';

  const linkRenderer = (href: string, linkText: string, key: number) => (
    <a target="blank" href={href} rel="noopener noreferrer" key={key}>
      {linkText}
    </a>
  );

  return (
    <React.Fragment>
      <StyledStoryText
        $md={markdownEnabled}
        $scroll={scroll}
        data-testid="storyText"
        onClick={handleTextClick}
      >
        {markdownEnabled && (
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeExternalLinkTarget]}>
            {descriptionString}
          </ReactMarkdown>
        )}
        {!markdownEnabled && (
          <Linkify componentDecorator={linkRenderer}> {descriptionString} </Linkify>
        )}

        {originalDescriptionLength > textExpandThreshold && !textExpanded && (
          <StyledStoryTextExpandButton
            className="pure-button pure-button-primary"
            onClick={() => setTextExpanded(true)}
          >
            <i className="icon-angle-double-down"></i>
          </StyledStoryTextExpandButton>
        )}
        {originalDescriptionLength > textExpandThreshold && textExpanded && (
          <StyledStoryTextExpandButton
            className="pure-button pure-button-primary"
            onClick={() => setTextExpanded(false)}
          >
            <i className="icon-angle-double-up"></i>
          </StyledStoryTextExpandButton>
        )}
      </StyledStoryText>

      {showMarkdownToggle && originalDescriptionLength > 0 && (
        <StyledToggleIcon
          data-testid="markdownToggleButton"
          $on={markdownEnabled ? '1' : ''}
          className="icon-markdown"
          onClick={handleToggleMarkdownEnabled}
        ></StyledToggleIcon>
      )}
    </React.Fragment>
  );
};

export default StoryDescription;

/**
 * adds target="_blank" and rel="noopener noreferrer nofollow"
 * to all links in the html tree that is generated from the story-description in markdown format
 */
function rehypeExternalLinkTarget() {
  return function (tree: Root) {
    visit(tree, 'element', function (node) {
      if (node.tagName === 'a' && typeof node.properties.href === 'string') {
        node.properties.target = '_blank';
        node.properties.rel = 'noopener noreferrer nofollow';
      }
    });
  };
}
