import {useContext} from 'react';

import {useAppSelector} from '../../state/hooks';
import {L10nContext} from '../../services/l10n';
import {getRoomExport} from '../../services/restApi/roomService';
import {getOwnUserToken} from '../../state/users/usersSelectors';

interface RoomExportFileDownloadProps {
  roomId: string | undefined;
}

const RoomExportFileDownload = ({roomId}: RoomExportFileDownloadProps) => {
  const {t} = useContext(L10nContext);
  const userToken = useAppSelector(getOwnUserToken);

  return (
    <button
      type="button"
      className="pure-button pure-button-primary"
      onClick={onDownloadClick}
      data-testid="storiesExportButton"
    >
      {t('exportLinkText')} <i className="icon-download-cloud"></i>
    </button>
  );

  function onDownloadClick() {
    if (!roomId) {
      return;
    }
    getRoomExport(roomId, userToken).then((data) =>
      fakeDownload(JSON.stringify(data, null, 4), `${roomId}.json`)
    );
  }

  /**
   * will add a non-visible, temporary anchor element to the body, set it's href to the data in the right format and manually trigger "click" on it.
   * Afterwards it is removed again
   *
   * see https://github.com/kennethjiang/js-file-download/blob/master/file-download.js
   */
  function fakeDownload(data: string, filename: string) {
    const blob = new Blob([data], {type: 'application/json'});
    const blobURL = window.URL.createObjectURL(blob);
    const tempAnchorElement = document.createElement('a');
    tempAnchorElement.style.display = 'none';
    tempAnchorElement.href = blobURL;
    tempAnchorElement.setAttribute('download', filename);

    if (typeof tempAnchorElement.download === 'undefined') {
      tempAnchorElement.setAttribute('target', '_blank');
    }

    document.body.appendChild(tempAnchorElement);
    tempAnchorElement.click();

    setTimeout(() => {
      document.body.removeChild(tempAnchorElement);
      window.URL.revokeObjectURL(blobURL);
    }, 200);
  }
};

export default RoomExportFileDownload;
