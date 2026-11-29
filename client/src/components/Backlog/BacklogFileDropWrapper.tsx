import {useCallback, createContext} from 'react';
import type {ReactNode} from 'react';
import {useDropzone} from 'react-dropzone';

import {useAppDispatch} from '../../state/hooks';
import {importCsvFile} from '../../state/actions/commandActions';

import {StyledFileImportDropZoneOverlay} from './_styled';

const ACCEPTED_MIME_TYPES = {
  'text/csv': ['.csv'],
  'application/vnd.ms-excel': ['.csv'],
  'application/csv': ['.csv'],
  'text/x-csv': ['.csv'],
  'application/x-csv': ['.csv'],
  'text/comma-separated-values': ['.csv'],
  'text/x-comma-separated-values': ['.csv'],

  'application/json': ['.json']
};

// we put the dropzone "open" callback into a context so that we can use it from child components
// eslint-disable-next-line react-refresh/only-export-components
export const OpenFileDialogContext = createContext<() => void>(() => {});

interface BacklogFileDropWrapperProps {
  children?: ReactNode;
}

/**
 * Handles CSV and JSON file drop & importing
 */
const BacklogFileDropWrapper = ({children}: BacklogFileDropWrapperProps) => {
  const dispatch = useAppDispatch();

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles?.length > 0) {
        dispatch(importCsvFile(acceptedFiles[0]));
      }
    },
    [dispatch]
  );

  const {getRootProps, isDragActive, isDragAccept, isDragReject, open} = useDropzone({
    onDrop,
    multiple: false,
    noClick: true,
    maxSize: 200000,
    accept: ACCEPTED_MIME_TYPES
  });

  return (
    <div {...getRootProps()}>
      <StyledFileImportDropZoneOverlay
        $active={isDragActive}
        $isAccept={isDragAccept}
        $isReject={isDragReject}
      />
      <OpenFileDialogContext.Provider value={open}>{children}</OpenFileDialogContext.Provider>
    </div>
  );
};

export default BacklogFileDropWrapper;
