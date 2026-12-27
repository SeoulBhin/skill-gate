const ALLOWED = /\.(md|markdown|txt)$/i;
const MAX_BYTES = 2 * 1024 * 1024;

export type FileReadResult = { ok: true; name: string; text: string } | { ok: false; message: string };

/** 브라우저 안에서만 파일을 읽는다(File.text). 전송하지 않는다. */
export async function readTextFile(file: File | undefined | null): Promise<FileReadResult> {
  if (!file) return { ok: false, message: '파일을 찾지 못했어요.' };
  if (!ALLOWED.test(file.name)) {
    return { ok: false, message: '.md나 .txt 파일만 검사할 수 있어요.' };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, message: '파일이 너무 커요. 2MB까지 검사할 수 있어요.' };
  }
  const text = await file.text();
  return { ok: true, name: file.name, text };
}
