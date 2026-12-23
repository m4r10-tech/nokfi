import { imageToJpeg, extOf, IMAGE_EXT } from '../middleware/fileReaders';

/** S21 — documentos que el dueño decide guardar con un apunte del libro. */
export const DOC_ACCEPT = ['.pdf', ...IMAGE_EXT, '.xml', '.xsig'];
export const DOC_MAX = 4 * 1024 * 1024;

/** Prepara el archivo para guardarlo: las fotos se reducen; PDF y XML van tal cual. */
export async function documentToStore(file) {
  if (!IMAGE_EXT.includes(extOf(file.name))) return { blob: file, name: file.name };
  const { data } = await imageToJpeg(file, { maxDim: 2000 });
  return { blob: new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'image/jpeg' }), name: file.name.replace(/\.[^.]+$/, '.jpg') };
}

const KEY = { file_too_big: 'fTooBig', payload_too_large: 'fTooBig', file_type: 'fType', files_full: 'fFull', files_unavailable: 'fUnavailable', invoice_locked: 'fLocked' };
export const documentErrorKey = (r) => (KEY[r?.data?.error] ? `quarterClose.${KEY[r.data.error]}` : null);
