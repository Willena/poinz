import styled from 'styled-components';

import {COLOR_FONT_GREY, COLOR_BACKGROUND_GREY, COLOR_BLUE, COLOR_LIGHTER_GREY} from '../colors';
import {device, RIGHT_MENU_WIDTH, TOPBAR_HEIGHT} from '../dimensions';

export const StyledRoom = styled.div`
  height: 100dvh;
  display: flex;
  flex-direction: column;
  justify-content: stretch;
`;

export const StyledRoomFooter = styled.div`
  padding: 4px 2px;
  font-size: 9px;
  color: ${COLOR_FONT_GREY};
  background: ${COLOR_BACKGROUND_GREY};
  flex-shrink: 0;

  display: flex;
  justify-content: flex-end;
  align-items: baseline;

  > div {
    margin-right: 16px;
  }
`;

export const StyledBoard = styled.div`
  position: relative;
  height: calc(100% - ${TOPBAR_HEIGHT}px);
  overflow: hidden;
  background: ${COLOR_BACKGROUND_GREY};
  flex-grow: 1;
  display: flex;
`;

export const StyledBoardCenter = styled.div`
  flex-grow: 1;
  max-width: 100%;
  overflow-y: auto;
`;

export const StyledSidebarRight = styled.div<{$shown?: boolean}>`
  display: ${({$shown}) => ($shown ? 'block' : 'none')};
  position: relative;
  flex-shrink: 0;
  width: 100%;

  @media ${device.desktop} {
    width: ${RIGHT_MENU_WIDTH}px;
  }

  h4 {
    margin-bottom: 8px;
  }

  &:after {
    content: '';

    @media ${device.desktop} {
      border-right: 1px solid ${COLOR_LIGHTER_GREY};
    }
    top: 8px;
    left: 0;
    position: absolute;
    bottom: 8px;
  }
`;

export const StyledSidePanel = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 100%;
  background: #fff;
  border-left: 1px solid ${COLOR_LIGHTER_GREY};

  @media ${device.desktop} {
    width: 45%;
    min-width: ${RIGHT_MENU_WIDTH}px;
  }
`;

export const StyledSidePanelHeader = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  padding: 6px 8px;
  background: ${COLOR_BACKGROUND_GREY};
  border-bottom: 1px solid ${COLOR_LIGHTER_GREY};

  .title {
    flex-grow: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
  }

  a,
  i {
    margin-left: 12px;
    cursor: pointer;
    color: ${COLOR_FONT_GREY};
    text-decoration: none;
  }
`;

export const StyledSidePanelFrame = styled.iframe`
  flex-grow: 1;
  width: 100%;
  border: 0;
  background: #fff;
`;

export const StyledSidePanelHint = styled.div`
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 10px;
  color: ${COLOR_FONT_GREY};
  background: ${COLOR_BACKGROUND_GREY};
  border-top: 1px solid ${COLOR_LIGHTER_GREY};
`;

export const StyledFeedbackHint = styled.div`
  position: absolute;
  border: 1px solid ${COLOR_BLUE};
  background: #fff;
  font-size: 13px;
  margin-top: 28px;
  display: flex;
  bottom: 30px;
  right: 20px;
  width: 245px;
  padding: 8px 20px 8px 8px;

  img.avatar {
    width: 40px;
    height: 40px;
    border-width: 1px;
    box-sizing: border-box;
    margin: 0 8px 0 0;
  }

  > i {
    position: absolute;
    top: 4px;
    right: 4px;
  }
`;

export const StyledMatrixToggle = styled.div`
  padding: 12px 16px 0 16px;
  display: none;
  justify-content: flex-end;

  @media ${device.desktop} {
    display: flex;
  }
`;
